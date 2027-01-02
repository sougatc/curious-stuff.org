// The parts of extras.js that appear on the page.
import { h, info } from './dom.js';
import { panel, pageBtn, tier } from './parts.js';
import { sideBySide, SIDE_TITLE, SIDE_NOTE, bothPages, citation } from './extras.js';
const FIRST = 5; // the rest wait behind a button, and are always printed
export function sidePanel(app) {
  const L = sideBySide(app.res); if (!L.length) return null;
  const row = (x, i) => h('tr', { class: i < FIRST ? null : 'pa-sbx' }, h('td', { class: 'pa-sbw', 'data-l': 'What' }, h('b', null, x.what), ' ', tier(x.tier)), h('td', { class: 'mono', 'data-l': 'The paper says' }, x.says), h('td', { class: 'mono', 'data-l': 'What we get' }, h('b', null, x.get)),
    h('td', { 'data-l': 'Where' }, x.page == null ? 'In the text' : pageBtn(app, x.page, app.res.findings.find(f => f.id === x.id)?.snippet_verbatim || '', bothPages(x.page, x.label))), h('td', { class: 'pa-sbo' }, h('button', { type: 'button', class: 'pa-link', 'aria-label': `See the finding: ${x.what}`, on: { click: () => app.goFinding(x.id) } }, 'See the finding')));
  const body = h('tbody', null, L.map(row)), more = L.length > FIRST && h('button', { type: 'button', class: 'btn-secondary', on: { click: () => { for (const r of body.children) r.classList.remove('pa-sbx'); more.remove(); body.children[FIRST].querySelector('button').focus(); } } }, `Show the other ${L.length - FIRST}`);
  return h('section', { class: 'pa-block pa-sb', id: 'pa-side' }, h('div', { class: 'pa-sh' }, h('h2', { class: 'serif' }, SIDE_TITLE, ' ', info('side', 'the two values'))), h('p', { class: 'pa-plain' }, SIDE_NOTE),
    h('table', { class: 'pa-sbt' }, h('thead', null, h('tr', null, ['What', 'The paper says', 'What we get', 'Where'].map(x => h('th', { scope: 'col' }, x)), h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Finding')))), body), more || null);
}
export function citePanel(app) {
  const c = citation(app), one = (label, text, msg) => { const say = h('span', { class: 'pa-say', role: 'status' }); return h('div', { class: 'pa-cite' }, h('div', { class: 'meta-label' }, label), h('pre', { class: 'mono', tabindex: 0, 'aria-label': label }, text), h('div', { class: 'pa-acts' }, h('button', { type: 'button', class: 'btn-secondary', on: { click: () => app.copy(text, say, msg) } }, label === 'BibTeX' ? 'Copy BibTeX' : 'Copy the citation'), say)); };
  return panel('Cite this report', 'cite', h('p', { class: 'pa-muted' }, 'The report is not stored online. The result ID lets a reader repeat the check with the same paper.'), one('Citation', c.text, 'Citation copied.'), one('BibTeX', c.bibtex, 'BibTeX copied.'));
}
