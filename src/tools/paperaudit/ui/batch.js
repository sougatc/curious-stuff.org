// Several papers at once: a queue, a few background workers, one row per paper and one download for all of them.
// The table is for finding your way. It is never sorted by findings, because counts do not rank papers or authors.
import { h, fill, icon, info, num, plural, short } from './dom.js';
import { RULES, sha256Bytes } from '../engine/audit.js';
import { store } from './batch-store.js';
import { reader, summary, pack, unpack } from './batch-job.js';
import { zip } from './zip.js';
import { correctText, canCorrect } from './scan.js';
import { size, secs, textWarning, warnBox } from './live.js';

export const MAX = 100;
const MB = 1e6, IN_FLIGHT = 120 * MB, RECYCLE = 15, PATIENCE = 180; // seconds without any sign of life before a paper is given up
const MORE = {
  slow: ['This paper took too long', 'We stopped it so that the others could finish. Try it on its own.'],
  crash: ['This paper used up the memory of this device', 'The others were not affected. Try it on its own, or on a computer.'],
  gone: ['This file could not be read', 'It was moved, changed or is not downloaded yet. Add it again.'],
  lost: ['Not checked before the page was closed', 'The file itself is not kept. Add it again to check it.'],
  stopped: ['Stopped', 'Press Continue to check it.']
};
// how many papers at a time: fewer on phones and on machines with little memory, and always one core left for the page
export function lanes(n = navigator) {
  const cores = n.hardwareConcurrency || 2, mem = n.deviceMemory || 4, phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
  return phone ? (cores >= 6 && mem >= 4 ? 2 : 1) : Math.max(1, Math.min(4, cores - 1, Math.floor(mem / 1.5)));
}

