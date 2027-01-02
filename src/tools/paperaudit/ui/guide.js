// The short guide at the top of every screen: what it shows, how to read it, what to do next. Readers can close it, and the choice is kept in this browser.
import { h } from './dom.js';
import { TABS } from './sections.js';
const G = {
  overview: ['Everything the rules found in this paper, most serious first.', 'Tier A means two things in the paper do not match, and anyone can repeat the check. Tier B is something missing or unclear. Tier C is a question to think about.', 'Press any row to see the exact words, the page and how to check it. Then mark it confirmed or a false alarm.'],
  data: ['The paper\'s own numbers, added up and worked out again.', 'A full bar means the parts cover everyone. A gap in the bar means some people are not accounted for.', 'Start with a row marked missing or raised, and open its page.'],
  rep: ['What another scholar would need to run this study again.', 'Each box says whether we found that item in the paper. The list depends on the type of study.', 'For anything not found, look in the appendix or ask the author. It may exist outside this PDF.'],
  fund: ['Who paid for the work, and whether interests are declared.', 'Having a funder is normal and is never a fault. A missing statement only means the reader cannot tell.', 'If nothing is stated, check the journal page for the article.'],
  refs: ['Every citation in the text, matched with the reference list, both ways.', 'A citation with no entry cannot be traced. An entry that is never cited may be left over from a draft.', 'Use "Check DOIs against public records" to ask whether these works exist. Only the DOIs are sent.'],
  source: ['What kind of source stands behind each claim: journal, book, official data, news, opinion or campaign.', 'A viewpoint is never a problem, left or right. We raise a fact that rests only on an opinion or campaign source.', 'Open the sentence and ask whether a stronger source is given nearby.'],
  words: ['Words that carry a judgement, whether they are defined, and how contrary results are treated.', 'A loaded word is fine when the paper says what it means.', 'Read the first use of each term, then the pairs of sentences shown side by side.'],
  reach: ['How far the claims go beyond the people who were studied.', 'The ruler goes up ten times at each step. A wide gap between the sample and the group is context, not a fault.', 'Read the phrases listed below it, such as "every" or "nationwide", and ask whether the sample supports them.'],
  report: ['Your copy of this report, and the ID that lets anyone repeat it.', 'The same paper and the same rules always give the same ID. Change one word, and the ID changes.', 'Download the PDF report to read or share. Keep the data file if someone may need to check it later.']
};
// on a phone the guide starts closed, so the result itself is on the first screen
const off = () => { const small = matchMedia('(max-width: 620px)').matches; try { const v = localStorage.getItem('paperaudit:guide'); return v ? v === 'off' : small; } catch { return small; } };
const set = v => { try { localStorage.setItem('paperaudit:guide', v); } catch { /* private window */ } };
export function guide(tab, redraw) {
  const g = G[tab]; if (!g) return null;
  if (off()) return h('p', { class: 'pa-gshow' }, h('button', { type: 'button', class: 'pa-link', on: { click: () => { set('on'); redraw(); document.querySelector('.pa-guide .pa-link')?.focus({ preventScroll: true }); } } }, 'Show the guide'));
  return h('section', { class: 'pa-guide', 'aria-label': 'Guide to this screen' }, [['What this shows', g[0]], ['How to read it', g[1]], ['What to do next', g[2]]].map(([a, b], i) => h('div', null, h('b', null, h('span', { class: 'mono', 'aria-hidden': 'true' }, i + 1), a), h('p', null, b))), h('button', { type: 'button', class: 'pa-link', on: { click: () => { set('off'); redraw(); document.querySelector('.pa-gshow .pa-link')?.focus({ preventScroll: true }); } } }, 'Hide the guide'));
}
export function nextStep(app) {
  const i = TABS.findIndex(t => t[0] === app.tab), p = TABS[i - 1], n = TABS[i + 1];
  return h('nav', { class: 'pa-next', 'aria-label': 'Next section' }, p ? h('button', { type: 'button', class: 'btn-secondary', on: { click: () => app.go(p[0]) } }, 'Back: ' + p[1]) : h('span'), n ? h('button', { type: 'button', class: 'btn-primary', on: { click: () => app.go(n[0]) } }, 'Next: ' + n[1]) : h('button', { type: 'button', class: 'btn-primary', on: { click: () => app.exportAs('pdf') } }, 'Download PDF report'));
}
