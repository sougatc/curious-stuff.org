// PaperAudit interface. Everything runs in this browser tab; papers are never uploaded or stored.
import { audit, finish, textToPages, sha256Bytes, sha256, DIMENSIONS, RULES } from './engine/audit.js';
import { readPdf } from './engine/pdf.js';
import { h, fill, icon, info, ist, num, plural, setTips, short, tipId } from './ui/dom.js';
import { TIPS } from './ui/tips.js';
import { startTips } from './ui/tip.js';
import { TABS, overview, data as dataTab, rep, fund, refs, source, words, reach, lookupPanel } from './ui/sections.js';
import { report, journalRows, checkReport, toJson, toMarkdown, aiPrompt, packName } from './ui/report.js';
import { reportPdf } from './ui/pdfreport.js';
import { fileName } from './ui/filename.js';
import { guide, nextStep } from './ui/guide.js';
import { forLanguage } from './ui/lang.js';
import { fkey, tier } from './ui/parts.js';
import { feedbackLink } from './ui/feedback.js';
import { mountJournal, journalReady } from './ui/journal.js';
import { mountBatch, dropped } from './ui/batch.js';
import { pageNav, leaving, forgetPlace } from './ui/pagenav.js';
import { livePanel, sessionLine, textWarning, warnBox } from './ui/live.js';
import { scanReader, isImage, ERRORS, correctText, canCorrect } from './ui/scan.js';
import { grade } from './ocr/grade.js';

const root = document.getElementById('paperaudit'), $ = id => document.getElementById(id);
const url = (a, d) => new URL(root.dataset[a] || d, document.baseURI).href.replace(/\/?$/, '/');
const BASE = url('base', 'data/'), VENDOR = url('vendor', 'vendor/');
const PAGES = forLanguage({ overview, data: dataTab, rep, fund, refs, source, words, reach, report }, lookupPanel);
const ERR = {
  no_text: ['This PDF has little or no text to read', 'You can paste the text instead. We have not checked anything, so this is not a clean result.'],
  password: ['This PDF is locked', 'Open it with its password, save a copy without one, and try again. Nothing was checked.'],
  corrupt: ['This file could not be opened', 'It is damaged or is not a PDF. Download it again and retry. Nothing was checked.'],
  empty: ['There is not enough text here', 'Add the whole paper, with its reference list. Nothing was checked.'],
  too_short: ['This is too short to be a paper', 'Add the full text, with its reference list. Nothing was checked.'],
  too_big: ['This file is very large', 'Files up to 80 MB can be read here. Nothing was checked.'],
  type: ['This kind of file cannot be read', 'Use a PDF or a plain text file. From Word, choose Save as PDF first. Nothing was checked.'],
  load: ['The rules could not be loaded', 'Check your connection, reload the page and try again. Nothing was checked.'],
  other: ['Something went wrong while checking this paper', 'Nothing was checked. Try pasting the text. If it happens again, please tell us which step you were on.']
};
setTips(TIPS); const hideTip = startTips(root);

