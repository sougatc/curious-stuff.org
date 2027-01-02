// Shows what is happening to a paper while it is read and checked. Every line comes from a real step; nothing is timed or made up.
import { h, fill, num, plural } from './dom.js';
import { checksWord, limited } from './langtext.js';
export const size = b => b < 1e6 ? `${num(Math.max(1, Math.round(b / 1e3)))} KB` : `${(b / 1e6).toFixed(1)} MB`;
export const secs = ms => ms < 950 ? 'under a second' : ms < 90e3 ? plural(Math.round(ms / 1e3), 'second') : plural(Math.round(ms / 6e4), 'minute');
export const words = r => (r._x?.doc.mainText.match(/\S+/g) || []).length;
// a warning shown beside a paper whose text came out badly: from the scan reader, or from the score of the text itself
export const textWarning = (grade, parser) => grade && /^(?:fair|poor|unreadable)$/.test(grade.level) ? { label: grade.label, text: grade.text } : !grade && parser && !parser.tier_a_allowed ? { label: `Only partly read (${parser.confidence_pct}%).`, text: `${(parser.notes || []).join(' ')} Clear mismatches are held back as Tier B, so compare each finding with the page.`.trim() } : null;
export const warnBox = w => w && h('p', { class: 'pl-warn' }, h('b', null, w.label), ' ', w.text);

const STEPS = [['open', 'Open the file'], ['read', 'Read the pages'], ['check', 'Run the twelve checks'], ['done', 'Open the report']];
// el: an empty element. stop: called when the reader presses Stop.
export function livePanel(el) {
  let at = null, t0 = 0, heard = 0, timer = 0, L = {}, stop = null, scan = false, wasScan = false;
  const say = h('p', { class: 'sr-only', role: 'status' }), clock = h('span', { class: 'mono pl-clock' }), quiet = h('p', { class: 'pa-muted pa-small', hidden: true }), warn = h('div'), bar = h('progress', { class: 'pa-prog pl-bar', max: 100, value: 0, 'aria-label': 'Progress of this paper' });
  const mark = (k, s) => { const x = L[k]; if (!x || x.s === s) return; x.s = s; x.li.className = 'pl-' + s; x.i.textContent = s === 'ok' ? '✓' : s === 'now' ? '●' : s === 'bad' ? '✕' : '○'; if (s === 'now') x.li.setAttribute('aria-current', 'step'); else x.li.removeAttribute('aria-current'); };
  const note = (k, t) => { if (L[k]) L[k].d.textContent = t || ''; };
  const tick = () => { const now = performance.now(); clock.textContent = Math.floor((now - t0) / 1e3) + ' s'; quiet.hidden = now - heard < 6e3; if (!quiet.hidden) quiet.textContent = `Still working on ${scan ? 'this scan' : at === 'read' ? 'this page' : at === 'check' ? 'the checks' : 'opening the file'}. Nothing new for ${Math.floor((now - heard) / 1e3)} seconds. You can keep this page open or press Stop.`; };
  const go = (k, t) => { heard = performance.now(); quiet.hidden = true; if (at !== k) { const n = STEPS.findIndex(x => x[0] === k); STEPS.forEach(([x], i) => mark(x, i < n ? 'ok' : i > n ? 'wait' : 'now')); at = k; say.textContent = STEPS.find(x => x[0] === k)[1] + '.'; } if (t != null) note(k, t); };
  return {
    start(file, onStop) {
      clearInterval(timer); t0 = heard = performance.now(); at = null; L = {}; stop = onStop; scan = wasScan = false; el.hidden = false; fill(warn); bar.hidden = false; bar.value = 2; say.textContent = '';
      const ol = h('ol', null, STEPS.map(([k, l]) => { const i = h('i', { 'aria-hidden': 'true' }, '○'), d = h('span', { class: 'mono' }), li = h('li', { class: 'pl-wait' }, i, h('b', null, l), d); L[k] = { li, i, d }; return li; }));
      fill(el, h('div', { class: 'pl-head' }, h('b', { class: 'pl-name' }, file.name), clock), ol, bar, warn, quiet, h('button', { type: 'button', class: 'btn-secondary', on: { click: () => stop?.() } }, 'Stop'), say);
      go('open', file.size ? size(file.size) : ''); tick(); timer = setInterval(tick, 1000);
    },
    page(a, b) { go('read', `Page ${num(a)} of ${num(b)}`); bar.value = 5 + 75 * a / b; },
    scan(a, b, i) { scan = true; go('read', i?.text || `Scan, page ${a} of ${b}`); if (b) { const v = 5 + 75 * a / b; bar.value = wasScan ? Math.max(bar.value, v) : v; } wasScan = true; fill(warn, warnBox(textWarning(i?.grade))); },
    check() { scan = false; go('check', ''); bar.value = 88; },
    // stops the clock and returns what was done, for the line above the report
    end(a) { clearInterval(timer); const ms = performance.now() - t0, r = a.res; el.hidden = true; return { ms, pages: r.paper.pages, words: words(r), refs: r.paper.reference_count, found: r.findings.length }; },
    // code: why it failed. A file without text fails at the reading step, although that only shows once the pages are read
    fail(code) { clearInterval(timer); quiet.hidden = true; bar.hidden = true; const k = code === 'no_text' && at === 'check' ? 'read' : at; if (k !== at) { mark(at, 'wait'); note(k, 'No text found'); } if (k) mark(k, 'bad'); el.querySelector('button')?.remove(); },
    hide() { clearInterval(timer); el.hidden = true; }
  };
}
// above the report: what just happened to the file, and how well it was read if that matters
export function sessionLine(a) {
  const s = a.session, w = a.grade && !a.res.parser.scan && textWarning(a.grade), fix = a.correct && a.res.parser.scan; /* a recognised scan already has its own note on this screen */ if (!s && !w && !fix) return null;
  return h('div', null, s && h('p', { class: 'pl-line' }, h('b', null, '✓ What just happened: '), `we opened ${a.name}, read ${s.pages ? plural(s.pages, 'page') + ' and ' : ''}${plural(s.words, 'word')}, and ${checksWord(a.res)}${s.refs && !limited(a.res) ? `, with ${plural(s.refs, 'reference')} compared,` : ''} in ${secs(s.ms)}. The file did not leave this device.`),
    fix && h('div', { class: 'pl-read' }, h('p', null, h('button', { type: 'button', class: 'btn-secondary', on: { click: () => a.correct() } }, 'See and correct what was read'), h('span', { class: 'pa-muted pa-small' }, a.res.parser.scan.corrected_by_reader ? 'This report uses the words as you corrected them, so it has its own ID.' : 'Shows each page beside the words read from it. A corrected paper is checked again and gets a new ID.'))),
    w && h('div', { class: 'pl-read' }, warnBox(w), a.reread && h('p', null, h('button', { type: 'button', class: 'btn-secondary', on: { click: () => a.reread() } }, 'Read it again from the page pictures'), h('span', { class: 'pa-muted pa-small' }, 'This takes a few seconds for each page and makes a new report.'))));
}
