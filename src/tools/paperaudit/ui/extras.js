// Extra lines for the report: the two values side by side, both page numbers, what a finding does not show, and how to cite the report.
// All of it is read from the finished result. Nothing here adds, drops or changes a finding, and none of it is in the result ID.
// No page needed, so the downloads and the tests can use it too.
import { TOOL } from './filename.js';

// ---------- the paper says / what we get ----------
const up = t => t ? t[0].toUpperCase() + t.slice(1) : t;
// Each entry reads the values out of the finding's own sentence. If the sentence has another form, there is no row: a missing row is better than a wrong one.
// The same pair of values on the same page is shown once.
const READ = {
  'MATH-01': [
    [/^(.+ \+ .+) = ([\d.,]+%), not 100%\./, m => ['Shares of one split', m[1], `${m[2]}, not 100%`]],
    [/ = ([\d.,]+), but (?:the sample is|the sentence is about) ([\d.,]+)\./, m => ['People in each group', `${m[2]} in all`, `The groups add up to ${m[1]}`]]],
  'MATH-02': [[/^The paper prints ([\d.,]+%)\. ([\d.,]+) divided by ([\d.,]+) is ([\d.,]+%)\./, m => [`${m[2]} out of ${m[3]}`, m[1], m[4]]]],
  'MATH-03': [
    [/^Column (\S+) of the table: .* add up to ([\d.,-]+), and the table prints ([\d.,-]+)\.$/, m => [`Table total, column ${m[1]}`, m[3], m[2]]],
    [/^In the row "(.+?)", .* = ([\d.,-]+), and the table prints ([\d.,-]+)\. /, m => [`Table row "${m[1]}"`, m[3], m[2]]]],
  'MATH-05': [[/^The abstract gives the sample as ([\d.,]+)\. The (methods|body of the paper) gives? ([\d.,]+),/, m => ['Sample size', `${m[1]} in the abstract`, `${m[3]} in the ${m[2]}`]]],
  'FIG-01': [
    [/^The (.+?) gives (.+?) as "(.+?)"\. The (.+?) gives? "(.+?)", and/, m => [up(m[2].replace(/^this (?=share|sum)/, 'the same ')), `"${m[3]}" in the ${m[1]}`, `"${m[5]}" in the ${m[4]}`]],
    [/^The text gives (.+?) and points to (Table \S+), but .*?not found in the table\.(?: The table has (.+?), with)?/, m => [`Figure from ${m[2]}`, m[1], m[3] ? `The table has ${m[3]}` : 'Not found in the table']]],
  'STAT-FOR-01': [[/^A mean of (\S+) is not possible for (\S+) whole-number answers\. The nearest possible values are (\S+) and (\S+)\.$/, m => [`Average of ${m[2]} answers`, m[1], `${m[3]} or ${m[4]} would be possible`]]],
  'STAT-FOR-02': [[/^(.+?): the test value gives p = (.+?), and the paper prints p (.+?)\.(?= |$)/, m => [m[1].replace(/,?\s*p\s*[<>=≤≥].*$/i, ''), `p ${m[3]}`, /^less than/.test(m[2]) ? `p < ${m[2].slice(10)}` : `p = ${m[2]}`]]],
  'DATE-01': [[/^(?:The reference to .+? has the date )?"(.+?)"(?: is not a real date|, which is not a real date)/, m => ['A date', m[1], 'No such day']]],
  'DATE-02': [[/^(.+?) was a (\w+), and the paper says (\w+)\./, m => [m[1], m[3], m[2]]]],
  'DATE-04': [[/^The paper says (.+?), but the dates beside it, (.+?) to (.+?), cover (.+?)\.$/, m => [`From ${m[2]} to ${m[3]}`, m[1], up(m[4])]]],
  'DATE-06': [[/^The abstract dates this work to (.+?), and the methods date it to (.+?)\.$/, m => ['When the work was done', `${m[1]} in the abstract`, `${m[2]} in the methods`]]],
  'DATE-07': [[/^The paper dates this law to (\d{4})\. The law on record is (.+), and (?:\d{4} is not|no change)/, m => ['Year of a law', m[1], `On record: ${m[2]}`]]],
  'DATE-08': [[/^The paper dates this survey to (\S+)\. The (.+), ran in (.+?)\.$/, m => ['Year of a survey', m[1], `On record: ${m[3]}`]]],
  'REF-02': [[/^The text cites (.+?) (\d{4}[a-z]?)\. The reference list has this (?:author|name) only with (.+?)\.$/, m => [`Year of ${m[1]}`, `${m[2]} in the text`, `${m[3]} in the list`]]],
};
export function sideBySide(res) {
  const out = [];
  for (const f of res.findings) for (const [re, make] of READ[f.rule_id] || []) { const m = f.observed_gap.match(re); if (!m) continue; const [what, says, get] = make(m); if (out.some(o => o.says === says && o.get === get && o.page === (f.pages[0] ?? null) && f.rule_id === o.id.split('.')[0])) break; out.push({ id: f.id, tier: f.tier, page: f.pages[0] ?? null, label: f.page_labels[0] ?? null, what, says, get }); break; }
  return out;
}
export const SIDE_TITLE = 'What the paper says, and what we get';
export const SIDE_NOTE = 'Only findings with two values to compare are shown here. Our value is worked out from the paper\'s own numbers, or found elsewhere in the paper or in an official record.';

