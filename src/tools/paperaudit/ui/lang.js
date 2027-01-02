// What a reader sees when a paper is not in English: which checks ran, which did not, and never a clean-looking page for a check that did not run.
import { h, plural } from './dom.js';
import { findings, panel } from './parts.js';
import { RULES } from '../engine/audit.js';
import { L, where, ran, limited, languageNote, languageLine } from './langtext.js';
const LIVE = ['REF-06', 'CITE-05', 'FUND-02', 'REF-05'];
const box = r => { const n = languageNote(r); return h('div', { class: 'pa-warn', role: 'note' }, h('b', null, n.label), h('p', null, n.text)); };
const list = (title, tip, ids, mark) => panel(title, { title, ...tip }, ids.length ? h('div', { class: 'pa-facts' }, ids.map(id => h('p', null, h('span', { tip: { title: `${id}: ${RULES[id].title}`, meaning: RULES[id].meaning, calc: RULES[id].calculation, sure: RULES[id].accuracy_and_limits } }, RULES[id].title), h('b', null, typeof mark === 'function' ? mark(id) : mark)))) : h('p', { class: 'pa-none' }, 'None in this section.'));
const T = { data: 'Data and maths', rep: 'Replicability', fund: 'Funding', refs: 'References and DOIs', source: 'Source neutrality', words: 'Keywords and assumptions', reach: 'Extrapolation' };
const EMPTY = 'The few checks that ran found nothing to raise. Most checks did not run, so this is not a clean result.';

// the screens for a paper whose language has no wordings of its own. Returns null when the usual screen applies.
function page(app, tab, lookup) {
  const r = app.res, l = L(r), p = r.paper, tabIds = id => tab === 'overview' || RULES[id].tab === tab, yes = ran(l).filter(tabIds), no = l.not_run.filter(tabIds), fs = r.findings.filter(f => tabIds(f.rule_id));
  const state = id => { const k = r.findings.filter(f => f.rule_id === id).length; return k ? `${k} raised` : LIVE.includes(id) && !r.network ? 'After a DOI lookup' : id === 'MATH-02' ? r.stats.countPercentChecked ? `${r.stats.countPercentChecked} checked \u2713` : 'No such figures read' : id === 'STAT-FOR-02' ? r.stats.pTests.length ? `${r.stats.pTests.length} checked \u2713` : 'No such figures read' : 'Nothing raised'; };
  const ranP = list('Checks that ran', { meaning: 'These read numbers, DOIs and links, so they work in any language.', sure: 'A figure printed in an unusual form can still be missed.' }, yes, state), noP = list('Checks that did not run', { meaning: `These look for English words, so they cannot judge a paper in ${where(l)}.`, verify: 'Point at a name to see what the check looks for, and look for it yourself.' }, no, 'Not checked');
  const head = (t, sub) => h('div', { class: 'pa-phead' }, h('div', null, h('h1', { class: 'serif', tabindex: -1 }, t), h('p', { class: 'pa-sub' }, sub)));
  if (tab === 'overview') return h('div', null, head(p.title || 'Untitled paper', `${p.pages ? plural(p.pages, 'page') + ' \u00b7 ' : ''}${languageLine(r)}. The title, authors and year may be misread.`), box(r),
    findings(app, fs, { empty: EMPTY }), h('section', { id: 'pa-journal' }), ranP, noP);
  return h('div', null, head(T[tab], yes.length ? `${plural(yes.length, 'check')} in this section ${yes.length === 1 ? 'works' : 'work'} in ${where(l)}. ${no.length} did not run.` : `Nothing in this section was checked, because these checks look for English words.`), box(r),
    tab === 'refs' && lookup ? h('div', { class: 'pa-two' }, lookup(app), ranP) : yes.length ? ranP : null, yes.length ? findings(app, fs, { title: 'Findings in this section', empty: EMPTY }) : null, noP,
    tab === 'refs' && r.references.length ? h('section', { class: 'pa-block' }, h('div', { class: 'pa-sh' }, h('h2', { class: 'serif' }, 'Entries we could read')), h('p', { class: 'pa-muted' }, 'They were not matched with the text.'), h('ol', { class: 'pa-ol' }, r.references.slice(0, 400).map(x => h('li', null, x.text.replace(/^\[?\d{1,3}[\].)]+\s*/, ''))))) : null);
}
// wraps the usual screens: PAGES = forLanguage({ overview, data, ... }, lookupPanel)
export const forLanguage = (pages, lookup) => Object.fromEntries(Object.entries(pages).map(([k, f]) => [k, app => {
  if (k === 'report') return f(app); if (limited(app.res)) return page(app, k, lookup);
  const el = f(app), n = k === 'overview' && languageNote(app.res); if (n) el.querySelector('.pa-plain')?.after(box(app.res)); return el;
}]));