// ---------- storage: reviews, notes and a short list of earlier reports, in this browser only ----------
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('paperaudit:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('paperaudit:' + k, JSON.stringify(v)); } catch { /* private window: keep going without saving */ } }, clear() { try { for (const k of Object.keys(localStorage)) if (k.startsWith('paperaudit:')) localStorage.removeItem(k); } catch { /* nothing stored */ } } };

let DATA = null, PDFJS = null, want = null;
const loadData = () => DATA ||= fetch(BASE + 'bundle.json').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { DATA = null; throw Object.assign(new Error(), { code: 'load' }); });
const loadPdf = () => PDFJS ||= import(VENDOR + 'pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = VENDOR + 'pdfjs/pdf.worker.min.mjs'; try { m.GlobalWorkerOptions.workerPort = new Worker(new URL(VENDOR + 'pdfjs/pdf.worker.min.mjs', document.baseURI), { type: 'module' }); } catch { /* it starts on first use */ } return m; }).catch(() => { PDFJS = null; throw Object.assign(new Error(), { code: 'load' }); });
const breathe = () => new Promise(r => setTimeout(r, 20));
const status = (t, v) => { $('pa-status').textContent = t || ''; $('pa-prog').hidden = v == null; if (v != null) $('pa-prog').value = v; };
const fail = code => { const [a, b] = ERR[code] || ERR.other; status(''); const e = $('pa-error'); e.hidden = false; fill(e, h('b', null, a), h('p', null, b)); };

// ---------- one paper ----------
class Paper {
  constructor(o) { Object.assign(this, { open: new Set(), tab: 'overview', own: null, second: null }, o); this.off = this.res; }
  lab = p => this.res._x.doc.label(p);
  get canOpen() { return true; }
  get id() { return this.res.paper.canonical_text_sha256.slice(0, 24); }
  universe() { const u = this.own || this.res.stats.universe, n = this.res.stats.sample?.n; return u && n ? { ...u, n, ratio: Math.round(u.value / n) } : null; }
  setUniverse(u) { this.own = u; }
  reviews() { return store.get('rev:' + this.id, {}); }
  setReview(k, v) { const r = this.reviews(); if (v) r[k] = v; else delete r[k]; store.set('rev:' + this.id, r); }
  notes() { return store.get('note:' + this.id, {}); }
  note(k) { return this.notes()[k]; }
  setNote(k, v) { const r = this.notes(); if (v.trim()) r[k] = v; else delete r[k]; store.set('note:' + this.id, r); }
  annex() { return store.get('annex:' + this.id, {}); }
  setAnnex(v) { store.set('annex:' + this.id, v); }
  link(f) { return location.href.replace(/#.*$/, '') + '#' + this.res.result_id + (f ? '/' + f : ''); }
  async copy(text, say, msg) { try { await navigator.clipboard.writeText(text); say.textContent = msg; toast(msg); } catch { say.textContent = 'Copying is blocked in this browser. Select the text below.'; const t = h('textarea', { rows: 4, readonly: true }, text); say.after(t); t.select(); } }
  go(tab, focus) { leaving(tab); this.tab = tab; render(); if (focus === 'lookup') $('pa-lookup')?.scrollIntoView({ block: 'start' }); }
  goFinding(id) { const f = this.res.findings.find(x => x.id === id); if (!f) return false; leaving('overview'); this.tab = 'overview'; this.open.add(id); render(false); const e = $('f-' + id.replace(/\W/g, '-')); e?.scrollIntoView({ block: 'center' }); e?.querySelector('.pa-row')?.focus({ preventScroll: true }); return true; }
  offline() { this.res = this.off; render(); }
  async lookup(btn, key, say) {
    if (this.looking) return; const ctl = this.looking = new AbortController(); this.lookSay = say; btn.disabled = true; const stop = h('button', { type: 'button', class: 'btn-secondary', on: { click: () => ctl.abort() } }, 'Stop'); btn.after(stop);
    const tell = t => { this.lookText = t; this.lookSay.textContent = t; }, seen = () => cur === this && this.tab === 'refs'; tell('Asking…');
    try {
      const { lookup, applyLookup } = await import('./engine/metadata.js');
      const net = await lookup(this.off, { key, signal: ctl.signal, onProgress: (a, b) => tell(`Asked ${a} of ${b}…`) });
      if (ctl.signal.aborted) { tell('Stopped. The result is unchanged.'); return; }
      if (!net.log.crossref.found && !net.log.crossref.missing && !net.log.openalex.found) { tell('Neither service answered. The offline result is unchanged. Please try again later.'); return; }
      this.net = net; this.res = applyLookup(this.off, net); remember(this); this.looking = null; if (seen()) { render(false); $('pa-lookup')?.scrollIntoView({ block: 'center' }); } else if (cur === this) toast('The DOI check has finished. See References and DOIs.');
    } catch (e) { console.error(e); tell('The lookup did not work. The offline result is unchanged.'); } finally { this.looking = null; this.lookText = ''; btn.disabled = false; stop.remove(); }
  }
  async pictures(btn, say) { // reads the charts that the file keeps as pictures, then checks the paper again
    if (this.seeing) return; const ctl = this.seeing = new AbortController(), stop = h('button', { type: 'button', class: 'btn-secondary', on: { click: () => ctl.abort() } }, 'Stop'); btn.disabled = true; btn.after(stop); say.textContent = 'Fetching the reading tool…';
    try {
      const { readPictures } = await import('./ui/pictures.js'), figures = await readPictures(this.pdf, this.input.figures, { vendor: VENDOR, signal: ctl.signal, onProgress: (a, b, l) => { say.textContent = a < b ? `Reading ${l}, ${a + 1} of ${b}…` : 'Checking again…'; } });
      await breathe(); this.input = { ...this.input, figures }; this.off = audit(this.input, this.data, { packs: this.res.packs.active }); if (this.net) { const { applyLookup } = await import('./engine/metadata.js'); this.res = applyLookup(this.off, this.net); } else this.res = this.off; remember(this); if (cur === this) { render(false); toast('The pictures were read. See Data and maths.'); }
    } catch (e) { if (!ctl.signal.aborted) console.error(e); say.textContent = ctl.signal.aborted ? 'Stopped. The result is unchanged.' : 'The pictures could not be read. The result is unchanged.'; } finally { this.seeing = null; btn.disabled = false; stop.remove(); }
  }
  async rerun(packs, say) { say.textContent = 'Running again…'; await breathe(); this.res = this.off = audit(this.input, this.data, { packs }); this.own = null; remember(this); render(false); $('pa-app').querySelector('h1')?.focus(); }
  async compare(file, say) { try { say.textContent = 'Reading…'; const q = await readFile(file, {}); const a = this.res.paper.simhash, b = q.res.paper.simhash; this.second = { name: q.name, when: q.when, fileHash: q.fileHash, res: q.res, offId: q.res.result_id, close: near(a, b) }; render(false); } catch (e) { say.textContent = (ERR[e.code] || ERR.other).join('. '); } }
  async exportAs(k) {
    if (k !== 'print') await journalReady(this.res, BASE).catch(() => {});
    if (k === 'json') save(fileName(this, 'data', 'json'), toJson(this), 'application/json'); else if (k === 'pdf') save(fileName(this, 'report', 'pdf'), reportPdf(this, journalRows(this.res)), 'application/pdf'); else if (k === 'md') save(fileName(this, 'report', 'md'), toMarkdown(this), 'text/markdown'); else if (k === 'print') { printAll(this); setTimeout(() => print(), 50); }
  }
  async openPage(page, quote) { viewer(this, page, quote); }
}
const near = (a, b) => { if (!a || !b) return 0; let d = 0; const x = BigInt('0x' + a) ^ BigInt('0x' + b); for (let v = x; v; v >>= 1n) if (v & 1n) d++; const bits = a.length * 4; return Math.max(0, Math.round((1 - 2 * d / bits) * 100)); };
let toastT = 0; function toast(t) { root.querySelector('.pa-toast')?.remove(); const e = h('div', { class: 'pa-toast', 'aria-hidden': 'true' }, t); (root.querySelector('dialog[open]') || root).append(e); clearTimeout(toastT); toastT = setTimeout(() => e.remove(), 3500); }
function save(name, text, type) { toast(`Saved to your downloads: ${name}`); const u = URL.createObjectURL(new Blob([text], { type: /pdf/.test(type) ? type : type + ';charset=utf-8' })), a = h('a', { href: u, download: name }); root.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }

async function readFile(file, opts) {
  const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf', isTxt = /\.(?:txt|md)$/i.test(file.name) || /^text\/plain/.test(file.type);
  const bad = code => Object.assign(new Error(code), { code });
  if (file.size > 8e7) throw bad('too_big'); if (!file.size) throw bad('empty');
  const bytes = new Uint8Array(await file.arrayBuffer()), sig = String.fromCharCode(...bytes.slice(0, 1024)).includes('%PDF-');
  if (!isPdf && !isTxt && !sig) throw bad('type'); if (isPdf && !sig) throw bad('corrupt');
  const fileHash = sha256Bytes(bytes), size = bytes.length, d = await loadData(); let input, pdf = null;
  if (sig) { const lib = await loadPdf(); const r = await readPdf(lib, bytes.slice(), { cMapUrl: VENDOR + 'pdfjs/cmaps/', fontUrl: VENDOR + 'pdfjs/standard_fonts/', onProgress: (a, b) => opts.onProgress?.(a, b) }); input = r.input; pdf = r.pdf; }
  else input = textToPages(new TextDecoder('utf-8').decode(bytes));
  opts.onCheck?.(); await breathe();
  return new Paper({ input, pdf, data: d, res: audit(input, d, opts.packs ? { packs: opts.packs } : {}), name: file.name, fileHash, bytes: size, when: Date.now(), sample: !!opts.sample });
}
async function readText(text, packs) { const d = await loadData(), input = textToPages(text); await breathe(); return new Paper({ input, pdf: null, data: d, res: audit(input, d, packs ? { packs } : {}), name: 'Pasted text', fileHash: sha256(text), bytes: new TextEncoder().encode(text).length, when: Date.now() }); }

// ---------- upload page ----------
let cur = null, batch = [], auto = true, busy = false; const chosen = new Set();
const packsNow = () => auto ? null : [...chosen];
Object.assign(ERR, ERRORS); const readScan = scanReader(VENDOR), live = livePanel($('pa-live'));
// a paper read from a scan can be corrected by the reader and checked again
function correctable(a) { if (canCorrect(a)) a.correct = () => correctText({ input: a.input, pdf: a.pdf, file: a.file, label: a.lab, onSave: async next => { await breathe(); const n = correctable(new Paper({ input: next, pdf: a.pdf, file: a.file, grade: a.grade, data: a.data, res: audit(next, a.data, { packs: a.res.packs.active }), name: a.name, fileHash: a.fileHash, bytes: a.bytes, when: Date.now(), sample: a.sample })); batch = [n]; remember(n); open(n); } }); return a; }
async function run(files, sample, again) {
  if (files.length > 1) { mode('many'); many.add(files); return; } if (busy || !files.length) return;
  busy = true; $('pa-error').hidden = true; batch = []; status(''); const f = files[0], ctl = new AbortController(), halt = () => { if (ctl.signal.aborted) throw Object.assign(new Error(), { code: 'abort' }); };
  live.start(f, () => ctl.abort()); $('pa-live').scrollIntoView({ block: 'nearest' });
  try {
    const d = await loadData(), p = packsNow(), packs = p && [...p, ...d.packs.map(x => x.pack_id).filter(x => /^global/.test(x))]; let a;
    try { if (again || isImage(f)) throw Object.assign(new Error(), { code: 'no_text' }); a = await readFile(f, { sample, packs, onProgress: (x, y) => { halt(); live.page(x, y); }, onCheck: () => { halt(); live.check(); } }); a.grade = a.pdf ? grade(a.input) : null; if (a.grade?.oldText) a.reread = () => { close(); run([f], sample, true); }; }
    catch (e) { // a scan: read it with text recognition, if that is available
      if (e.code !== 'no_text') throw e;
      const { input, pdf, grade: g } = await readScan(f, { signal: ctl.signal, all: !!again, onProgress: (x, y, i) => live.scan(x, y, i) }); halt(); live.check(); await breathe();
      const bytes = new Uint8Array(await f.arrayBuffer()); a = new Paper({ input, pdf, file: f, grade: g, data: d, res: audit(input, d, packs ? { packs } : {}), name: f.name, fileHash: sha256Bytes(bytes), bytes: bytes.length, when: Date.now(), sample: !!sample });
    }
    halt(); a.session = live.end(a); batch = [a]; correctable(a); if (!sample) remember(a); open(a);
  } catch (e) { const c = e.code || 'other'; if (!e.code) console.error(e); if (ctl.signal.aborted || c === 'abort') { live.hide(); status('Stopped. Nothing was checked.'); } else { live.fail(c); fail(c); } } finally { busy = false; }
}
const bits = (a, b) => { let d = 0; for (let v = BigInt('0x' + a) ^ BigInt('0x' + b); v; v >>= 1n) if (v & 1n) d++; return d; };
function remember(a) { if (a.sample) return; const p = a.res.paper, all = store.get('history', []), L = all.filter(x => x.id !== a.res.result_id); if (!a.twin) a.twin = all.find(x => x.sim && p.simhash && x.txt !== a.id && bits(x.sim, p.simhash) <= 6) || null; L.unshift({ id: a.res.result_id, sim: p.simhash, txt: a.id, title: short(a.res.paper.title || a.name, 140), when: a.when, counts: a.res.counts }); store.set('history', L.slice(0, 20)); }
function forget() { // asks in place, because this also removes the reader's own reviews and notes
  const box = h('div', { class: 'pa-ask' }), ask = f => { fill(box, h('button', { type: 'button', class: 'btn-secondary', on: { click: () => { fill(box, h('span', { class: 'pa-small' }, 'This also removes your reviews and notes. It cannot be undone.'), h('button', { type: 'button', class: 'btn-primary', on: { click: () => { store.clear(); many.clear(); history(); $('pa-choose').focus({ preventScroll: true }); toast('Everything saved here was removed.'); } } }, 'Yes, forget all'), h('button', { type: 'button', class: 'btn-secondary', on: { click: () => ask(true) } }, 'Keep them')); box.querySelector('.btn-secondary').focus(); } } }, 'Forget all')); if (f) box.querySelector('button').focus(); };
  ask(); return box;
}
function history() {
  const L = store.get('history', []), el = $('pa-history'); el.hidden = !L.length; if (!L.length) return;
  fill(el, h('div', { class: 'pa-sh' }, h('h2', { class: 'serif' }, 'Earlier reports on this device ', info('history', 'earlier reports')), forget()), h('p', { class: 'pa-muted pa-small' }, 'This list does not keep the papers. Add a paper again to open its result; it gets the same ID.'), h('div', { class: 'pa-table' }, L.map(x => h('div', { class: 'pa-row pa-hist' }, h('span', { class: 'mono pa-rule' }, x.id), h('span', { class: 'pa-obs' }, x.title), h('span', { class: 'pa-marks' }, ['A', 'B', 'C'].map(t => h('span', { class: 'pa-tier t' + t }, `${t} ${x.counts?.[t] ?? 0}`))), h('span', { class: 'mono pa-small' }, ist(x.when))))));
}
function chips(all) {
  const el = $('pa-chips'), C = (label, on, f, tip, dis) => h('button', { type: 'button', class: 'pa-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), tip, disabled: dis, on: { click: f } }, on ? '✓ ' : '', label);
  fill(el, C('Choose for me', auto, () => { auto = true; chosen.clear(); chips(all); el.querySelector('button').focus(); }),
    all.map(([id, l]) => C(l, !auto && chosen.has(id), () => { auto = false; chosen.has(id) ? chosen.delete(id) : chosen.add(id); if (!chosen.size) auto = true; chips(all); [...el.children].find(b => b.textContent.includes(l))?.focus(); })));
}

// ---------- the audit screen ----------
// The result ID is never written to the address bar, so it cannot end up in visitor statistics. Opening an audit adds one step, so Back returns to the start page.
const here = () => location.pathname + location.search;
let last = null, backTo = null;
addEventListener('popstate', e => { if (e.state?.pa && last) { if (!cur) open(last, false); } else if (cur) home(); });
function open(a, push = true) { last = a; if (push && !window.history.state?.pa) try { window.history.scrollRestoration = 'manual'; window.history.pushState({ pa: 1 }, '', here()); } catch { /* not allowed here */ } if (cur && cur !== a) cur.looking?.abort(); if (cur !== a) forgetPlace(); cur = a; a.tab = a.tab || 'overview'; $('pa-home').hidden = true; $('pa-app').hidden = false; if (want && want.id === a.res.result_id && want.f && a.goFinding(want.f)) { want = null; return; } render(); }
function close() { backTo ||= 'ph-try'; if (window.history.state?.pa) window.history.back(); else home(); }
function home() { setTimeout(() => { if (!cur) try { window.history.scrollRestoration = 'auto'; } catch { /* older browser */ } }, 300); cur?.looking?.abort(); cur = null; hideTip(); document.querySelectorAll('#paperaudit dialog[open]').forEach(d => d.close()); $('pa-app').hidden = true; $('pa-home').hidden = false; history(); forgetPlace(); homeNav(); const from = backTo, to = from === 'ph-try' ? null : from; backTo = null;
  const row = from !== 'ph-try' && [...$('pa-batch').querySelectorAll('.pb-row')].find(r => r.querySelector('.pb-id')?.textContent === last?.res.result_id); // back to the same line of a long list
  if (row) { row.scrollIntoView({ block: 'center' }); row.querySelector('button')?.focus({ preventScroll: true }); return; }
  ($(to || 'ph-try') || root).scrollIntoView({ block: 'start' }); (to ? $(to).querySelector('h2') : $('pa-choose').offsetParent ? $('pa-choose') : $('ph-try-h'))?.focus({ preventScroll: true }); }
function homeNav() { pageNav({ page: 'home', box: $('pa-home'), first: n => $('pa-nav').after(n) }); }
function render(top = true) {
  hideTip(); const a = cur, el = $('pa-app'); if (!a) return;
  const nav = h('nav', { class: 'pa-side', 'aria-label': 'Report sections' }, TABS.map(([k, l, d], i) => { const n = a.res.findings.filter(f => RULES[f.rule_id].tab === k).length; return h('button', { type: 'button', class: k === a.tab ? 'on' : '', 'aria-current': k === a.tab ? 'page' : null, tip: { title: l, meaning: d, calc: k === 'overview' ? 'The number on the other sections counts their findings. All of them are listed here.' : k === 'report' ? 'Made from fingerprints of the text, the rules and the packs.' : `The number beside the name is the count of findings in this section: ${n || 'none'} here.`, sure: k === 'overview' || k === 'report' ? '' : 'No number means that these rules raised nothing. It is not a certificate.' }, on: { click: () => a.go(k) } }, h('span', { class: 'mono' }, i + 1), h('span', { class: 'pa-nl' }, l), n ? h('span', { class: 'mono pa-nn', 'aria-label': plural(n, 'finding') }, n) : null); }), h('p', { class: 'meta-label', tip: 'device' }, '● On this device only'), h('p', { class: 'pa-sidenote' }, 'The paper never leaves your browser.'), h('p', { class: 'pa-sidenote' }, feedbackLink('Send feedback')));
  const main = h('div', { class: 'pa-main', id: 'pa-main' }, guide(a.tab, () => render(false)), a.tab === 'overview' && sessionLine(a), PAGES[a.tab](a), nextStep(a));
  const skip = a.tab === 'overview' && a.res.findings.length > 0 && h('button', { type: 'button', class: 'btn-secondary pa-skip', on: { click: () => { const r = main.querySelector('.pa-item .pa-row'); r?.scrollIntoView({ block: 'center' }); r?.focus({ preventScroll: true }); } } }, 'Skip to the findings'); if (skip) main.querySelector('h1')?.after(skip);
  fill(el, bar(a), h('div', { class: 'container pa-bench' }, nav, main));
  pageNav({ page: a.tab, box: main, first: n => main.prepend(n), label: k => TABS.find(t => t[0] === k)?.[1] || 'the last section', open: k => a.go(k) });
  const jn = main.querySelector('#pa-journal'); if (jn) mountJournal(jn, a.res, { base: BASE });
  nav.querySelector('.on')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  if (top) { const y = el.getBoundingClientRect().top + scrollY - 70; if (scrollY > y) scrollTo(0, Math.max(0, y)); main.querySelector('h1')?.focus({ preventScroll: true }); }
}
function bar(a) {
  const out = h('div', { class: 'pa-hits', id: 'pa-hits', hidden: true }), inp = h('input', { type: 'search', id: 'pa-search', placeholder: 'Jump to a rule, citation or page', 'aria-label': 'Jump to a rule, citation or page', autocomplete: 'off', on: { input: e => hits(a, e.target.value, out), keydown: e => { if (e.key === 'ArrowDown') { e.preventDefault(); out.querySelector('button')?.focus(); } else if (e.key === 'Enter') { e.preventDefault(); out.querySelector('button')?.click(); } else if (e.key === 'Escape') { out.hidden = true; } } } });
  const menu = h('div', { class: 'pa-menu', hidden: true }, [['pdf', 'PDF report', 'Every finding, with page numbers and the result ID'], ['md', 'Text report (Markdown)', 'To edit or paste elsewhere'], ['json', 'Data file (JSON)', 'For records and for checking later'], ['print', 'Print this report', 'All screens on paper'], ['ai', 'Prompt for an AI tool', 'Copied to your clipboard']].map(([k, l, d]) => h('button', { type: 'button', on: { click: () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (k === 'ai') a.copy(aiPrompt(a), say, 'Prompt copied.'); else a.exportAs(k).then(() => { if (k !== 'print') say.textContent = 'Saved to your downloads.'; }); btn.focus(); } } }, h('b', null, l), h('span', null, d)))), say = h('span', { class: 'sr-only', role: 'status' });
  const btn = h('button', { type: 'button', class: 'btn-primary', 'aria-expanded': 'false', tip: 'export', on: { click: () => { hideTip(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) menu.querySelector('button').focus(); } } }, icon('down'), 'Export');
  menu.addEventListener('focusout', e => { if (e.relatedTarget && !menu.contains(e.relatedTarget) && e.relatedTarget !== btn) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
  out.addEventListener('keydown', e => { const b = [...out.querySelectorAll('button')], i = b.indexOf(document.activeElement); if (e.key === 'Escape') { out.hidden = true; inp.focus(); } else if (e.key === 'ArrowDown') { e.preventDefault(); b[Math.min(i + 1, b.length - 1)]?.focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); i > 0 ? b[i - 1].focus() : inp.focus(); } });
  menu.addEventListener('keydown', e => { const b = [...menu.children], i = b.indexOf(document.activeElement); if (e.key === 'Escape') { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); } else if (e.key === 'ArrowDown') { e.preventDefault(); b[(i + 1) % b.length].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); b[(i + b.length - 1) % b.length].focus(); } });
  return h('div', { class: 'pa-toolbar' }, h('div', { class: 'container pa-tb' }, h('button', { type: 'button', class: 'pa-tname serif', tip: { title: 'Back to the start', meaning: 'Check another paper. This result stays open only until you leave.', calc: 'PDFs are not stored. Add the same paper again to get the same result and ID.' }, on: { click: close } }, 'PaperAudit'), h('button', { type: 'button', class: 'mono pa-rid', tip: 'resultId', 'aria-label': 'Result ID ' + a.res.result_id, on: { click: () => a.go('report') } }, a.res.result_id), h('span', { class: 'mono pa-lock', tip: 'locked' }, icon('lock'), 'Locked'), h('div', { class: 'pa-search' }, icon('search'), inp, info('search', 'search'), out), h('span', { class: 'mono pa-when', tip: 'when' }, ist(a.when)), many.nav(a), h('div', { class: 'pa-exp' }, btn, menu), h('button', { type: 'button', class: 'btn-secondary pa-new', on: { click: close } }, 'New paper'), say));
}
function hits(a, q, out) {
  q = q.trim().toLowerCase(); if (!q) { out.hidden = true; return; } const R = [], doc = a.res._x.doc, pg = q.match(/^(?:p{1,2}\.?|page)\s*(\d+)$/) || q.match(/^(\d{1,4})$/);
  const B = (l, d, f) => h('button', { type: 'button', on: { click: () => { out.hidden = true; f(); } } }, h('b', null, l), h('span', null, d));
  if (pg) for (let i = 1; i <= (doc.pageCount || 0); i++) if (String(doc.label(i)) === pg[1]) R.push(B('Page ' + pg[1], 'Open this page', () => a.openPage(i, '')));
  for (const f of a.res.findings) if ((f.id + ' ' + f.title + ' ' + f.observed_gap + ' ' + f.snippet_verbatim).toLowerCase().includes(q)) { R.push(B(f.id, short(f.title, 70), () => a.goFinding(f.id))); if (R.length > 6) break; }
  let k = 0; for (const r of a.res.references) if (r.text.toLowerCase().includes(q) && k++ < 4) R.push(B(r.label, r.cites ? `Cited ${plural(r.cites, 'time')}` : 'Never cited', () => a.openPage(r.pages[0] ?? r.page, r.pages.length ? r.label.replace(/ \(.*/, '') : r.text.slice(0, 90))));
  k = 0; if (!pg && q.length > 2) for (const l of doc.lines) { const i = l.t.toLowerCase().indexOf(q); if (i >= 0 && k++ < 4) R.push(B('p. ' + doc.label(l.page), short(l.t.slice(Math.max(0, i - 24)), 70), () => a.openPage(l.page, l.t))); if (k > 4) break; }
  out.hidden = false; fill(out, R.length ? R.slice(0, 12) : h('p', { class: 'pa-none' }, 'Nothing found.'));
}

// ---------- page viewer with the quoted words marked ----------
const flat = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
function marks(doc, page, quote) {
  const q = flat(quote || ''); if (q.length < 3) return new Set(); const L = doc.lines.filter(l => l.page === page), T = L.map(l => flat(l.t)), all = T.join(''), on = new Set();
  let at = all.indexOf(q), len = q.length; for (let k = q.length; at < 0 && k >= 12; k = Math.floor(k * 0.7)) { at = all.indexOf(q.slice(0, k)); len = k; if (at < 0) { const z = all.indexOf(q.slice(-k)); if (z >= 0) at = z; } }
  if (at < 0) return on; let pos = 0; L.forEach((l, i) => { const a = pos, b = pos + T[i].length; if (T[i] && a < at + len && b > at) on.add(l); pos = b; }); return on;
}
async function viewer(a, page, quote) {
  hideTip(); const doc = a.res._x.doc, last = doc.pageCount || 1, back = document.activeElement; let n = Math.min(Math.max(1, page || 1), last), job = 0, zoom = a.pdf && innerWidth <= 620 ? 1.7 : 1;
  const title = h('h2', { class: 'serif', 'aria-live': 'polite' }), body = h('div', { class: 'pa-page', tabindex: 0 }), d = h('dialog', { class: 'pa-view', 'aria-label': 'Page of the paper' }, h('div', { class: 'pa-vh' }, title, h('div', { class: 'pa-vb' }, a.pdf && h('button', { type: 'button', class: 'pa-sq', 'aria-label': 'Smaller', on: { click: () => { zoom = Math.max(1, zoom / 1.35); draw(); } } }, '−'), a.pdf && h('button', { type: 'button', class: 'pa-sq', 'aria-label': 'Larger', on: { click: () => { zoom = Math.min(4, zoom * 1.35); draw(); } } }, '+'), h('button', { type: 'button', class: 'pa-sq', 'aria-label': 'Previous page', on: { click: () => { if (n > 1) { n--; draw(); } } } }, icon('back')), h('button', { type: 'button', class: 'pa-sq', 'aria-label': 'Next page', on: { click: () => { if (n < last) { n++; draw(); } } } }, icon('next')), h('button', { type: 'button', class: 'pa-sq', 'aria-label': 'Close', on: { click: () => d.close() } }, icon('close')))), body);
  const draw = async () => {
    const me = ++job; title.textContent = `Page ${doc.label(n)}` + (a.pdf && String(doc.label(n)) !== String(n) ? ` (page ${n} of the file)` : ''); const on = marks(doc, n, n === page ? quote : '');
    if (!a.pdf) { fill(body, h('div', { class: 'pa-textpage serif' }, doc.lines.filter(l => l.page === n).map(l => h('p', null, on.has(l) ? h('mark', null, l.t) : l.t)))); body.querySelector('mark')?.scrollIntoView({ block: 'center' }); return; }
    fill(body, h('p', { class: 'pa-none' }, 'Opening the page…'));
    try {
      const pg = await a.pdf.getPage(n); if (me !== job) return; const v1 = pg.getViewport({ scale: 1 }), w = Math.min(body.clientWidth - 2, 980) * zoom, sc = Math.max(0.5, w / v1.width), dpr = Math.min(devicePixelRatio || 1, 2), vp = pg.getViewport({ scale: sc * dpr }), c = h('canvas', { width: Math.floor(vp.width), height: Math.floor(vp.height), role: 'img', 'aria-label': 'Page ' + doc.label(n) + ' of the paper' });
      c.style.width = Math.floor(vp.width / dpr) + 'px'; const sheet = h('div', { class: 'pa-sheet' }, c); sheet.style.width = c.style.width; await pg.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp }).promise; if (me !== job) return;
      for (const l of on) { const [x1, y1] = vp.convertToViewportPoint(l.x + v1.viewBox[0], l.y + v1.viewBox[1]), [x2] = vp.convertToViewportPoint(l.x2 + v1.viewBox[0], l.y + v1.viewBox[1]), hgt = l.size * sc * 1.25, m = h('i', { class: 'pa-hl2' }); Object.assign(m.style, { left: Math.min(x1, x2) / dpr + 'px', top: y1 / dpr - hgt * 0.8 + 'px', width: Math.abs(x2 - x1) / dpr + 'px', height: hgt + 'px' }); sheet.append(m); }
      fill(body, sheet, on.size ? h('p', { class: 'sr-only' }, 'Marked words: ' + [...on].map(l => l.t).join(' ')) : null); const m = sheet.querySelector('.pa-hl2'); if (m) { body.scrollTop = Math.max(0, m.offsetTop - body.clientHeight / 3); body.scrollLeft = Math.max(0, m.offsetLeft - 16); }
    } catch { fill(body, h('div', { class: 'pa-textpage serif' }, doc.lines.filter(l => l.page === n).map(l => h('p', null, on.has(l) ? h('mark', null, l.t) : l.t)))); }
  };
  d.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' && n > 1) { n--; draw(); } else if (e.key === 'ArrowRight' && n < last) { n++; draw(); } });
  d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.addEventListener('close', () => { job++; d.remove(); if (back?.isConnected) back.focus({ preventScroll: true }); });
  root.append(d); d.showModal(); draw();
}
// the browser's own print command gives the whole audit too
addEventListener('beforeprint', () => { if (cur && !document.documentElement.classList.contains('pa-printing')) printAll(cur); });
function printAll(a) {
  hideTip(); const all = h('div', { class: 'pa-printall' }), keep = new Set(a.open); a.open = new Set(a.res.findings.map(f => f.id));
  all.append(h('p', { class: 'mono' }, `PaperAudit · ${a.res.result_id} · revision ${a.res.revision} · ${ist(a.when)}`), ...Object.values(PAGES).map(f => f(a)));
  for (const l of [...all.querySelectorAll('.pa-ledger')].slice(1)) l.remove(); // each finding once
  for (const d of all.querySelectorAll('.pa-mang')) d.open = true;
  a.open = keep; root.append(all); document.documentElement.classList.add('pa-printing'); const de = document.documentElement, was = de.dataset.theme; if (was === 'dark') de.dataset.theme = 'light'; const title = document.title; document.title = fileName(a, 'report'); const end = () => { all.remove(); document.title = title; if (was) de.dataset.theme = was; document.documentElement.classList.remove('pa-printing'); }; addEventListener('afterprint', end, { once: true }); try { const c = new CSSStyleSheet(); c.replaceSync(`@page { @bottom-left { content: "PaperAudit | ${a.res.result_id}"; font: 9pt sans-serif; } @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 9pt sans-serif; } }`); document.adoptedStyleSheets = [...document.adoptedStyleSheets, c]; addEventListener('afterprint', () => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(x => x !== c); }, { once: true }); } catch { /* an older browser prints without them */ }
  return end;
}

// ---------- wiring ----------
const drop = $('pa-drop'), fileIn = $('pa-file');
$('pa-choose').addEventListener('click', () => fileIn.click());
fileIn.addEventListener('change', () => { const f = [...fileIn.files]; fileIn.value = ''; run(f); });
for (const e of ['dragenter', 'dragover']) drop.addEventListener(e, x => { x.preventDefault(); drop.classList.add('over'); });
for (const e of ['dragleave', 'drop']) drop.addEventListener(e, x => { x.preventDefault(); drop.classList.remove('over'); });
drop.addEventListener('drop', async e => run(await dropped(e.dataTransfer)));
const mode = t => { for (const [b, on] of [[$('pa-tab-file'), t === 'one'], [$('pa-tab-many'), t === 'many']]) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } drop.hidden = t !== 'one'; $('pa-many').hidden = t !== 'many'; $('pa-paste').hidden = t !== 'text'; $('pa-pasteline').hidden = t === 'text'; $('pa-error').hidden = true; if (t === 'text') $('pa-text').focus(); };
$('pa-tab-file').addEventListener('click', () => mode('one')); $('pa-tab-many').addEventListener('click', () => mode('many')); $('pa-tab-text').addEventListener('click', () => mode('text'));
// several papers: ui/batch.js does the work in background workers and hands a finished paper back here to be shown
const many = mountBatch({
  into: $('pa-many'), out: $('pa-batch'), base: BASE, vendor: VENDOR, errors: ERR, loadPdf, save, readScan, isImage,
  packs: async () => { const d = await loadData().catch(() => null), p = packsNow(); return p && d ? [...p, ...d.packs.map(x => x.pack_id).filter(x => /^global/.test(x))] : null; },
  makePaper: async x => { const d = await loadData(); await breathe(); return new Paper({ input: x.input, pdf: x.pdf, data: d, res: audit(x.input, d, x.packs ? { packs: x.packs } : {}), name: x.name, fileHash: x.fileHash, bytes: x.bytes, when: x.when }); },
  files: async a => { await journalReady(a.res, BASE).catch(() => {}); return [{ name: fileName(a, 'report', 'pdf'), data: reportPdf(a, journalRows(a.res)) }, { name: fileName(a, 'report', 'md'), data: toMarkdown(a) }, { name: fileName(a, 'data', 'json'), data: toJson(a) }]; },
  open: a => { remember(a); open(a); }, back: () => { backTo = 'pa-batch'; close(); }
});
$('pa-run-text').addEventListener('click', async () => { if (busy) return; busy = true; $('pa-error').hidden = true; status('Running the twelve checks…', 70); try { const d = await loadData(), p = packsNow(); const a = await readText($('pa-text').value, p && [...p, ...d.packs.map(x => x.pack_id).filter(x => /^global/.test(x))]); batch = [a]; remember(a); status(''); open(a); } catch (e) { if (!e.code) console.error(e); fail(e.code || 'other'); } finally { busy = false; } });
async function sample() { if (busy) return; status('Opening the sample…', 5); try { const r = await fetch(BASE + 'sample-paper.pdf'); if (!r.ok) throw 0; await run([new File([await r.arrayBuffer()], 'sample-paper.pdf', { type: 'application/pdf' })], true); } catch { fail('load'); } }
$('pa-sample').addEventListener('click', sample);
$('pa-check').addEventListener('click', () => $('pa-check-file').click());
$('pa-check-file').addEventListener('change', e => { if (e.target.files[0]) checkReport(e.target.files[0], $('pa-check-out')); e.target.value = ''; });
document.addEventListener('keydown', e => { if (e.key === '/' && cur && !/^(?:INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !root.querySelector('dialog[open]')) { e.preventDefault(); $('pa-search')?.focus(); } });
document.addEventListener('click', e => { for (const m of root.querySelectorAll('.pa-menu:not([hidden])')) if (!m.parentNode.contains(e.target)) { m.hidden = true; m.previousSibling.setAttribute('aria-expanded', 'false'); } const o = $('pa-hits'); if (o && !o.parentNode.contains(e.target)) o.hidden = true; });
[...$('pa-twelve').children].forEach((li, i) => { const rs = Object.values(RULES).filter(r => r.dim === i + 1); li.tabIndex = 0; li.dataset.tip = tipId({ title: DIMENSIONS[i].name, meaning: rs.map(r => r.title).join('. ') + '.', calc: `${plural(rs.length, 'fixed rule')}, the same for every paper and every country.` }); });
chips([['in-v0.2', 'India'], ['us-v0.2', 'United States'], ['uk-v0.2', 'United Kingdom'], ['eu-v0.2', 'European Union']]);
loadData().then(d => chips(d.packs.filter(p => !/^global/.test(p.pack_id)).map(p => [p.pack_id, packName(p.pack_id)]).sort((a, b) => (b[1] === 'India') - (a[1] === 'India') || (a[1] < b[1] ? -1 : 1)))).catch(() => {});
history();
const m = decodeURIComponent(location.hash).match(/^#(PA-\d{4}-\d{4}-[0-9A-F]{8})(?:\/([A-Z]+(?:-[A-Z]+)*-\d+\.\d+))?$/);
if (m) { try { window.history.replaceState(null, '', here()); } catch { /* not allowed here */ } want = { id: m[1], f: m[2] }; status(`This link is for result ${m[1]}${m[2] ? `, finding ${m[2]}` : ''}. Add the same paper to open it. PaperAudit has no copy, so a link cannot carry one.`); fetch(BASE + 'sample-id.json').then(r => r.json()).then(j => { if (j.result_id === m[1]) sample(); }).catch(() => {}); }
else if (window.history.state?.pa) { try { window.history.replaceState(null, '', here()); } catch { /* not allowed here */ } status('The page was reloaded, so the open result was closed. Add the same paper again to get the same result and ID. Your reviews and notes are kept.'); // the browser puts the old scroll position back after loading, so the move to the message comes after that
  try { window.history.scrollRestoration = 'manual'; } catch { /* older browser */ } const show = () => setTimeout(() => { if (!cur) $('pa-status').scrollIntoView({ block: 'center', behavior: 'instant' }); try { window.history.scrollRestoration = 'auto'; } catch { /* older browser */ } }, 150); show(); if (document.readyState !== 'complete') addEventListener('load', show, { once: true }); }
if (!cur) homeNav();
root.dataset.ready = '1';
// fetch the rules and the PDF reader early, so that the first audit also works without a connection
if (!navigator.connection?.saveData) setTimeout(() => loadData().then(loadPdf).then(() => { root.dataset.offline = '1'; }).catch(() => {}), 600);