// ---------- both page numbers ----------
// "p. 42 (page 2 of the file)"; the second part only when the two differ
export const bothPages = (page, label) => page == null ? '' : `p. ${label ?? page}` + (label != null && String(label) !== String(page) ? ` (page ${page} of the file)` : '');
export const pagesOf = f => { const L = f.page_labels, P = f.pages; if (!L.length) return ''; const s = L.length > 1 ? 'pages' : 'page', same = L.every((l, i) => String(l) === String(P[i])); return `${s} ${L.join(', ')}` + (same ? '' : ` (${s} ${P.join(', ')} of the file)`); };

// ---------- what a finding does not show ----------
const SUM = 'It does not show which number is the right one, or that the conclusion changes.', DATE = 'It does not show which of the two is right, or that the argument depends on it.', REFS = 'It does not show that the source is missing or that the claim is untrue.', GAP = 'It does not show that anything was hidden. Many journals never asked for it.', NOTE = 'It does not show that the source is wrong. Note numbers often move during editing.';
const NOT = {
  'CHART-01': 'It does not show that the data in the chart is wrong.', 'CHART-02': 'It does not show that the data in the chart is wrong. The unit may be given in the text.', 'CHART-03': 'It does not show that the authors meant to mislead. Some fields accept a cut scale.', 'CHART-04': 'It does not show which part is wrong. People may have been able to choose more than one answer.', 'CHART-05': 'It does not show which is right, the bar or the number.',
  'CHART-06': 'It does not show that the data is wrong, only that the shape of the chart can mislead.', 'CHART-07': 'It does not show that the chart has no key. We may have missed one in an unusual place.', 'CHART-08': 'It does not show that the figure is out of place. The text may describe it without its number.', 'CHART-09': 'It does not show which is right. The text and the chart may describe different groups or years.',
  'MATH-01': SUM, 'MATH-02': SUM, 'MATH-03': SUM, 'MATH-05': 'It does not show that people were left out without a reason.', 'FIG-01': SUM,
  'MATH-04': 'It does not show that the figure is untrue. It may be worked out from others in the paper.', 'FIG-02': 'It does not show that the table or figure never existed. It may be in a separate file.',
  'DATA-01': 'It does not show that the data was not collected. It may be reported elsewhere.', 'DATA-SCOPE-01': 'It does not show that the claim is untrue, only that this survey cannot support it.',
  'LEGAL-01': 'It does not show that the wider argument about the law fails.', 'LEGAL-02': 'It does not show that the law was misread. The paper may be describing an earlier time.', 'LEGAL-03': 'It does not show that the legal claims are untrue.',
  'DATE-01': 'It does not show what the right date is, or that the event did not happen.', 'DATE-02': DATE, 'DATE-03': DATE, 'DATE-04': DATE, 'DATE-05': 'It does not show that the data or the source is not genuine. One of the dates may be a slip.', 'DATE-06': DATE, 'DATE-07': DATE, 'DATE-08': DATE, 'DATE-09': DATE, 'DATE-10': 'It does not show that the work was misread. The paper may mean another edition.',
  'STAT-FOR-01': 'It does not show that the data is not genuine. The number of answers or the scale may be different from what we read.', 'STAT-FOR-02': 'It does not show which part was mistyped: the test value, the degrees of freedom or the p-value.', 'STAT-FOR-03': 'It does not show what the right value is, or that the analysis itself was done badly.', 'STAT-FOR-04': 'It does not show that any one result is a chance finding.',
  'FUND-01': GAP, 'FUND-02': 'It does not show that a funder was hidden. Publishers\' records are often incomplete.', 'FUND-04': 'It does not show that a funder shaped the results.', 'FUND-06': GAP, 'COI-01': GAP, 'COI-02': 'It does not show that the work is biased.',
  'REP-01': 'It does not show that the study was done badly, only what another scholar could not find in this file.', 'REP-02': 'It does not show that the authors would refuse to share the data.', 'ETH-01': 'It does not show that the study had no approval.', 'VENUE-01': 'It does not say anything about the quality of the paper.',
  'ASSUMP-01': 'It does not show that the reading is mistaken. It may be well argued.', 'ASSUMP-02': 'It does not show that the wider claim is untrue.', 'EXTRAP-01': 'It does not show that the wider claim is untrue, only that this sample cannot carry it alone.', 'EXTRAP-02': 'It does not show that the statement about the group is untrue.', 'UNIVERSE-01': 'It does not show that the sample is too small.', 'CAUSAL-01': 'It does not show that there is no cause, only that this design cannot settle it.',
  'CONST-01': 'It does not show that the author confuses the two ideas.', 'FRAME-01': 'It does not show that the author is biased or that the term is misused.', 'FRAME-02': 'It does not show that the topic is missing. Other words may have been used for it.',
  'REF-01': 'It does not show that the work was not read.', 'REF-02': 'It does not show which year is right, or that the source does not support the claim.', 'REF-03': REFS, 'REF-04': 'It does not show that the list was made longer on purpose.', 'REF-05': 'It does not show that the source does not exist. The DOI may be mistyped.', 'REF-06': 'It does not show that this paper\'s own results fail.', 'REF-07': 'It does not show that the source does not exist. It was probably hidden for peer review.',
  'NOTE-01': REFS, 'NOTE-02': NOTE, 'NOTE-03': NOTE, 'NOTE-04': 'It does not show that a source was left out on purpose.', 'NOTE-05': 'It does not show which form is right. Two editions may both have been used.',
  'DOI-01': REFS, 'URL-01': 'It does not show that the source is missing or unreliable.', 'CITE-01': 'It does not show that the argument is weak.', 'CITE-02': 'It does not show that the quotation is inexact.', 'CITE-03': 'It does not show that the work was misread.', 'CITE-04': 'It does not show that the citations are out of place.', 'CITE-05': 'It does not show any arrangement between the authors.',
  'PROV-01': 'It does not show that the claim is untrue.', 'PROV-02': 'It does not show that the paper takes a side.', 'PROV-03': 'It does not show that the event did not happen.', 'PROV-04': 'It does not show that the claim lacks other support.', 'BAL-01': 'It does not show that the author ignored other views. The wording may simply differ.',
};
export const ownLine = id => Object.hasOwn(NOT, id);
export const notShown = f => NOT[f.rule_id] || 'It does not show why this happened, or that the paper\'s conclusion is mistaken.';