// readScan(file, { onProgress, signal, all }) is optional and gives { input, pdf, grade }: scans wait until the ordinary papers are finished, then run one at a time.
// o: { into, out, base, vendor, errors, packs(), loadPdf(), makePaper(x), files(paper), open(paper), back(), save(name, blob) }
export function mountBatch(o) {
  const items = [], pool = new Set(), W = { base: o.base, vendor: o.vendor }; let paused = false, failed = false, seq = 0, cur = null, token = 0, tick = 0, wake = null, sort = 'added', local = null, zipping = false, packs = null;
  const why = c => MORE[c] || o.errors[c] || o.errors.other, has = s => items.filter(i => i.state === s), live = () => items.some(i => /^(?:run|wait|scan)$/.test(i.state));

  // ---------- queue ----------
  // pictures, and papers the reader wants read again, go straight to the scan line
  const lane = it => o.readScan && (it.all || o.isImage?.(it.file)) ? 'scan' : 'wait';
  async function add(files) {
    files = [...files]; if (!files.length) return;
    const room = MAX - items.length, over = files.length - room; note(over > 0 ? `${plural(MAX, 'paper')} is the most for one batch, so ${plural(over, 'file was', 'files were')} left out.` : '');
    packs = await o.packs();
    for (const f of files.slice(0, Math.max(0, room))) {
      let it = items.find(i => i.state === 'fail' && /^(?:lost|gone)$/.test(i.code) && i.name === f.name);
      if (!it) { it = { id: crypto.randomUUID?.() || String(Math.random()), n: ++seq, name: f.name }; items.push(it); }
      Object.assign(it, { file: f, size: f.size, code: null, tries: 0, packs, pct: 0, all: false, grade: null, scanned: false }); it.state = lane(it); keep(it);
    }
    paused = false; mark(); draw(); out.scrollIntoView({ block: 'start' }); out.querySelector('h2')?.focus({ preventScroll: true }); next();
  }
  const mark = () => { began = { t: performance.now(), d: has('done').length + has('fail').length }; };
  const keep = (it, text) => store.put({ id: it.id, n: it.n, name: it.name, size: it.size, state: it.state, code: it.code, row: it.row, fileHash: it.fileHash, bytes: it.bytes, when: it.when, packs: it.packs, scanned: it.scanned, grade: it.grade }, text);
  function next() {
    if (!paused) for (;;) {
      const it = items.find(i => i.state === 'wait'), busy = has('run'); if (!it) { if (!busy.length) { const s = items.find(i => i.state === 'scan'); if (s) scan(s); } break; }
      if (busy.length >= (failed ? 1 : lanes()) || (busy.length && busy.reduce((a, b) => a + b.size, 0) + it.size > IN_FLIGHT)) break; // very large files take turns
      start(it);
    }
    if (!has('run').length) { for (const w of pool) { w.terminate(); pool.delete(w); } clearInterval(tick); tick = 0; wake?.release?.().catch(() => {}); wake = null; }
    else { tick ||= setInterval(beat, 1000); if (!wake) { wake = {}; navigator.wakeLock?.request('screen').then(l => { if (has('run').length) wake = l; else l.release(); }).catch(() => {}); } }
    head();
  }
  // counts ticks, not the clock, so a laptop that slept does not make every paper look stuck
  const beat = () => { for (const it of has('run')) if (++it.quiet > PATIENCE) end(it, 'slow', true); else if (it.quiet > 6 && it.lab) it.lab.textContent = `${it.step}: still working, ${it.quiet} s`; now(); };
  function worker() {
    let w = [...pool].find(x => !x.job); if (w) return w;
    w = new Worker(new URL('./batch-worker.js', import.meta.url), { type: 'module' }); w.count = 0; pool.add(w); w.postMessage({ init: W });
    w.onmessage = e => { const m = e.data, it = w.job; if (m.ready) { w.up = true; return; } if (!it) return; it.quiet = 0; if (m.say) return progress(it, m.say, m.a, m.b, m.t); if (m.fail) end(it, m.fail); else done(it, m.done); };
    w.onerror = e => { e.preventDefault?.(); const it = w.job; w.terminate(); pool.delete(w); if (!w.up) { failed = true; if (it) { it.state = 'wait'; it.w = null; row(it); } next(); } else if (it) { if (!it.tries++) { it.state = 'wait'; it.w = null; row(it); next(); } else end(it, 'crash', true); } };
    return w;
  }
  function start(it) {
    Object.assign(it, { state: 'run', quiet: 0, pct: 2, step: 'Opening the file' }); row(it);
    if (!failed) { try { const w = worker(); w.job = it; it.w = w; w.postMessage({ job: { file: it.file, packs: it.packs } }); return; } catch { failed = true; } }
    // no module workers in this browser: one at a time, on the page
    local ||= reader(W); const t = it.turn = {}; setTimeout(() => local(it.file, it.packs, (k, a, b, x) => { if (it.turn === t) { it.quiet = 0; progress(it, k, a, b, x); } }).then(r => it.turn === t && done(it, r), e => it.turn === t && end(it, e.code || 'other')), 20);
  }
  async function scan(it) {
    const t = it.turn = {}; it.ctl = new AbortController(); Object.assign(it, { state: 'run', quiet: 0, pct: 2, step: 'Reading a scan' }); row(it);
    try {
      const { input, pdf, grade } = await o.readScan(it.file, { signal: it.ctl.signal, all: it.all, onProgress: (a, b, i) => { if (it.turn === t) { it.quiet = 0; if (i?.grade && i.grade.text !== it.grade?.text) { it.grade = i.grade; row(it); } progress(it, 'scan', a, b, i?.text); } } }); pdf?.loadingTask?.destroy(); if (it.turn !== t) return; if (grade) it.grade = grade;
      const fileHash = it.fileHash || sha256Bytes(new Uint8Array(await it.file.arrayBuffer())), p = await o.makePaper({ input, pdf: null, name: it.name, fileHash, bytes: it.size, when: Date.now(), packs: it.packs }), text = await pack(input);
      if (it.turn === t) { it.scanned = true; done(it, { row: summary(p.res), fileHash, bytes: it.size, text, grade: it.grade }); }
    } catch (e) { if (it.turn === t) end(it, typeof e?.code === 'string' ? e.code : 'other'); }
  }
  function progress(it, k, a, b, t) { it.step = k === 'check' ? t || 'Running the checks' : t || `Reading page ${a} of ${b}`; it.pct = k === 'check' ? 86 + (b ? 13 * a / b : 0) : b ? Math.max(k === 'scan' ? it.pct : 0, 5 + 80 * a / b) : it.pct; row(it, true); }
  function free(it, kill) { it.turn = null; it.ctl?.abort(); it.ctl = null; const w = it.w; it.w = null; if (!w) return; w.job = null; if (kill || ++w.count >= RECYCLE) { w.terminate(); pool.delete(w); } }
  function end(it, code, kill) {
    if (code === 'no_text' && o.readScan && !it.ctl) { free(it); it.state = 'scan'; row(it); next(); return; }
    free(it, kill); if (it.was) { undo(it); note(`${short(it.row.title || it.name, 60)}: ${why(code).join('. ')} The first report is unchanged.`); next(); return; } Object.assign(it, { state: 'fail', code, pct: 0 }); keep(it); row(it); next(); }
  async function done(it, r) { free(it); Object.assign(it, { state: 'done', was: null, grade: r.grade || null, row: r.row, fileHash: r.fileHash, bytes: r.bytes, when: Date.now(), pct: 100 }); row(it); twins(); next(); await keep(it, r.text); it.kept = true; foot(); }
  function stop() { paused = true; for (const it of has('run')) { free(it, true); if (it.was) undo(it); else { it.state = lane(it); row(it); } } for (const it of has('scan')) if (it.was) undo(it); next(); }
  // a second reading from the pictures of the pages. If it is stopped or fails, the first report comes back
  function again(it) { if (!it.file || !o.readScan) return; it.was = { grade: it.grade, scanned: it.scanned }; it.all = true; it.grade = null; it.state = 'scan'; paused = false; mark(); row(it); next(); }
  function undo(it) { Object.assign(it, it.was, { was: null, all: false, state: 'done', pct: 100 }); row(it); }
  function retry(it) { if (!it.file) { pick.click(); return; } Object.assign(it, { state: lane(it), code: null, tries: 0 }); paused = false; row(it); next(); }
  async function clear() { token++; stop(); paused = false; const ids = items.map(i => i.id); items.length = 0; seq = 0; cur = null; draw(); await store.drop(ids); }

  // ---------- opening one report: the same rules run again on the saved text, which gives the same report and ID ----------
  async function paper(it) {
    const input = await unpack(await store.text(it.id));
    const p = await o.makePaper({ input, pdf: null, name: it.name, fileHash: it.fileHash, bytes: it.bytes, when: it.when, packs: it.packs });
    if (p.res.result_id !== it.row.result_id) { it.row = summary(p.res); keep(it); row(it); } // the rules were updated after this paper was checked
    p.session = null; p.grade = it.grade; p.reread = it.grade?.oldText && it.file && o.readScan ? () => { o.back(); again(it); } : null; return p;
  }
  async function pdfOf(it) { // only for showing pages; the report does not depend on it
    if (!it.file || !/\.pdf$/i.test(it.name) && it.file.type !== 'application/pdf') return null;
    try { const lib = await o.loadPdf(); return await lib.getDocument({ data: new Uint8Array(await it.file.arrayBuffer()), isEvalSupported: false, useSystemFonts: false, cMapUrl: o.vendor + 'pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: o.vendor + 'pdfjs/standard_fonts/', verbosity: 0 }).promise; } catch { return null; }
  }
  async function show(it) {
    const me = ++token; note(`Opening ${short(it.row.title || it.name, 60)}…`);
    try { const p = await paper(it), pdf = await pdfOf(it); if (me !== token) { pdf?.loadingTask.destroy(); return; } cur?.p.pdf?.loadingTask?.destroy(); p.pdf = pdf; p.file = it.file; cur = { it, p }; if (canCorrect(p)) p.correct = () => correctText({ input: p.input, pdf, file: it.file, label: p.lab, onSave: next => corrected(it, next) }); note(''); o.open(p); }
    catch (e) { if (me === token) { console.error(e); note('This report could not be opened. Add the paper again.'); } }
  }
  // the reader put misread words right: check again, keep the new text and show the new report
  async function corrected(it, next) {
    const r = await o.makePaper({ input: next, pdf: null, name: it.name, fileHash: it.fileHash, bytes: it.bytes, when: Date.now(), packs: it.packs });
    it.row = summary(r.res); it.when = Date.now(); await keep(it, await pack(next)); row(it); twins(); foot(); show(it);
  }
  // for the bar above an open report
  function nav(p) {
    if (cur?.p !== p) return null; const L = order().filter(i => i.state === 'done'), i = L.indexOf(cur.it); if (L.length < 2) return null;
    const B = (k, l, it) => h('button', { type: 'button', class: 'pa-sq', 'aria-label': l, disabled: !it, on: { click: () => show(it) } }, icon(k));
    return h('div', { class: 'pb-nav' }, h('button', { type: 'button', class: 'btn-secondary', on: { click: () => o.back() } }, 'All papers'), B('back', 'Previous paper', L[i - 1]), h('span', { class: 'mono' }, `${i + 1} of ${L.length}`), B('next', 'Next paper', L[i + 1]));
  }

  // ---------- one file with everything ----------
  const slug = t => t.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 50).toLowerCase() || 'paper', two = n => String(n).padStart(2, '0');
  const cell = v => { v = String(v ?? '').replace(/\s+/g, ' '); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  async function all() {
    if (zipping) return; zipping = true; head(); const L = has('done'), F = []; let k = 0;
    try {
      for (const it of L) { note(`Preparing ${++k} of ${L.length}…`); await new Promise(r => setTimeout(r)); const p = await paper(it), dir = `${two(it.n)}-${slug(it.row.title || it.name)}/`; for (const f of await o.files(p)) F.push({ name: dir + f.name, data: f.data }); }
      const rows = [['No.', 'Title', 'File', 'Status', 'Report ID', 'Tier A', 'Tier B', 'Tier C', 'Pages', 'Same text as no.', 'Text fingerprint', 'Language'], ...items.map(i => [i.n, i.row?.title, i.name, i.state === 'done' ? 'Checked' : i.state === 'fail' ? 'Not checked: ' + why(i.code)[0] : 'Not checked yet', i.row?.result_id, i.row?.counts.A, i.row?.counts.B, i.row?.counts.C, i.row?.pages, i.twin?.n, i.row?.text, i.row?.lang || (i.row ? 'English' : '')])];
      F.unshift({ name: 'summary.csv', data: '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n' }, { name: 'READ-ME.txt', data: 'PaperAudit: reports for several papers\r\n\r\nsummary.csv lists every paper. Each folder holds the report for one paper, with the same ID it gets when it is checked on its own.\r\n\r\nThe counts help you find your way. They do not rank papers or authors: a longer paper, or one with more numbers in it, often has more findings.\r\n' });
      o.save(`paperaudit-${L.length}-papers.zip`, await zip(F)); note('Saved to your downloads.');
    } catch (e) { console.error(e); note('The file could not be made. Please try again.'); } finally { zipping = false; head(); }
  }

  // ---------- screen ----------
  const out = o.out, pick = h('input', { type: 'file', class: 'sr-only', multiple: true, accept: 'application/pdf,.pdf,.txt,text/plain' + (o.readScan ? ',image/jpeg,image/png,image/webp' : ''), tabindex: -1, 'aria-label': 'Choose papers to check', on: { change: () => { const f = [...pick.files]; pick.value = ''; add(f); } } });
  const box = h('div', { class: 'pa-drop pb-drop' }, icon('file'), h('p', { class: 'serif' }, 'Drop your papers here'), h('p', { class: 'pa-muted' }, `Up to ${MAX} PDFs, or a whole folder. They are checked a few at a time, and each gets its own report.`), pick, h('button', { type: 'button', class: 'btn-primary', on: { click: () => pick.click() } }, 'Choose files'));
  const catchDrop = el => { for (const e of ['dragenter', 'dragover']) el.addEventListener(e, x => { x.preventDefault(); box.classList.add('over'); }); for (const e of ['dragleave', 'drop']) el.addEventListener(e, x => { x.preventDefault(); box.classList.remove('over'); }); el.addEventListener('drop', async e => add(await dropped(e.dataTransfer))); };
  const sayer = h('p', { class: 'pb-note', role: 'status' }), heading = h('h2', { class: 'serif', tabindex: -1 }), nowLine = h('p', { class: 'pb-now' }), bar = h('progress', { class: 'pb-prog', max: 100, value: 0, 'aria-label': 'Progress of the whole batch' }), btns = h('div', { class: 'pa-acts pb-acts' }), list = h('div', { class: 'pa-table', role: 'list' }), under = h('div'), tools = h('div', { class: 'pb-tools' });
  const note = t => { sayer.textContent = t; }, btn = (l, f, c = 'btn-secondary', dis) => h('button', { type: 'button', class: c, disabled: dis, on: { click: f } }, l);
  const order = () => sort === 'title' ? [...items].sort((a, b) => (a.row?.title || a.name).localeCompare(b.row?.title || b.name) || a.n - b.n) : items;
  // one plain line for the whole batch. The time left comes from the papers finished so far, and is left out until there are three
  function now() {
    const r = has('run'), w = has('wait').length, c = has('scan').length, d = has('done').length + has('fail').length, scans = r.some(i => i.ctl) || c; nowLine.hidden = !live(); if (nowLine.hidden) return;
    const n = d - began.d, left = (performance.now() - began.t) / n * (w + r.length / 2);
    nowLine.textContent = paused ? 'Stopped. Finished papers are ready to open. Press Continue for the rest.' : [r.length && (r.some(i => i.ctl) ? 'Reading a scan now' : `${num(r.length)} being checked now`), w && `${num(w)} waiting`, c && `${plural(c, 'scan')} kept for the end, because scans take longer`, `${num(d)} finished`, !scans && n >= 3 && left > 2e3 && `about ${secs(left)} left`].filter(Boolean).join(' · ') + '. You can open any finished paper while the rest continue.';
  }
  let hk = '', began = { t: 0, d: 0 };
  function head() {
    now();
    const d = has('done').length, f = has('fail').length, w = has('wait').length + has('scan').length, r = has('run').length, T = items.length;
    const key = [d, f, w, r, T, paused, zipping].join(); if (key === hk) return; hk = key;
    heading.textContent = live() ? paused ? `Stopped at ${num(d + f)} of ${plural(T, 'paper')}` : `Checking ${num(Math.min(d + f + r, T))} of ${plural(T, 'paper')}` : `${plural(d, 'paper')} checked${f ? `, ${num(f)} not checked` : ''}`;
    bar.hidden = !live(); bar.value = T ? 100 * (d + f) / T : 0; const at = [...btns.children].find(b => b === document.activeElement)?.textContent;
    fill(btns, live() && (paused ? btn('Continue', () => { paused = false; mark(); next(); }, 'btn-primary') : btn('Stop', stop)), d > 0 && h('button', { type: 'button', class: live() ? 'btn-secondary' : 'btn-primary', disabled: zipping, on: { click: all } }, icon('down'), d === T && T > 1 ? 'Download all reports' : `Download ${plural(d, 'report')}`), btn('Add more', () => pick.click(), 'btn-secondary', T >= MAX), btn('Clear', clear));
    if (at) [...btns.children].find(b => b.textContent === at)?.focus(); foot();
  }
  function foot() {
    const D = has('done').filter(i => !i.twin); if (live() || D.length < 2) { fill(under, keepLine()); return; }
    const c = new Map(); for (const i of D) for (const r of i.row.rules) c.set(r, (c.get(r) || 0) + 1);
    const top = [...c].filter(x => x[1] > 1).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5);
    fill(under, top.length > 0 && h('div', { class: 'pa-panel pb-top' }, h('h3', null, 'What comes up most in this batch ', info({ title: 'What comes up most', meaning: 'The checks that raised something in the largest number of these papers.', calc: 'Each paper counts once for each check, however often the check raised something. Copies of the same paper count once.' }, 'what comes up most')), top.map(([r, n]) => h('p', null, h('span', null, RULES[r]?.title || r), h('b', { class: 'mono' }, `${n} of ${D.length}`)))), keepLine());
  }
  const keepLine = () => h('p', { class: 'pa-muted pa-small' }, 'Counts help you find your way. They do not rank papers or authors. ', store.saved ? 'The results and the text that was read stay in this browser, so a refresh does not lose them. Press Clear to remove them. They are also removed if you come back after 24 hours. Your files are not stored.' : 'This browser does not allow saving, so the results are kept only until you close or refresh this page.');
  function twins() { const seen = new Map(); for (const i of items) { const was = i.twin; i.twin = null; if (i.state === 'done') { if (seen.has(i.row.text)) i.twin = seen.get(i.row.text); else seen.set(i.row.text, i); } if (was !== i.twin) row(i); } }
  function row(it, quick) {
    if (!it.el) return; if (quick && it.bar) { it.bar.value = it.pct; it.lab.textContent = it.step; return; } it.bar = null;
    const held = it.el.contains(document.activeElement), t = it.row?.title || it.name, mid = it.state === 'done' ? h('span', { class: 'pa-marks' }, ['A', 'B', 'C'].map(k => h('span', { class: 'pa-tier t' + k, 'aria-label': `Tier ${k}: ${it.row.counts[k]}` }, `${k} ${it.row.counts[k]}`))) : it.state === 'run' ? h('span', { class: 'pb-run' }, it.bar = h('progress', { max: 100, value: it.pct, 'aria-label': 'Progress of ' + it.name }), it.lab = h('span', { class: 'mono' }, it.step)) : h('span', { class: 'pa-muted' }, it.state === 'wait' ? 'Waiting' : it.state === 'scan' ? 'A scan: waiting for its turn' : 'Not checked');
    const sub = it.state === 'fail' ? why(it.code).join('. ') : it.state === 'done' ? [it.row.title && it.name, it.row.pages && plural(it.row.pages, 'page'), plural(it.row.words, 'word'), it.scanned && 'Read from a scan' + (it.grade?.expected ? ': expect ' + it.grade.expected : ''), it.twin && `Same text as no. ${it.twin.n}`].filter(Boolean).join(' · ') : size(it.size);
    fill(it.el, h('span', { class: 'mono pb-n' }, it.n), h('span', { class: 'pa-obs' }, h('b', null, short(t, 160)), it.state === 'done' && h('span', { class: 'mono pb-id' }, it.row.result_id), sub && h('span', { class: 'pa-muted pb-sub' }, sub), warnBox(textWarning(it.grade, it.state === 'done' ? it.row?.langNote ? null : it.row?.parser : null)), it.state === 'done' && warnBox(it.row?.langNote), it.state === 'done' && it.grade?.oldText && it.file && o.readScan && h('button', { type: 'button', class: 'pa-link', on: { click: () => again(it) } }, 'Read it again from the page pictures')), mid, it.state === 'done' ? h('button', { type: 'button', class: 'btn-secondary', 'aria-label': `Open the report for ${t}`, on: { click: () => show(it) } }, 'Open') : it.state === 'fail' ? h('button', { type: 'button', class: 'btn-secondary', 'aria-label': `${it.file ? 'Try again' : 'Add again'}: ${it.name}`, on: { click: () => retry(it) } }, it.file ? 'Try again' : 'Add again') : h('span'));
    if (held) [...it.el.querySelectorAll('button')].pop()?.focus();
  }
  function draw() {
    out.hidden = !items.length; hk = ''; if (!items.length) { fill(out); return; }
    for (const it of items) if (!it.el) { it.el = h('div', { class: 'pa-row pb-row', role: 'listitem' }); row(it); }
    const sel = h('select', { on: { change: e => { sort = e.target.value; fill(list, order().map(i => i.el)); } } }, [['added', 'Order added'], ['title', 'Title, A to Z']].map(([v, l]) => h('option', { value: v, selected: v === sort }, l)));
    fill(tools, h('label', { class: 'pa-lab inline' }, 'Order', sel)); fill(list, order().map(i => i.el)); fill(out, h('div', { class: 'pa-sh' }, heading, btns), nowLine, bar, sayer, items.length > 5 && tools, list, under); twins(); head();
  }

  // ---------- start ----------
  fill(o.into, box); catchDrop(box); catchDrop(out);
  addEventListener('beforeunload', e => { if (has('run').length) { e.preventDefault(); e.returnValue = ''; } });
  const ready = store.restore().then(L => {
    if (!L.length || items.length) return; for (const x of L) { const it = { ...x, pct: 0 }; if (it.state !== 'done' && it.state !== 'fail') { it.state = 'fail'; it.code = 'lost'; } it.n = ++seq; items.push(it); } draw();
  });
  return { add, nav, clear, ready, items, get running() { return live() && !paused; } };
}

// a dropped folder is opened, and only papers are taken from it
export async function dropped(t) {
  const E = [...t.items || []].map(i => i.webkitGetAsEntry?.()).filter(Boolean), files = [...t.files]; if (!E.some(e => e.isDirectory)) return files;
  const got = [], walk = async e => { if (got.length > 1000) return; if (e.isFile) { const f = await new Promise((y, n) => e.file(y, n)).catch(() => null); if (f && !f.name.startsWith('.') && (/\.(?:pdf|txt)$/i.test(f.name) || E.includes(e))) got.push(f); } else { const r = e.createReader(); for (;;) { const part = await new Promise(y => r.readEntries(y, () => y([]))); if (!part.length) break; for (const x of part) await walk(x); } } };
  for (const e of E) await walk(e); return got.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
