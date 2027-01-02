// "Needs a person to check": the places in this paper that fixed rules cannot confirm, and the checks that could not run.
// Nothing here is a finding. It is not part of the result ID. No page needed, so the downloads and tests can use it too.
//
// A group is { id, title, why, how, total, items: [{ page, label, quote, what }] }. An engine file can add its own by
// putting groups of this shape in stats.manual (and lines in stats.manual_not_run); a group with the same id replaces ours.
import { languageNote } from './langtext.js';
const MON = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
const FULL = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MON},? (?:1[0-9]|20)\\d{2}\\b|\\b${MON} \\d{1,2}(?:st|nd|rd|th)?,? (?:1[0-9]|20)\\d{2}\\b`);
const MONTH = new RegExp(`\\b${MON},? (?:1[0-9]|20)\\d{2}\\b`);
const YEAR = /\b(?:in|since|by|until|from|during|of|after|before|around) (?:the )?(?:early |late |mid-)?(?:1[0-9]|20)\d{2}s?\b/i;
const FIGURE = /\b\d+(?:\.\d+)?\s?(?:%|per ?cent\b|(?:million|billion|trillion|crore|lakh)\b)|(?:\b(?:Rs\.?|INR|USD|GBP|EUR)|[$\u20b9\u00a3\u20ac])\s?\d|\b\d{1,3}(?:,\d{2,3})+\b/i;
const MOST = /\bthe (?:\p{L}+ )?(?:first|largest|biggest|oldest|highest|lowest|smallest|longest) (?:\p{L}+ ){1,3}(?:in|of|to|ever)\b/iu;
// sentences about the authors' own study are checked elsewhere, or are theirs to know
const OWN = /\b(?:we|our|I|my|this (?:study|paper|article|survey|research|essay|section|chapter)|the (?:study|survey|sample|author|authors|researcher|questionnaire|fieldwork)|respondents?|participants?|interviewees?|informants?|interview(?:s|ed)?|surveyed|sampled|fieldwork|n\s*=|tables?|figures?|appendix|hypothes[ie]s|coefficients?|regressions?)\b/i;
const SOURCED = /\((?:[^()]*\b(?:1[5-9]|20)\d{2}[a-z]?[^()]*|[^()]*\b(?:n\.d\.|ibid)[^()]*)\)|\[\^?\d|\baccording to\b|\b(?:census|survey|report|gazette|data|figures) (?:of|from|by|for)\b|https?:/i;
const CAPTION = /^(Figura|Gráfic[oa]|Mapa|Diagrama|Imagen|Fotografía|Ilustración|Figure|Fig\.?|Chart|Graph|Map|Diagram|Image|Plate|Photo(?:graph)?|Illustration)\s*(\d{1,2}(?:\.\d{1,2})?[a-z]?|[A-Z]\.?\d{1,2}|[IVX]{1,5})\b\s*[.:\u2013\u2014|-]?\s*(.*)$/i;
const ELSEWHERE = /\b(?:online (?:appendix|appendices|supplement\w*|annex)|supplementa(?:ry|l) (?:materials?|files?|information|data|appendix|tables?|figures?)|web appendix)\b/i;
const clip = (t, s, e, max = 30) => { const w = t.slice(s, e).trim().split(/\s+/); return w.length > max ? w.slice(0, max).join(' ') + '\u2026' : w.join(' '); };
const clean = t => t.replace(/\[\^[^\]]*\]/g, '').replace(/\s+([.,;:])/g, '$1');
const SHOW = 5, KEEP = 40;

export function needsPerson(r) {
  const x = r._x, doc = x?.doc; if (!doc) return { groups: [], not_run: [] };
  const st = r.stats, G = [], english = !r.paper.language || r.paper.language.code === 'en', cites = (x.cit?.cites || []);
  const at = (p, s, e, extra) => { const page = doc.pageOf(p, s); return { page, label: doc.label(page), quote: clean(clip(p.text, s, e)), ...extra }; };
  // the most specific places are kept first, then shown in page order
  const group = (id, title, why, how, list) => { if (!list.length) return; const best = list.map((v, i) => [v, i]).sort((a, b) => (b[0].w || 0) - (a[0].w || 0) || a[1] - b[1]).slice(0, KEEP), top = best.slice(0, SHOW).sort((a, b) => a[1] - b[1]), rest = best.slice(SHOW).sort((a, b) => a[1] - b[1]); G.push({ id, title, why, how, total: list.length, items: [...top, ...rest].map(([{ w, ...v }]) => v) }); };

  if (english) {
    const dates = [], facts = [], quotes = []; let dated = 0;
    for (const p of doc.prose) for (const [s, e] of p.sents) {
      const t = p.text.slice(s, e); if (t.length < 30) continue;
      const cited = cites.some(c => c.p === p && c.idx >= s - 2 && c.idx <= e), source = cited || SOURCED.test(t) || /^\s*\[\^/.test(p.text.slice(e));
      for (const m of t.matchAll(/["\u201c]([^"\u201c\u201d]{45,}?)["\u201d]/g)) if (source && !/^\s|\s$/.test(m[1])) quotes.push(at(p, s + m.index, s + m.index + m[0].length, { w: m[1].length }));
      const d = FULL.test(t) ? 3 : MONTH.test(t) ? 2 : YEAR.test(t) ? 1 : 0, own = OWN.test(t) || ['methods', 'abstract'].includes(p.cat); if (d) dated++;
      if (source || own) continue;
      if (d) dates.push(at(p, s, e, { w: d + (/(?!^)\b\p{Lu}\p{Ll}{2,}/u.test(t.replace(new RegExp(MON, 'g'), '').slice(1)) ? 0.5 : 0) }));
      else if (p.cat !== 'results' && (FIGURE.test(t) || MOST.test(t))) facts.push(at(p, s, e, { w: FIGURE.test(t) ? 2 : 1 }));
    }
    group('dates', 'Dates to look up', `The tool checks the calendar and a list of well-known events and laws. It does not know whether these dates are right. ${dated} ${dated === 1 ? 'sentence in this paper gives' : 'sentences in this paper give'} a date. No source was found in the same sentence for ${dates.length === dated ? (dated === 1 ? 'it' : 'any of them') : dates.length}.`, 'Look each one up in an encyclopaedia, an official record or a book you trust.', dates);
    group('facts', 'Facts and figures to look up', 'The tool does not know whether these are right. No source was found in the same sentence, though one may be given nearby.', 'Read the sentences around each one for a source. If there is none, look up the figure.', facts);
    group('quotes', 'Quotations from other works', 'The tool does not compare a quotation with the original.', 'Open the source at the page given and compare the words.', quotes);
  }
  // wide statements in a paper with no sample: the rule that compares a claim with its sample cannot run, so the reader gets the places
  const wide = st.reach && !st.sample && !st.design?.people && !r.findings.some(f => f.id === 'EXTRAP-01') ? st.reach.leaps || [] : [];
  if (wide.length) G.push({ id: 'sweeping', title: 'Wide statements to weigh', why: 'These use words such as "everywhere" or "every". The tool compares such claims with the sample of a study. It found no sample here, so it cannot say whether they go too far.', how: 'Ask whether the evidence in the paper covers everyone or everything the sentence names.', total: wide.length, items: wide.map(l => ({ page: l.page ?? null, label: doc.label(l.page ?? null), quote: clean(l.quote) })) });
  const pics = [], seen = new Set();
  for (const l of doc.lines) { const m = CAPTION.exec(l.t); if (!m || /^(?:shows?|presents?|gives?|plots?|illustrates?|reports?|and|in|of|is|was|above|below|also|displays?|depicts?|summari[sz]es?|compares?|,|\))\b/i.test(m[3]) || (doc.refSection && l.i > doc.refSection.start && !doc.paras.some(p => p.after && p.map.some(q => q[1] === l.i)))) continue; const k = (m[1][0] + m[2]).toLowerCase(); if (seen.has(k)) continue; seen.add(k); pics.push({ page: doc.pageCount ? l.page : null, label: doc.pageCount ? doc.label(l.page) : null, quote: clip(l.t, 0, l.t.length, 22) }); }
  group('charts', 'Charts, maps and pictures', 'The tool finds the caption but does not read the picture itself.', 'Check that the axes have names and units, that the scale is fair, and that the picture says what the text says it does.', pics);

  const src = r.references.filter(q => q.cites >= 2).sort((a, b) => b.cites - a.cites || a.n - b.n).slice(0, SHOW);
  if (src.length) G.push({ id: 'sources', title: 'What the main sources say', why: 'The tool matches names, years and numbers. It does not open the sources, so it cannot tell whether they support the point.', how: 'Start with these, the works cited most often in this paper.', total: src.length, items: src.map(q => ({ page: q.pages[0] ?? null, label: doc.label(q.pages[0] ?? null), quote: q.label + (q.title ? ': ' + clip(q.title, 0, q.title.length, 16) : ''), what: `cited ${q.cites} times` })) });

  const say = [], f = st.funding, push = (o, what) => { if (o?.quote && !say.some(y => y.quote === o.quote)) say.push({ page: o.page ?? null, label: doc.label(o.page ?? null), quote: clean(o.quote), what }); };
  if (f && f.state !== 'none_found') push(f.evidence, 'funding'); push(f?.coi, 'interests'); push((st.rep || []).find(q => /ethic/i.test(q.id + q.name) && q.evidence)?.evidence, 'ethics');
  group('declared', 'What the authors say about themselves', 'The tool finds these statements. It cannot confirm them.', 'If it matters for your use, ask the journal, the funder or the ethics body.', say);

  const away = []; for (const p of doc.paras) { const m = ELSEWHERE.exec(p.text); if (m) { const [s, e] = p.sents.find(([a, b]) => m.index >= a && m.index < b) || [m.index, m.index + 120]; away.push(at(p, s, e)); } }
  group('elsewhere', 'Material kept outside this file', 'The paper points to a file that the tool has not seen.', 'Open it from the journal page. Add it here as a PDF if you want its sums checked.', away);
  if (doc.pageCount > 1) { const thin = doc.pages.filter(p => p.n > doc.firstPage && p.n < doc.pageCount && p.lines.reduce((a, l) => a + l.t.length, 0) < 120).map(p => ({ page: p.n, label: doc.label(p.n), quote: '', what: 'almost no text was read' })); group('pages', 'Pages with almost no text', 'These pages may be pictures, or blank. Anything on them was not checked.', 'Open the page and read it yourself.', thin); }

  const own = st.manual || [], groups = G.filter(g => !own.some(o => o.id === g.id)).concat(own.filter(g => g?.items?.length));
  return { groups, not_run: notRun(r, doc, english) };
}

// checks that could not run on this paper, or only in part, and why
function notRun(r, doc, english) {
  const st = r.stats, L = [], dois = r.references.filter(q => q.doi).length, add = (what, why) => L.push({ what, why });
  const lang = languageNote(r); if (lang) add(r.paper.language.level === 'trial' ? `Checks that do not work in ${r.paper.language.name} yet` : 'Checks that need English words', `${lang.label} The checks that did not run are named at the top of the report.`);
  if (lang) add('Dates, facts and quotations to look up', 'These places are listed for English papers only, so look for them yourself.');
  if (r.parser.scan) add('Clear mismatches', 'The paper was read from a scan, where a digit can be misread, so nothing in it is called a clear mismatch.'); else if (!r.parser.tier_a_allowed) add('Clear mismatches', 'The file was read poorly, so nothing in it is called a clear mismatch.');
  if (st.refs?.route === 'manual') add('Matching citations with references', r.parser.footnote_route ? 'The references are in notes, and the tool could not read them well enough to match them.' : r.references.length ? 'The list and the text could not be matched well enough.' : 'No reference list was found.');
  if (r.revision === 1) add('Retractions, and whether each DOI opens the right work', dois ? `This needs a lookup online, which runs only if you press the button in References and DOIs. ${dois} of ${r.references.length} references have a DOI.` : 'No reference has a DOI to look up.');
  if (english && st.design?.people && !st.sample) add('Group counts against the sample size', 'No sample size was found in the paper.');
  if (english && st.design?.people && !st.promised?.length && !doc.findingsExplicit) add('Whether promised data is reported', 'No section called results or findings was found.');
  if (english && st.reach && !st.sample && !st.design?.people) add('Whether claims go beyond the evidence', 'This check compares wide claims with the people or cases studied, and the tool found no sample in this paper.');
  if (english && st.design && !st.design.causal && !st.hasData) add('Whether cause is claimed without the design for it', 'This check is for studies that collect data. Claims about causes in an essay or a history need a reader.');
  if (r.packs.coverage === 'global_only') add('National laws and official surveys', 'The paper matched none of our countries: India, the United States, the United Kingdom and the European Union.');
  return L.concat(st.manual_not_run || []);
}
export const SHOWN = SHOW;
export const countOf = m => m.groups.reduce((a, g) => a + g.total, 0);