// ---------- cite this report ----------
const day = (d, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', ...o }).format(new Date(d));
const tex = t => String(t ?? '').replace(/[{}\\]/g, '').replace(/([#$%&_])/g, '\\$1');
export function citation(app) {
  const r = app.res, p = r.paper, title = p.title || 'Untitled paper', who = p.authors.length ? ` by ${p.authors.length > 3 ? p.authors[0] + ' and others' : p.authors.join(', ')}` : '', year = day(app.when, { year: 'numeric' }), on = day(app.when, { day: 'numeric', month: 'short', year: 'numeric' }), rev = `${r.result_id}, revision ${r.revision}`, link = app.link();
  return {
    text: `${TOOL} (${year}). Report on "${title}"${who}${p.year ? ` (${p.year})` : ''}.${app.sample ? ' Invented sample paper.' : ''} Result ID ${rev}. Made on ${on}. Automatic check with fixed rules, not a peer review. ${link}`,
    bibtex: `@misc{${r.result_id.toLowerCase()}-r${r.revision},\n  author       = {{${TOOL}}},\n  title        = {Report on "${tex(title)}"${tex(who)}},\n  year         = {${year}},\n  howpublished = {Automatic check with fixed rules, not a peer review},\n  note         = {Result ID ${rev}. Made on ${on}},\n  url          = {${link}}\n}`,
  };
}
