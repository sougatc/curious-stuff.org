// The rulebook. Each rule takes the parsed paper and returns findings that quote the paper.
import { RULES } from './catalogue.js';
import { quote, uniq, escRe, fold, deaccent, round, plural, toNumber } from './text.js';
import * as N from './numbers.js';
import { runAgree, appendixGroups } from './agree.js';
import { yearMismatches } from './refs.js';
import { noteRules, noteSource } from './notes.js';
import { classify, claimInfo, ACADEMIC, CLASSES, ORIENT, ROLE_NAMES } from './sources.js';
import { factChecks } from './facts.js';

const re1 = (list, flags = 'i') => new RegExp(list.join('|'), flags);
const sentAt = (p, i) => { const s = p.sents.find(([a, b]) => i >= a && i < b) || p.sents[p.sents.length - 1] || [0, p.text.length]; return s; };
const fmt = n => n.toLocaleString('en-US');

export function runRules(ctx) {
  const { doc, refs, cit, match, packs, registry, canon, gate, step } = ctx;
  const F = [], stats = {};
  const occ = (p, s = 0, e = p.text.length, max) => ({ page: doc.pageOf(p, s), quote: quote(p.text, s, e, max), at: [p.first, s] });
  const MODERN = ['FUND-01', 'FUND-04', 'FUND-06', 'COI-01', 'VENUE-01', 'REP-01', 'ETH-01'];
  if (doc.old) (stats.manual_not_run ||= []).push({ what: 'Statements on funding, interests, ethics, data and who did what, and the DOI', why: `The paper ${doc.old.year ? `is dated ${doc.old.year}` : 'comes from an archive of early journals'}. These were not usual then, so the tool does not report them as missing.` });
  const add = (id, tier, o) => {
    if (doc.old && MODERN.includes(id)) return;
    const r = RULES[id], held = tier === 'A' && !gate.tierA;
    const occs = (o.occ || []).filter(Boolean);
    F.push({
      rule_id: id, title: o.title || r.title, dimension: r.dim, band: r.band, tier: held ? 'B' : tier, held: held || undefined,
      confidence: held ? 'parser_degraded' : o.confidence || (tier === 'C' ? 'review_prompt' : 'deterministic'),
      pages: uniq(occs.map(x => x.page).filter(x => x != null)).sort((a, b) => a - b), snippet_verbatim: occs[0]?.quote || '', evidence: occs.slice(0, o.max || 12), evidence_total: occs.length,
      observed_gap: o.gap, schema_comparison: o.standard || r.standard, verify_step: o.verify, source: o.source, key: o.key || (occs[0] ? occs[0].quote.slice(0, 60) : ''), items: o.items
    });
  };
  const find = t => t.replace(/["\u2026]/g, '').split(' ').slice(0, 5).join(' ');
  const P = n => n == null ? '' : ` on p. ${doc.label(n)}`;

  // ---------- who and how many ----------
  const sample = N.findSample(doc), n = sample.main?.n || null;
  const text = doc.prose.map(p => p.text).join('\n'), methods = doc.by('methods'), mtext = methods.map(p => p.text).join('\n'), abs = doc.by('abstract').map(p => p.text).join('\n');
  const scope = mtext + '\n' + abs + '\n' + doc.by('intro').map(p => p.text).join('\n');
  const had = (re, t = text) => re.test(t);
  const design = (() => {
    const s = mtext.length > 300 ? mtext + '\n' + abs : scope.length > 500 ? scope : text, h = re => (s.match(re) || []).length;
    const d = {
      review: h(/\b(?:systematic (?:literature )?review|scoping review|meta-analy(?:sis|tic)|PRISMA)\b/gi) >= 2,
      experiment: h(/\b(?:randomi[sz]ed (?:controlled|experiment|trial|to|into|assign)|randomly assigned|random assignment|survey experiment|field experiment|treatment (?:and|group|arm)|control group)\b/gi) >= 2 || /\b(?:participants|students|they|we|were|patients|adults|children|workers|households|villages|schools|classes)\b[^.]{0,60}\brandomly (?:assigned|allocated) to\b/i.test(s),
      quasi: h(/\b(?:difference-in-differences?|diff-in-diff|instrumental variables?|regression discontinuity|synthetic control|event[- ]study|propensity score|natural experiment|quasi-experiment|fixed[- ]effects?|parallel trends)\b/gi) >= 2,
      interviews: h(/\binterview(?:s|ed|ees?)?\b|\bfocus groups?\b|\bFGDs?\b/gi) >= 2 || /\b(?:I|we) (?:\w+ )?interviewed\b/i.test(s),
      ethno: h(/\b(?:ethnograph\w*|participant observation|field ?work|field ?notes)\b/gi) >= 2,
      survey: h(/\b(?:survey(?:ed)?|questionnaires?|respondents?|google form)\b/gi) >= 2 || /\b(?:I|we) (?:\w+ )?surveyed\b/i.test(s),
      stats: h(/\b(?:regression|ANOVA|t-tests?|chi-squared?|logit|probit|coefficients?|statistically significant|correlation|odds ratio|p\s*[<=]\s*0?\.\d)/gi) + (text.match(/(?<!\p{L})p\s*[<=]\s*0?\.\d/gu) || []).length >= 2,
      archive: h(/\b(?:archiv\w+|court records|gazette|case law|judg(?:e)?ments|parliamentary debates|newspaper articles|discourse analysis|content analysis)\b/gi) >= 2
    };
    const people = (d.interviews || d.ethno || d.survey || d.experiment) && /\b(?:we|I|the (?:author|researcher|team|study)s?|this (?:study|paper|article)|interviews?|survey|questionnaires?|data|respondents?|participants?)\b[^.]{0,80}\b(?:conducted|interviewed|surveyed|administered|collected|recruited|circulated|distributed|held|carried out|reached|answered|took part|were asked|spoke|completed|comprised|drew on|spent|lived|observed|sampled|approached|combines?)\b/i.test(s);
    d.people = !!people;
    const q = d.interviews || d.ethno, k = d.stats || d.survey;
    d.kind = d.review ? 'Evidence review' : d.experiment ? 'Experiment' : d.quasi ? 'Quasi-experimental study' : people && q && k ? 'Mixed methods study' : people && q ? 'Qualitative study' : people && d.survey ? 'Survey study' : d.stats ? 'Quantitative study of existing data' : d.archive ? 'Archival or text study' : 'Theory or argument';
    d.causal = d.experiment || d.quasi;
    d.nonprob = /\b(?:snowball|convenience|purposive|purposeful|judg(?:e)?mental|volunteer|self-selected|opportunity(?= sampl)|quota|non-?probability)\b/i.exec(s)?.[0]?.toLowerCase() || null;
    d.prob = /\b(?:stratified|simple random|random(?:ly)? (?:sample|sampling|selected|drawn|digit)|probability sampl|nationally representative|multi-?stage|cluster sampl)/i.test(s) && !/\bnon-?probability\b/i.test(s);
    d.guide = d.review ? 'PRISMA or ROSES' : d.experiment ? 'CONSORT' : people && q && k ? 'JARS-Mixed, with COREQ for the interviews' : people && d.interviews ? 'COREQ' : people && q ? 'SRQR' : k ? 'STROBE' : 'TOP 2025 basics';
    return d;
  })();

  // ---------- 1. arithmetic ----------
  step?.('sums');
  const groups = appendixGroups(N.splits(doc, sample), sample); stats.groups = [];
  const byKey = new Set();
  for (const g of groups) {
    const key = g.p.first + ':' + g.s + g.type; if (byKey.has(key)) continue; byKey.add(key);
    const o = occ(g.p, g.s, g.e, 30), isP = g.type === 'pct', got = isP ? (g.counts ? g.counts.reduce((a, b) => a + b, 0) : null) : g.sum;
    const miss = isP ? (g.N && got != null ? g.N - got : null) : g.N - g.sum;
    const cn = o => doc.commaDecimal ? String(o).replace('.', ',') : String(o);
    const listed = g.parts.map(x => cn(x.v) + x.unit).join(' + ');
    stats.groups.push({ type: g.type, kind: g.kind, parts: g.parts, counts: g.counts, sum: g.sum, got, N: g.N || n, missing: miss, page: o.page, quote: o.quote, disclosed: g.resid });
    if (g.kind === 'pass' || g.kind === 'multi') continue;
    const over = g.kind === 'over';
    if (g.resid && !over) { add('MATH-01', 'B', { occ: [o], title: 'Part of the sample is left without a number', gap: isP ? `The shares given (${listed}) come to ${cn(g.sum)}%. The sentence mentions the rest, but gives no number for them${miss > 0 ? ` (${plural(miss, 'person', 'people')} of ${g.N})` : ''}.` : `The groups add up to ${g.sum} of ${g.N}. The other ${g.N - g.sum} are mentioned without a number.`, verify: `Search for "${find(o.quote)}"${P(o.page)} and add up the figures.` }); continue; }
    if (isP) {
      const hard = g.N && miss !== 0 && Math.abs(miss) >= 1 && g.cue;
      add('MATH-01', hard ? 'A' : 'B', { occ: [o], gap: `${listed} = ${cn(g.sum)}%, not 100%.${hard ? ` With N = ${g.N} that is ${got} people, so ${over ? `${-miss} too many are counted` : `${plural(miss, 'person is', 'people are')} missing`}.` : ''}`, verify: `Search for "${cn(g.parts[0].v)}"${P(o.page)}. Add the shares${g.N ? `, or multiply each by ${g.N} and divide by 100 to get people` : ''}.` });
    } else {
      const ratio = g.sum / g.N, hard = ((ratio >= 0.8 && ratio < 1) || over) && !g.soft;
      add('MATH-01', hard ? 'A' : 'B', { occ: [o], title: 'Group counts do not add up to N', gap: `${g.parts.map(x => `${x.label} ${x.v}`).join(', ')} = ${g.sum}, but ${g.own ? `the sentence is about ${g.N}` : `the sample is ${g.N}`}. ${over ? `${g.sum - g.N} too many.` : `${plural(g.N - g.sum, 'case is', 'cases are')} not accounted for.`}`, verify: `Search for "${g.parts[0].label}"${P(o.page)} and add up the counts.${sample.main && !g.own ? ` The sample size is stated${P(doc.pageOf(sample.main.p, sample.main.s))}.` : ''}` });
    }
  }
  const cp = N.countPercent(doc); stats.countPercentChecked = cp.checked;
  for (const c of cp.out) { const o = occ(c.p, c.s, c.e, 24); add('MATH-02', c.big ? 'A' : 'B', { occ: [o], gap: `The paper prints ${c.v}%. ${fmt(c.a)} divided by ${fmt(c.b)} is ${c.real}%.`, verify: `Search for "${find(c.p.text.slice(c.s, c.e))}"${P(o.page)} and divide ${c.a} by ${c.b}.` }); }
  const tt = N.tableTotals(doc); stats.tablesChecked = tt.checked;
  for (const t of tt.out.slice(0, 6)) add('MATH-03', 'B', { occ: [{ page: t.line.page, quote: quote(t.line.t), at: [t.line.i, 0] }], gap: `Column ${t.col} of the table: the ${t.rows} rows above "Total" add up to ${t.sum}, and the table prints ${t.total}.`, verify: `Open the table${P(t.line.page)} and add up column ${t.col}. Check whether any row is a subtotal.` });
  const agree = runAgree({ doc, sample, add, occ, P, twice: N.sampleTwice(doc, sample) }), af = N.abstractFigures(doc).filter(a => !agree.covers(a));
  if (af.length) add('MATH-04', 'B', { occ: af.map(a => occ(a.p, a.s, a.e, 20)), gap: `${af.length === 1 ? 'This figure is' : 'These figures are'} in the abstract but not in the rest of the paper: ${uniq(af.map(a => a.text)).join('; ')}.`, verify: `Search the paper for "${af[0].text.split(' ')[0]}" and see whether it appears outside the abstract.` });

  // ---------- statistics ----------
  step?.('stats');
  const pc = N.pChecks(doc); stats.pTests = pc.all.map(r => ({ text: r.text, recomputed: r.recomputed < 0.0005 ? '< .001' : r.recomputed.toFixed(3), printed: r.printed, result: r.pass ? 'match' : r.corrected ? 'corrected p, larger as expected' : r.one ? 'one-tailed match' : r.flip ? 'changes the result' : 'differs', page: doc.pageOf(r.p, r.s) }));
  for (const r of pc.out) { const o = occ(r.p, r.s, r.e, 26); add('STAT-FOR-02', r.flip && !r.larger ? 'A' : 'B', { occ: [o], gap: `${r.text.replace(/\s+/g, ' ')}: the test value gives p = ${r.recomputed < 0.0005 ? 'less than .001' : r.recomputed.toFixed(3)}, and the paper prints p ${r.printed}.${r.flip ? ' That moves the result across the 0.05 line.' : ''}${r.larger ? ' A correction for several tests can make a printed p larger, but none is mentioned.' : ''}`, verify: 'Enter the test value and degrees of freedom in any p-value calculator.' }); }
  for (const r of N.impossible(doc)) add('STAT-FOR-03', 'A', { occ: [occ(r.p, r.s, r.e, 24)], gap: r.why, verify: `Search for "${r.p.text.slice(r.s, r.e).slice(0, 24)}" and read the page, in case a minus sign or point was lost.` });
  const s2 = N.sampleTwice(doc, sample);
  if (s2) add('MATH-05', 'B', { occ: [occ(s2.a.p, s2.a.s, s2.a.e, 24), occ(s2.b.p, s2.b.s, s2.b.e, 24)], gap: `The abstract gives the sample as ${fmt(s2.a.n)}. The ${s2.b.p.cat === 'methods' ? 'methods give' : 'body of the paper gives'} ${fmt(s2.b.n)}, and no reason for the difference was found.`, verify: `Search for "${s2.a.n}" and "${s2.b.n}", and look for people who were left out or added.` });
  const gr = N.grim(doc, sample); stats.grim = { checked: gr.checked, seen: gr.seen, failed: gr.out.length };
  for (const r of gr.out) if (!(r.whole && r.p.cat === 'appendix')) add('STAT-FOR-01', 'B', { occ: [occ(r.p, r.s, r.e, 26)], gap: `A mean of ${r.v} is not possible for ${r.n} whole-number answers. The nearest possible values are ${r.a} and ${r.b}.`, verify: `Multiply ${r.v} by ${r.n}. The result should be very close to a whole number. ${r.whole ? `The sentence gives no number of answers, so the full sample of ${r.n} was used. ` : ''}Check that ${r.n} is the number who answered this item.` });
  const pn = N.pCount(doc); stats.pCount = pn;
  if (pn >= 20 && !/\b(?:bonferroni|benjamini|holm|false discovery|multiple (?:comparisons?|testing|hypothes)|family-?wise|pre-?regist)/i.test(doc.mainText)) { const p = doc.prose.find(p => /(?<!\p{L})p\s*[<=]\s*0?\.\d/u.test(p.text)); add('STAT-FOR-04', 'C', { occ: p ? [occ(p, p.text.search(/(?<!\p{L})p\s*[<=]/u), p.text.search(/(?<!\p{L})p\s*[<=]/u) + 8)] : [], gap: `The paper prints ${pn} p-values and does not mention a correction for multiple tests or a pre-registered plan.`, verify: 'Search for "Bonferroni", "multiple" and "registered".' }); }

  // ---------- promised data ----------
  step?.('promised');
  const RTIRE = /\b(?:repl(?:y|ies)|response|information|figures?|data|records?) (?:\p{L}+ ){0,2}?(?:from|of|by|supplied by|given by) (?:the )?(?:\p{L}+ ){0,3}?(?:department|ministry|municipality|corporation|council|authority|government|office|police|board)\b|\b(?:department|ministry|municipality|corporation|council|authority|government|office|police|board)(?:'s|s')? (?:written |official |own )?(?:repl(?:y|ies|ied)|response)\b/iu;
  const TOOL = ['Reddit', 'Twitter or X', 'Telegram', 'WhatsApp', 'Facebook', 'Instagram', 'YouTube', 'TikTok'], FROMIT = /\b(?:data|posts?|messages?|comments?|threads?|tweets?|videos?|reels?|stories|material|content|discussions?|conversations?|groups? (?:used|run|of|where)|channels?|ethnograph\w*|netnograph\w*|observ\w*|analy[sz]\w*|scrap\w*|monitor\w*|archive[ds]?|screenshots?|digital traces)\b/i, AIDE = /\b(?:arrang\w*|schedul\w*|contact\w*|recruit\w*|reach(?:ed)?|find|found|invit\w*|calls?|conducted (?:on|over|via|through)|held (?:on|over|via)|spoke|talk(?:ed)?|stay in touch|coordinat\w*|remind\w*|sent|send|share[ds]?)\b/i;
  const SRC = [
    ['Reddit', /\b(?:reddit|subreddits?|r\/\w+)\b/i, 1], ['Twitter or X', /\b(?:twitter|tweets?|tweeted|X posts?|X\/Twitter)\b/i, 1], ['Telegram', /\btelegram\b/i, 1], ['WhatsApp', /\bwhats\s?app\b/i, 1], ['Facebook', /\bfacebook\b/i, 1], ['Instagram', /\binstagram\b/i, 1], ['YouTube', /\byoutube\b/i, 1], ['TikTok', /\btiktok\b/i, 1],
    ['RTI requests', /\b(?:RTI|right to information)\b/, 1, RTIRE], ['FOI requests', /\b(?:FOIA?|freedom of information)\b/, 1, RTIRE], ['Focus groups', /\b(?:focus[- ]groups?|FGDs?|group discussions?)\b/i, 0, /\b(?:participant|group|girl|boy|women|men|student)s?\b|["\u201c][^"\u201d]{25,}["\u201d]|\b(?:said|told|recalled|explained|shared|described)\b/i],
    ['Archives', /\barchiv\w*\b/i, 0, /\b(?:file|records?|letters?|document|gazette|register|manuscript)\w*\b/i], ['Court records', /\b(?:court (?:records|documents|files)|case files)\b/i, 0, /\b(?:court|judg|case)\w*/i], ['Newspaper articles', /\bnewspaper (?:articles|reports|coverage|archives)\b/i, 0, /\b(?:newspaper|article|report|coverage|headline|editorial)\w*/i],
    ['Interviews', /\binterviews?\b/i, 0, /\b(?:interview|respondent|participant|informant|interlocutor)\w*|["\u201c][^"\u201d]{25,}["\u201d]|\b(?:said|told|recalled|explained|noted|described|remarked)\b/i], ['Survey', /\b(?:survey|questionnaire)s?\b/i, 0, /\b(?:survey|respondent|questionnaire|participant)\w*|\d\s?%|per cent/i], ['Diaries', /\bdiar(?:y|ies)\b/i, 1, /\b(?:log(?:s|books?)?|journals? (?:kept|entr)|entr(?:y|ies) (?:in|from|by))\b/i], ['Photographs', /\b(?:photo-?voice|photo elicitation)\b/i, 1]
  ];
  const VERB = /\b(?:collect|conduct|use[sd]?\b|using|analy[sz]|draw[sn]?\b|drew|gather|supplement|triangulat|administer|held|hold|scrap|carried out|combin|based on|compris|include|examin|monitor|follow|observ|file[ds]?\b|obtain|ethnograph|sourced|recruit)/i;
  stats.promised = [];
  if (doc.findings.length && (methods.length || abs)) {
    const ft = doc.findings.map(p => p.text).join('\n') + '\n' + doc.paras.filter(p => p.small && doc.findings.some(f => f.sec === p.sec)).map(p => p.text).join('\n');
    for (const [name, re, hard, syn] of SRC) {
      let hit = null, count = 0;
      for (const p of [...methods, ...doc.by('abstract'), ...doc.by('intro')]) for (const [s, e] of p.sents) { const t = p.text.slice(s, e), m = re.exec(t); if (!m) continue; count++; if (!hit && VERB.test(t) && !(TOOL.includes(name) && (!FROMIT.test(t) || (AIDE.test(t) && !/\b(?:data|posts?|ethnograph\w*|netnograph\w*|scrap\w*|analy[sz]\w*)\b/i.test(t)))) && !N.QUOTED.test(t) && !/\b(?:not|no|unlike|without|rather than|did not|excluded?|future|previous|earlier studies|recruit\w* (?:through|via|on)|advert|circulated|shared (?:on|via|through)|posted (?:on|in)|link)\b/i.test(t) && (p.cat === 'methods' || (p.cat === 'abstract' && !methods.some(q => re.test(q.text)) ) )) hit = { p, s: s + m.index, e: s + m.index + m[0].length }; }
      if (!hit) continue;
      const g = new RegExp(re.source, 'gi'), found = (ft.match(g) || []).length + (syn ? (ft.match(new RegExp(syn.source, 'gi')) || []).length : 0);
      stats.promised.push({ name, methods: count, findings: found, page: doc.pageOf(hit.p, hit.s) });
      if (!found) { const clear = hard && /\b(?:data|posts?|messages?|comments?|collect\w*|ethnograph\w*|netnograph\w*|scrap\w*|analy[sz]\w*|monitor\w*|observ\w*|kept|filed|requests?)\b/i.test(hit.p.text.slice(...(hit.p.sents.find(([a, b]) => hit.s >= a && hit.s < b) || [hit.s, hit.e]))) && methods.length && doc.findingsExplicit && ft.length > 1200; add('DATA-01', clear ? 'A' : 'B', { occ: [occ(hit.p, hit.s, hit.e, 26)], title: `${name}: promised, then not reported`, gap: `The ${hit.p.cat === 'methods' ? 'methods' : 'abstract'} say${hit.p.cat === 'methods' ? '' : 's'} the study used ${name}. The findings and discussion never mention it: no count, no example, no quote.`, verify: `Search for "${hit.p.text.slice(hit.s, hit.e)}" and check that no result falls in the findings or discussion.` }); }
    }
  }

  // ---------- laws and surveys from the packs ----------
  step?.('laws');
  const statutes = packs.flatMap(p => (p.statutes || []).map(s => ({ ...s, pack: p.pack_id }))), datasets = packs.flatMap(p => (p.datasets || []).map(s => ({ ...s, pack: p.pack_id })));
  const nk = s => String(s).replace(/[^a-z0-9]/gi, '').toUpperCase();
  const aliasRe = a => { const ym = a.match(/^(.{12,}?):? ((?:19|20)\d\d)-(\d\d|\d{4})$/); if (ym) return `(?<![\\p{L}\\d])${escRe(ym[1]).replace(/\\?[ -]/g, '[ -]')}(?:\\s*\\([A-Z]{2,8}\\))?[\\s:,]+${ym[2]}\\s?[-\u2013/]\\s?(?:${ym[3]}|${ym[2].slice(0, 2)}${ym[3].slice(-2)})(?!\\d)`; const up = a === a.toUpperCase() && a.length <= 6; return `(?<![\\p{L}\\d])${escRe(a).replace(/\\?[ -]/g, '[ -]')}(?![\\p{L}\\d])` + (up ? '' : ''); };
  const arx = list => { const u = list.filter(a => a && a.length > 1); return u.length ? u : ['\u0000']; };
  const rx = (list, g) => { const caps = list.filter(a => /^[A-Z0-9]{2,7}$/.test(a)), rest = list.filter(a => !/^[A-Z0-9]{2,7}$/.test(a)); return { test: t => (caps.length && new RegExp(caps.map(aliasRe).join('|'), 'u').test(t)) || (rest.length && new RegExp(rest.map(aliasRe).join('|'), 'iu').test(t)), exec: t => { const a = caps.length ? new RegExp(caps.map(aliasRe).join('|'), 'u').exec(t) : null, b = rest.length ? new RegExp(rest.map(aliasRe).join('|'), 'iu').exec(t) : null; return !a ? b : !b ? a : a.index <= b.index ? a : b; } }; };
  // the everyday name of an offence, when the pack prints it in the title: "section 124A (sedition)"
  // names that ran together in one sentence: drop a short form in capitals before people's names
  const citedNames = names => { const n = names.length > 1 && /^(?:the )?[A-Z][A-Z&.]+$/.test(names[0]) ? names.slice(1) : names; return n.join(' and '); };
  const offence = s => { const m = String(s.title || '').match(/\(([a-z]+(?: [a-z]+)?)\)\s*$/); return m && (s.related_terms || []).some(t => t.toLowerCase() === m[1]) ? [m[1]] : []; };
  const legalHits = new Set(); stats.laws = [];
  for (const s of statutes) { const r = rx(arx(s.aliases || [])); let c = 0, pg = null; for (const p of doc.prose) if (r.test(p.text)) { c++; pg ??= doc.pageOf(p, r.exec(p.text).index); } if (c) stats.laws.push({ code: s.code, name: s.title || s.aliases?.[s.aliases.length > 1 ? 1 : 0] || s.code, paragraphs: c, page: pg, note: s.note || s.status || '', url: s.source_url || '' }); }
  for (const a of statutes) for (const code of a.cannot_equate_with || []) {
    const bs = statutes.filter(b => b !== a && (nk(b.code) === nk(code) || nk(b.code).includes(nk(code)) || (b.replaces || []).some?.(x => nk(x) === nk(code))));
    for (const b0 of bs) { const b = { ...b0, aliases: [...(b0.aliases || []), ...offence(b0)] }; for (const p of doc.prose.concat(doc.paras.filter(p => p.small && !p.after))) for (const [s, e] of p.sents) {
      const t = p.text.slice(s, e); if (!rx(arx(a.aliases)).test(t) || !rx(arx(b.aliases)).test(t)) continue;
      const A = `(?:${a.aliases.map(aliasRe).join('|')})`, B = `(?:${b.aliases.map(aliasRe).join('|')})`;
      const m = new RegExp(`${A}(?:'s)?\\s+${B}|${B}\\s+(?:(?:charges?|cases?|laws?|provisions?|offences?|clauses?|FIRs?)\\s+)?(?:under|in|of|via|through)\\s+(?:the\\s+)?(?:\\p{Lu}[\\p{L}]+\\s+)?${A}|${A}\\s*\\(\\s*(?:the\\s+)?${B}|${B}\\s*\\(\\s*(?:the\\s+)?${A}|${A},?\\s+(?:which|that|the)\\s+(?:is\\s+|criminali[sz]es\\s+|punishes\\s+|covers\\s+|defines\\s+)?(?:\\p{L}+\\s+){0,2}?${B}`, 'iu').exec(t);
      if (!m || /\b(?:not|unlike|distinct|different|separate|whereas|versus|rather than|confus|conflat|mistak|no longer)\b/i.test(t)) continue;
      const k = p.first + ':' + s; if (legalHits.has(k)) continue; legalHits.add(k);
      const nm = x => x.title || x.aliases[x.aliases.length > 1 && x.aliases[0].length < 7 ? 1 : 0];
      add('LEGAL-01', [a, b].some(x => x.verification?.unverified_fields?.some(u => /cannot_equate|covers|title/.test(u))) ? 'B' : 'A', { occ: [occ(p, s + m.index, s + m.index + m[0].length, 28)], confidence: 'schema_match', gap: `"${m[0]}" joins two different laws: ${nm(a)}, and ${nm(b)}.${a.covers ? ' The first: ' + a.covers.split(/(?<=\.)\s/)[0] : ''}${b.covers ? ' The second: ' + b.covers.split(/(?<=\.)\s/)[0] : b.note ? ' ' + b.note : ''}`, verify: `Read the two laws in the official source and compare the offences they create.`, source: { label: `${a.pack}: ${a.code} cannot be equated with ${code}`, url: a.source_url } });
    } }
  }
  for (const s of statutes) {
    const byCode = typeof s.replaced_by === 'string' ? statutes.find(x => nk(x.code) === nk(s.replaced_by)) : null, ended = (s.timeline || []).filter(t => /\b(?:repeal|struck down|ceased|replaced|overrul)/i.test(t.event)).map(t => t.on).sort().pop();
    const from = s.replaced_from || (/^(?:repealed|struck_down|overruled)$/.test(s.status || '') ? byCode?.in_force_from || ended : null) || s.repealed_on || (typeof s.replaced_by === 'object' && s.replaced_by?.from) || (s.replaced_by && (s.in_force_to || s.in_force_until || s.effective_to)) || null;
    const yr = from ? Number(String(from).slice(0, 4)) : null; if (!yr || !doc.year || doc.year <= yr) continue;
    const r = rx(arx(s.aliases || [])), by = typeof s.replaced_by === 'string' ? s.replaced_by : s.replaced_by?.code || s.replaced_by?.title || '', succ = statutes.find(x => nk(x.code) === nk(by));
    if (succ && rx(arx(succ.aliases || [])).test(doc.mainText)) continue;
    const hits = []; for (const p of doc.prose) for (const [a, b] of p.sents) { const t = p.text.slice(a, b), m = r.exec(t); if (m && /\b(?:is|are|remains?|continues?|can be|may be|risk|faces?|allows?|permits?|criminali[sz]es|provides?|punish(?:es)?)\b/i.test(t) && !/\b(?:was|were|had|until|repealed|replaced|former|then|colonial|abeyance|stayed|19\d\d|20[01]\d)\b/i.test(t)) hits.push(occ(p, a + m.index, a + m.index + m[0].length)); }
    if (hits.length) add('LEGAL-02', 'B', { occ: hits, confidence: 'schema_match', gap: `${s.title || s.aliases[0]} is written about as the law today. It ${s.status === 'struck_down' ? 'was struck down' : s.status === 'overruled' ? 'was overruled' : succ || by ? `was replaced${succ ? ` by ${succ.title || succ.aliases[0]}` : ''}` : 'was repealed'}, with effect from ${from}, and the paper is dated ${doc.year}.`, verify: 'Check the date of the event being described and the law in force on that date.', source: { label: `${s.pack}: ${s.code}`, url: s.source_url } });
  }
  const legalSents = []; for (const p of doc.prose) if (p.cat !== 'lit') for (const [a, b] of p.sents) { const t = p.text.slice(a, b); if (/\b(?:unconstitutional|illegal(?:ly)?|unlawful|legally (?:required|mandated|binding)|criminali[sz]es?|(?:under|violates?|in breach of) (?:the )?(?:\p{Lu}[\p{L}]+ )*(?:Act|Constitution|Code|law)|sedition|the law (?:requires|prohibits|permits|allows|says)|offence under|punishable)\b/iu.test(t)) legalSents.push([p, a, b]); }
  stats.legalSentences = legalSents.length;

  const neg = /\b(?:not|no|nor|never|cannot|lacks?|without|does not|did not|unable|limits?|beyond|rather than|unlike|neither|instead)\b/i;
  const VARS = { student_opinion: /\bstudents?\b.*\b(?:opinion|feel|felt|view|think|attitude|prefer|resent|frustrat|unhapp|angr|satisf|happy|report|say|believe|experienc)/i, festival_day_diet: /\bfestiv/i, emotional_state: /\b(?:feel|felt|emotion|frustrat|resent|unhapp|angr|anxi|fear|humiliat|distress|alienat|shame|satisf)/i, frustration: /\bfrustrat|resent|discontent/i, hostel_mess_policy: /\b(?:hostel|mess|canteen|dining hall)s?\b/i };
  const varRe = v => VARS[v] || new RegExp('\\b' + String(v).split('_').filter(w => w.length > 2).map(w => escRe(w.slice(0, 7))).join('.{0,80}\\b'), 'i');
  stats.datasets = []; const scopeSeen = new Set();
  for (const d of datasets) {
    const r = rx(arx(d.aliases || [])); const dref = match.mode === 'notes' ? [] : refs.list.filter(x => r.test(x.raw)); let used = 0;
    for (const p of doc.prose.concat(doc.paras.filter(x => x.small && !x.after))) for (const [a, b] of p.sents) {
      const t = p.text.slice(a, b), m = r.exec(t), cs = dref.flatMap(x => x.cites).filter(c => c.p === p && c.idx >= a && c.idx < b); if (!m && !cs.length) continue; used++;
      if (neg.test(t.replace(/\bNo\.\s*\d+/gi, ''))) continue;
      const bad = (d.prohibited_inferences || []).filter(v => varRe(typeof v === 'string' ? v : v.id || v.variable || '').test(t)); if (!bad.length || scopeSeen.has(p.first + ':' + a)) continue; scopeSeen.add(p.first + ':' + a);
      const others = cit.cites.filter(c => c.p === p && c.idx >= a && c.idx < b && !(c.ref && dref.includes(c.ref)) && !(m && c.idx <= a + m.index && c.end >= a + m.index)).length;
      const nm = d.title || d.label || d.aliases?.[0] || d.id;
      const bare = t.replace(m ? m[0] : /\u0000/, ' '), covers = (d.permitted_variables || []).some(v => { const k = String(v.label || v); return /MPCE/.test(k) ? /\b(?:spend(?:s|ing)?|spent|expenditure)\b/i.test(bare) : /state_ut|food|meals|household|gender/.test(k) ? false : new RegExp('\\b' + k.split('_').filter(w => w.length > 2 && !/^(?:and|other|of)$/.test(w)).slice(0, 2).map(w => escRe(w.slice(0, 7))).join('.{0,40}\\b'), 'i').test(bare); });
      add('DATA-SCOPE-01', others || covers ? 'B' : 'A', { occ: [occ(p, a, b, 30)], confidence: 'schema_match', gap: `The sentence rests on ${nm}. That survey covers ${d.unit_of_observation ? d.unit_of_observation + 's' : 'other units'}${d.permitted_variables ? ` and records ${d.permitted_variables.slice(0, 5).map(v => String(v.label || v).replace(/^MPCE$/, 'monthly spending per person').replace(/^MPCE_with_imputation$/, 'spending with free items counted').replace(/state_ut/, 'state or union territory').replace(/rural_urban/, 'rural or urban').replace(/_/g, ' ')).join(', ')}` : ''}. It does not measure ${uniq(bad.map(v => String(v.label || v).replace(/_/g, ' '))).join(', ')}.`, verify: 'Open the survey report and look for the variable in its questionnaire or list of tables.', source: { label: `${d.pack}: ${d.id}`, url: d.source_url } });
    }
    if (used || dref.length) stats.datasets.push({ id: d.id, name: d.title || d.aliases?.[0] || d.id, uses: used, unit: d.unit_of_observation || '', url: d.source_url || '' });
  }

  // ---------- dates ----------
  factChecks({ doc, refs, packs, canon, events: ctx.events, add, occ });

  // ---------- references ----------
  step?.('refs');
  const list = refs.list;
  for (const r of list) Object.assign(r, { src: noteSource(r, classify(r, registry)) });
  const footnoted = !list.length || (match.mode === 'author' && match.total < 3 && list.length > 8);
  stats.refs = { mode: match.mode, count: list.length, coverage: match.coverage, route: list.length ? (match.coverage >= 0.55 || (match.mode === 'author' && list.length >= 2 && match.ok >= 1 && match.total <= 14 && match.total - match.ok <= 4) || match.mode === 'numbered' && match.coverage > 0.5 ? 'matched' : 'manual') : 'manual', footnotes: (doc.mainText.match(/\[\^\d/g) || []).length };
  noteRules({ doc, refs, stats, add });
  if (list.length && stats.refs.route === 'matched' && refs.quality >= 0.7 && match.mode !== 'notes') {
    const num = match.mode === 'numbered', sup = num && match.form !== 'bracket';
    for (const r of match.uncited) add('REF-01', sup ? 'B' : 'A', { occ: [{ page: r.page, quote: quote(r.raw, 0, r.raw.length, 26), at: [r.lines[0], 0] }], key: r.raw.slice(0, 60), title: 'Listed but never cited', gap: num ? `Entry [${r.num}] is in the list, but no citation in the text points to it.` : `${r.label} is in the reference list, but the name does not appear anywhere else in the paper.`, verify: num ? `Search for "[${r.num}]" and check any ranges, such as "[${Math.max(1, r.num - 2)}-${r.num + 1}]".` : `Search for "${r.first}". The only match should be in the reference list.` });
    // the same author is cited, but only for other works
    const firm = match.mode === 'author' && match.coverage >= 0.9 && refs.quality >= 0.9 ? match.softUncited.filter(r => !r.maybe && r.year && !r.corporate && r.firstKeys.length && !match.mismatch.some(x => x.refs.includes(r)) && list.some(q => q !== r && q.cites?.length && q.firstKeys.some(k => r.firstKeys.includes(k)))) : [];
    for (const r of firm) { const ys = uniq(list.filter(q => q !== r && q.cites?.length && q.firstKeys.some(k => r.firstKeys.includes(k))).map(q => q.year + q.suffix)).join(', '); add('REF-01', 'A', { occ: [{ page: r.page, quote: quote(r.raw, 0, r.raw.length, 26), at: [r.lines[0], 0] }], key: r.raw.slice(0, 60), title: 'Listed but never cited', gap: `${r.label} is in the reference list. The text cites ${r.first} only for ${ys}.`, verify: `Search for "${r.first}" and check the year of each citation.` }); }
    for (const x of uniq((match.spelling || []).map(s => s.r)).map(r => match.spelling.find(s => s.r === r))) add('REF-02', 'B', { occ: [occ(x.c.p, x.c.idx, x.c.end, 22), { page: x.r.page, quote: quote(x.r.raw, 0, x.r.raw.length, 18), at: [x.r.lines[0], 0] }], key: 'sp' + x.r.n, title: 'Name spelled two ways', gap: `The text has "${x.c.names[0]}" and the reference list has "${x.r.first}", with the same year.`, verify: `Search for both spellings, and check the original work.` });
    const so = match.softUncited.filter(r => !r.maybe && r.year && !firm.includes(r) && !match.mismatch.some(x => x.refs.includes(r)));
    if (so.length) add('REF-01', 'B', { occ: so.map(r => ({ page: r.page, quote: quote(r.raw, 0, r.raw.length, 18), at: [r.lines[0], 0] })), key: 'soft', title: 'Listed, with no clear citation', confidence: 'needs_check', gap: `${plural(so.length, 'entry has', 'entries have')} a name that appears in the text, but no citation with the listed year: ${so.slice(0, 8).map(r => r.label).join('; ')}${so.length > 8 ? '; and others' : ''}.`, verify: 'Search for each surname and see whether the work is cited in an unusual form.' });
    const ym = yearMismatches(match, refs), seenY = new Set();
    for (const { c, r } of ym.pairs.concat(ym.rest.map(x => ({ c: x.c, r: x.refs[0], all: x.refs })))) { const k = fold(c.names[0]) + c.year; if (seenY.has(k)) continue; seenY.add(k); const rs = list.filter(x => x.firstKeys.some(z => c.key.includes(z))); const ys = uniq(rs.map(x => x.year ? x.year + x.suffix : x.nd)).join(', '), o = occ(c.p, c.idx, c.end, 24); add('REF-02', refs.quality >= 0.85 && !c.corp ? 'A' : 'B', { occ: [o, { page: r.page, quote: quote(r.raw, 0, r.raw.length, 20), at: [r.lines[0], 0] }], key: k, gap: `The text cites ${citedNames(c.names)}${c.etal ? ' et al.' : ''} ${c.year}${c.suffix}. The reference list has ${rs.length === 1 ? 'this author' : 'this name'} only with ${ys}.`, verify: `Search for "${c.names[0]}" and compare the year in the text${P(o.page)} with the list${P(r.page)}.` }); }
    const miss = new Map(); for (const c of match.unmatched) { const k = num ? c.num : fold(c.names[0]) + c.year; if (!miss.has(k)) miss.set(k, []); miss.get(k).push(c); }
    for (const [, cs] of miss) { const c = cs[0], o = cs.map(x => occ(x.p, x.idx, x.end, 24)); add('REF-03', sup ? 'B' : 'A', { occ: o, key: num ? 'n' + c.num : c.names[0] + c.year, gap: num ? `The text cites [${c.num}], but the reference list ends at ${Math.max(...list.map(r => r.num || 0))}.` : `The text cites ${c.names.join(' and ')}${c.etal ? ' et al.' : ''} (${c.year}${c.suffix}). No entry in the reference list has that name.`, verify: num ? `Look for entry ${c.num} in the reference list.` : `Search for "${c.names[0]}" and check whether any match is in the reference list.` }); }
    const db = new Map(); for (const c of match.doubtful || []) { const k = c.names[0] + ' ' + c.year; if (!db.has(k)) db.set(k, c); }
    if (db.size) add('REF-03', 'B', { occ: [...db.values()].map(c => occ(c.p, c.idx, c.end, 18)), key: 'soft', title: 'Possible citations with no entry', confidence: 'needs_check', gap: `${plural(db.size, 'name and year does', 'names and years do')} not match the list. Some may be places, events or organisations: ${[...db.keys()].slice(0, 8).join('; ')}${db.size > 8 ? '; and others' : ''}.`, verify: 'Check each one: is it a citation? If so, is it in the list under another name?' });
  }
  const PH = /\bX{3,}[a-z]?\b|\[(?:blinded|redacted|anonymi[sz]ed|author)[^\]]{0,40}\]|\b(?:blinded|redacted|removed) for (?:peer )?review\b|\(Authors?,? (?:\d{4}[a-z]?|blinded)\)/, ph = [];
  for (const p of doc.paras) for (const m of p.text.matchAll(new RegExp(PH.source, 'g'))) ph.push(occ(p, m.index, m.index + m[0].length, 20));
  if (doc.refSection) for (const l of doc.lines) if (l.i > doc.refSection.start && PH.test(l.t) && !ph.some(o => o.at[0] === l.i)) ph.push({ page: l.page, quote: quote(l.t, 0, l.t.length, 20), at: [l.i, 0] });
  if (ph.length) add('REF-07', 'A', { occ: ph, gap: `${plural(ph.length, 'placeholder is', 'placeholders are')} still in the published text, where a real citation or reference should be.`, verify: 'Search for "XXX" and "blinded", and check the publisher\'s latest version.' });
  const seenT = new Map();
  for (const r of list) { const k = r.doi || (r.title && r.title.length > 25 && r.year ? fold(r.title) + r.year + (r.firstKeys[0] || '') : r.title && r.year && r.raw.length > 30 ? 'raw' + fold(r.raw) : null); if (!k) continue; if (seenT.has(k)) { const q = seenT.get(k); add('REF-04', 'B', { occ: [q, r].map(x => ({ page: x.page, quote: quote(x.raw, 0, x.raw.length, 22), at: [x.lines[0], 0] })), gap: `${r.label} appears twice in the list${r.doi && r.doi === q.doi ? ' with the same DOI' : ''}.`, verify: `Search for "${(r.title || r.first).split(' ').slice(0, 4).join(' ')}" in the reference list.` }); } else seenT.set(k, r); }
  const badDoi = [];
  if (doc.doiPrinted && /\s/.test(doc.doiPrinted)) { const l = doc.lines.find(x => x.t.includes(doc.doiPrinted)) || doc.lines[0]; badDoi.push({ page: l.page, quote: doc.doiPrinted, at: [l.i, 0], own: true }); }
  for (const r of list) { const m = r.raw.match(/\b10\.\d{4,9}\/(?=\s|$)|\b10\.\s+\d{4,9}\/|\b10\.\d{4,9}\s+\/|\b10\.\d{4,9}\/\S*[./]\s\d{4,}\S*(?=\s|$|\.)/); if (m && !r.doiEnds?.includes(m[0].split(/\s/)[0])) badDoi.push({ page: r.page, quote: m[0].trim(), at: [r.lines[0], 0] }); }
  if (badDoi.length) add('DOI-01', 'B', { occ: badDoi, gap: `${plural(badDoi.length, 'DOI is', 'DOIs are')} printed with a gap or a missing part${badDoi.some(b => b.own) ? ', including the DOI of the paper itself' : ''}: ${badDoi.map(b => `"${b.quote}"`).slice(0, 5).join(', ')}.`, verify: 'Look at the page itself first. Then paste the DOI after https://doi.org/ and see if it opens.' });
  const URLS = [[/^https?:\/\/(?:[\w-]+\.)*(?:staging|stage|dev|test|preprod|uat|localhost|beta)[.-]/i, 'a test copy of a site'], [/[#?&](?:goog_rewarded|fbclid|gclid|utm_\w+|igshid|mc_cid)/i, 'a tracking tag'], [/ezproxy|\bproxy\.|\.proxy|libproxy|idm\.oclc/i, 'a library log-in'], [/(?:google\.[a-z.]+\/(?:search|url)|webcache\.googleusercontent|bing\.com\/search)/i, 'a search result page'], [/(?:drive\.google\.com|dropbox\.com|1drv\.ms|onedrive\.live|wetransfer)/i, 'a personal file share'], [/^https?:\/\/(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly)\//i, 'a short link'], [/^(?:https?:\/\/)?(?:localhost|127\.|192\.168\.|file:)/i, 'a private address']];
  const badUrl = []; const scanU = (t, page, at) => { for (const m of t.matchAll(/\bhttps?:\/\/[^\s<>"]+/gi)) for (const [re, why] of URLS) if (re.test(m[0])) { badUrl.push({ page, quote: m[0].replace(/[.,;)\]]+$/, ''), at, why }); break; } };
  if (!refs.fromNotes) list.forEach(r => scanU(r.raw, r.page, [r.lines[0], 0])); for (const p of doc.paras) scanU(p.text, doc.pageOf(p, 0), [p.first, 0]);
  if (badUrl.length) add('URL-01', 'B', { occ: badUrl, gap: `${plural(badUrl.length, 'link points', 'links point')} to ${uniq(badUrl.map(b => b.why)).join(', ')}.`, verify: 'Open each link in a private browser window, and look for the public address of the same page.' });
  if (!doc.doi) add('VENUE-01', 'C', { occ: [], gap: 'No DOI was found on the first two pages.', verify: 'Check the first page and the journal site for a DOI.' });

  // concentration, self-citation, second-hand, classics
  const counted = list.filter(r => r.cites?.length).sort((a, b) => b.cites.length - a.cites.length || a.n - b.n), total = list.reduce((a, r) => a + (r.cites?.length || 0), 0), top = counted.slice(0, 10), topN = top.reduce((a, r) => a + r.cites.length, 0);
  stats.concentration = { total, refs: list.length, top: top.map(r => ({ label: r.label, n: r.cites.length, ref: r.n })), topShare: total ? round(topN / total * 100, 1) : 0, topN, refShare: list.length ? round(top.length / list.length * 100, 1) : 0 };
  if (list.length >= 25 && total >= 40 && topN / total >= 0.5 && match.mode !== 'notes') add('CITE-01', 'C', { occ: top.slice(0, 5).map(r => occ(r.cites[0].p, r.cites[0].idx, r.cites[0].end, 16)), key: 'top', gap: `Ten of the ${list.length} listed works take ${topN} of the ${total} citations (${round(topN / total * 100, 0)}%). The most used are ${top.slice(0, 4).map(r => `${r.label}, ${r.cites.length}`).join('; ')}.`, verify: `Search for "${top[0].first}" and count the citations.` });
  const au = uniq(doc.authors.map(a => fold(a.split(/\s+/).pop()))).filter(a => a.length > 2), self = list.filter(r => !r.corporate && r.keys.some(k => au.includes(k)));
  stats.self = { count: self.length, share: list.length ? round(self.length / list.length * 100, 1) : 0 };
  if (list.length >= 15 && self.length >= 4 && self.length / list.length >= 0.2) add('CITE-04', 'C', { occ: self.slice(0, 6).map(r => ({ page: r.page, quote: quote(r.raw, 0, r.raw.length, 16), at: [r.lines[0], 0] })), gap: `${self.length} of ${list.length} references (${stats.self.share}%) share a surname with the authors.`, verify: 'Look down the reference list for the authors\' names.' });
  if (cit.secondary.length) add('CITE-02', 'C', { occ: cit.secondary.map(s => occ(s.p, s.idx, s.end, 24)), gap: `${plural(cit.secondary.length, 'source is', 'sources are')} quoted through someone else's work.`, verify: 'Find the original source and check that it says the same thing in context.' });
  stats.canon = [];
  for (const w of canon?.works || []) {
    const sur = fold(String(w.author).split(',')[0]), ws = uniq(deaccent(w.work).toLowerCase().split(/[^a-z]+/).filter(x => x.length > 3 && !/^(?:the|and|from|with|vol)$/.test(x)));
    const r = list.find(r => r.firstKeys?.includes(sur) && (ws.length ? ws.filter(x => new RegExp(`\\b${x}\\b`).test(deaccent(r.raw).toLowerCase())).length / ws.length >= 0.6 : false)); if (!r) continue;
    const c = r.cites?.length || 0, paged = (r.cites || []).filter(x => x.page).length;
    stats.canon.push({ author: w.author, work: w.work, label: r.label, cites: c, paged, bridge: w.bridge_check || '', original: w.original_year, reprint: w.common_reprint_year });
  }
  const unp = stats.canon.filter(c => c.cites >= 2 && !c.paged);
  // too few citations matched for a full verdict: say only what the list itself shows, as one Tier B finding each
  if (list.length >= 5 && stats.refs.route === 'manual' && match.mode === 'author' && refs.quality >= 0.7 && !stats.refs.footnotes && !gate.footnotes && match.total) {
    const un = match.uncited; if (un.length >= 3) add('REF-01', 'B', { occ: un.slice(0, 12).map(r => ({ page: r.page, quote: quote(r.raw, 0, r.raw.length, 18), at: [r.lines[0], 0] })), key: 'many', title: 'Much of the list is not cited', confidence: 'needs_check', gap: `${un.length} of ${list.length} listed works have a name that appears nowhere else in the paper: ${un.slice(0, 6).map(r => r.label).join('; ')}${un.length > 6 ? '; and others' : ''}.`, verify: 'Search the PDF for each surname. The only match should be in the reference list.' });
    const ym = yearMismatches(match, refs); if (ym.pairs.length) add('REF-02', 'B', { occ: ym.pairs.slice(0, 8).map(({ c }) => occ(c.p, c.idx, c.end, 24)), key: 'few', confidence: 'needs_check', gap: `${ym.pairs.slice(0, 6).map(({ c, r }) => `The text cites ${c.names[0]} ${c.year}; the list has ${r.label}`).join('. ')}.`, verify: 'Compare the year in the text with the list.' });
  }
  if (unp.length && stats.refs.route === 'matched') add('CITE-03', 'C', { occ: unp.map(c => { const r = list.find(r => r.label === c.label && r.cites.length); return occ(r.cites[0].p, r.cites[0].idx, r.cites[0].end, 22); }), gap: `${unp.map(c => `${c.label}, cited ${c.cites} times`).join('; ')}: no page or chapter is given.`, verify: 'Look at each citation for a page number. If there is none, ask which passage is meant.' });

  // ---------- sources and what they are used for ----------
  step?.('sources');
  const mix = {}; for (const k of Object.keys(CLASSES)) mix[k] = 0; for (const r of list) mix[r.src.cls]++;
  stats.mix = mix; stats.academic = list.filter(r => ACADEMIC.has(r.src.cls)).length;
  stats.orient = {}; for (const r of list) if (!ACADEMIC.has(r.src.cls) && !['official', 'legal'].includes(r.src.cls)) stats.orient[r.src.orientation] = (stats.orient[r.src.orientation] || 0) + 1;
  const inS = (c, a, b, p) => c.p === p && c.idx >= a && c.idx < b;
  const ledger = []; const genre = [], single = [], shared = [];
  for (const r of list) for (const c of r.cites || []) {
    const [a, b] = sentAt(c.p, c.idx), t = c.p.text.slice(a, b), info = claimInfo(t), mates = uniq(cit.cites.filter(x => inS(x, a, b, c.p) && x.ref && x.ref !== r).map(x => x.ref));
    c.info = info; if (match.mode === 'numbered') c.ref = r;
    if (ACADEMIC.has(r.src.cls)) continue;
    const alone = match.mode !== 'notes' && !mates.some(m => m.src.cls !== r.src.cls && !['opinion', 'advocacy', 'social'].includes(m.src.cls));
    ledger.push({ ref: r.n, label: r.label, cls: r.src.cls, orientation: r.src.orientation, page: doc.pageOf(c.p, c.idx), claim: quote(c.p.text, a, b, 22), role: info.role, topic: info.topic, strong: info.strong, alone });
    if (match.mode === 'notes') continue; // a note may hold more sources than were read, so "only source" is never said
    if (['opinion', 'advocacy', 'social'].includes(r.src.cls) && info.strong && info.role !== 'counter_perspective' && alone) genre.push({ r, o: occ(c.p, a, b, 28), info });
    else if (['opinion', 'advocacy', 'social'].includes(r.src.cls) && info.role !== 'counter_perspective' && !/\b(?:argu|claim|opin|call(?:s|ed) for|view|accord|write|wrote|allege|criticis)/i.test(t)) shared.push({ r, o: occ(c.p, a, b, 28) });
    if (['news', 'wire'].includes(r.src.cls) && info.role === 'primary_event_source' && !mates.length) single.push({ r, o: occ(c.p, a, b, 26) });
  }
  for (const r of list) if (!ACADEMIC.has(r.src.cls) && !r.cites?.length) ledger.push({ ref: r.n, label: r.label, cls: r.src.cls, orientation: r.src.orientation, page: r.page, claim: '', role: null, topic: null, strong: false, alone: false });
  stats.ledger = ledger;
  const gs = new Set(); for (const g of genre) { if (gs.has(g.r.n + g.o.quote)) continue; gs.add(g.r.n + g.o.quote); add('PROV-01', 'B', { occ: [g.o], key: g.r.n + g.o.quote.slice(0, 40), title: `${g.r.src.cls === 'opinion' ? 'Opinion piece' : g.r.src.cls === 'advocacy' ? 'Advocacy report' : 'Social media post'} used as proof`, gap: `${g.r.label} is the only source for this sentence. It is ${g.r.src.cls === 'opinion' ? 'an opinion or comment piece' : g.r.src.cls === 'advocacy' ? 'a report by a campaign body, NGO or foundation' : 'a social media post'}, used here as: ${ROLE_NAMES[g.info.role].toLowerCase()}${g.info.number && g.info.role === 'background_context' ? ' with a figure' : ''}.`, verify: 'Open the source and check its type. Then look for an official record, a judgment or independent reporting on the same point.' }); }
  const sh = shared.filter((g, i) => !genre.some(x => x.r === g.r) && shared.findIndex(x => x.r === g.r) === i);
  if (sh.length) add('PROV-04', 'C', { occ: sh.map(s => s.o), key: 'shared', gap: `${plural(sh.length, 'opinion or campaign source stands', 'opinion or campaign sources stand')} beside other references as support for a statement of fact: ${sh.slice(0, 8).map(s => `${s.r.label}, ${s.r.src.cls === 'opinion' ? 'opinion' : s.r.src.cls === 'advocacy' ? 'campaign or NGO report' : 'social media'}`).join('; ')}.`, verify: 'Check whether the other references in the same sentence support the point without this one.' });
  if (single.length) add('PROV-03', 'C', { occ: single.map(s => s.o), key: 'single', gap: `${plural(single.length, 'event rests', 'events rest')} on one news report each: ${uniq(single.map(s => s.r.label)).join('; ')}.`, verify: 'Search for a second report, a police or court record, or a statement from the other side.' });
  const rated = list.filter(r => r.src.orientation && !['unrated', 'state_official', 'center_wire_neutral', 'issue_advocacy', 'party_affiliated_disclosed'].includes(r.src.orientation));
  const side = o => /left/.test(o) ? 'left' : 'right', lr = { left: rated.filter(r => side(r.src.orientation) === 'left'), right: rated.filter(r => side(r.src.orientation) === 'right') }, big = lr.left.length >= lr.right.length ? lr.left : lr.right;
  stats.rated = { left: lr.left.length, right: lr.right.length, unrated: list.filter(r => !ACADEMIC.has(r.src.cls) && r.src.orientation === 'unrated').length };
  if (rated.length >= 4 && big.length / rated.length >= 0.75) add('PROV-02', 'C', { occ: big.slice(0, 6).map(r => ({ page: r.page, quote: quote(r.raw, 0, r.raw.length, 16), at: [r.lines[0], 0] })), gap: `${big.length} of the ${rated.length} cited outlets with a rated orientation are on one side (${uniq(big.map(r => ORIENT[r.src.orientation])).join(', ')}).`, verify: 'Open the source register entry for each outlet to see where its rating comes from.' });
  const lawInText = /\b(?:Section|Article|S\.)\s*\d+|\bAct,?\s+(?:of\s+)?\d{4}|\bv\.?\s+(?:Union of India|State of)/.test(text);
  if (legalSents.length >= 3 && !mix.legal && !lawInText) add('LEGAL-03', 'B', { occ: legalSents.slice(0, 5).map(([p, a, b]) => occ(p, a, b, 24)), key: 'nolaw', gap: `${legalSents.length} sentences make a claim about the law. No statute, section or judgment is cited.`, verify: 'Search for "Section", "Act" and " v. " in the text and the reference list.' });
  const CONTRA = /\b(?:critics? (?:of|argue|have)|(?:others|some scholars|some authors) (?:argue|have argued|disagree|contend|dispute)|by contrast|contrary to|counter-?argument|counter-?evidence|alternative explanations?|competing explanations?|rival explanations?|an objection|objections|one might (?:argue|object)|it could be argued|disagree(?:s|d)? with|challenges? (?:this|the) (?:view|claim|argument)|negative cases?|disconfirm|did not (?:support|find)|no evidence (?:of|that|for)|mixed evidence|on the other hand|debate(?:s|d)? (?:over|about|on|between)|this does not mean|take issue)\b/i;
  const bal = []; for (const p of doc.prose) for (const [a, b] of p.sents) { const m = CONTRA.exec(p.text.slice(a, b)); if (m) bal.push(occ(p, a + m.index, a + m.index + m[0].length, 22)); }
  const words = text.split(/\s+/).length; stats.words = words; stats.balance = { count: bal.length, per1000: round(bal.length / Math.max(1, words) * 1000, 2), examples: bal.slice(0, 5) };
  if (words > 2500 && bal.length <= (words > 6000 ? 1 : 0) && design.kind !== 'Experiment') add('BAL-01', 'C', { occ: bal, key: 'bal', gap: `${bal.length ? 'Only one sentence' : 'No sentence'} in about ${fmt(Math.round(words / 100) * 100)} words brings in a competing view, an objection or evidence against the argument.`, verify: 'Search for "however", "critics", "contrary" and "alternative". Ask who would disagree, and whether the paper answers them.' });

  // ---------- funding and interests ----------
  step?.('funding');
  const all = doc.paras.filter(p => p.cat !== 'lit'), secTxt = c => doc.by(c).map(p => p.text).join(' ');
  const NOF = /\b(?:no (?:specific |external |outside |additional |dedicated |particular |financial )?(?:funding|funds|financial support|grant)|(?:did|has|have) not receive(?:d)? (?:any )?(?:specific |external |financial )?(?:funding|grant|support|financial)|received no (?:specific |external |financial )?(?:funding|grant|support|financial)|not (?:externally )?funded|no funding|unfunded|self-funded|without (?:external )?funding)\b/i;
  const FUN = /\b(?:paid for (?:by|out of)|made possible (?:by|through|with)|\bgrant that paid for|(?:own|personal) (?:money|funds|savings)|(?:was|were|is|has been|been|work|research|project|study)\s+(?:\p{L}+\s+)?(?:funded|supported|financed|sponsored) by|funded by|funding (?:from|by|was provided|was received|provided by)|(?:financial|generous|grant) support (?:from|of|by|provided)|grant (?:from|by|no|number|agreement|ref|#)|grants? from|under grant|(?:thank|grateful|gratitude|acknowledge)[^.]{0,160}\b(?:Foundation|Trust|Council|Commission|Ministry|Fund|Stiftung|Endowment)\b[^.]{0,20}\bfor (?:its|their|the|providing)\b[^.]{0,30}\b(?:support|funding|grant|fellowship)|fellowship (?:from|of|by|awarded)|scholarship (?:from|by)|supported by (?:the|a|an) [^.]{0,60}(?:grant|foundation|council|fund|ministry|stiftung|trust|fellowship|program)|benefi(?:t|tt)ed from (?:a|an|the)? ?[^.]{0,80}(?:grant|fellowship|funding|stiftung|foundation)|received (?:\p{L}+ )?(?:support|funding|a grant|grants?|funds) (?:from|under))\b/iu;
  let fund = { state: 'none_found', occ: null, names: [], grants: [], role: null };
  for (const p of [...doc.by('funding', 'ack'), ...all.filter(p => !['funding', 'ack', 'results', 'discussion', 'intro'].includes(p.cat) || p.small || p.after), ...doc.by('intro')]) {
    for (const [a, b] of p.sents) { const t = p.text.slice(a, b); if (N.QUOTED.test(t) && !['funding', 'ack', 'front'].includes(p.cat)) continue;
      const m = NOF.exec(t) || FUN.exec(t) || /^(?:funding|funder|grants?|financial support)(?: information| statement)?\s*[:.]\s*(?=\S)/i.exec(t) || (p.sents.some(([x, y]) => y <= a && /^\W*(?:funding|funder|financial support)\s*[:.]?\s*$/i.test(p.text.slice(x, y))) && p.sents.findIndex(z => z[0] === a) === p.sents.findIndex(([x, y]) => /^\W*(?:funding|funder|financial support)\s*[:.]?\s*$/i.test(p.text.slice(x, y))) + 1 ? { index: 0, 0: t.slice(0, 20) } : null) || (p.cat === 'funding' && (t.length > 12 || /^\W*(?:none|nil|not applicable|n\/a)\W*$/i.test(t)) ? { index: 0, 0: t.slice(0, 20) } : null); if (!m) continue;
      if (!['funding', 'ack', 'front', 'notes', 'front2', 'coi', 'abstract'].includes(p.cat) && !p.small && !p.after && !/^(?:funding|funder)\b|\b(?:this (?:research|study|work|paper|article|project|essay|review|note)|the (?:study|survey|research|project|fieldwork|work)|the author|we |I |our )\b/i.test(t)) continue;
      if (p.cat === 'funding' && !NOF.test(t) && !FUN.test(t) && (fund.state !== 'none_found' || /\b(?:contribut|conflict|competing|CRediT|declare|interest)/i.test(t))) continue;
      if (NOF.test(t) || (p.cat === 'funding' && /^\W*(?:none|nil|not applicable|n\/a)\W*$/i.test(t))) fund.state = fund.names.length ? 'named' : 'declared_none'; else {
        fund.state = 'named'; const thanks = /^(?:thank|grateful|gratitude|acknowledge)/i.test(m[0]), seg = (thanks ? m[0] : t.slice(m.index).split(/,?\s+(?:which|that|who|during|whose)\s/)[0]).replace(/\[\^[^\]]*\]/g, '');
        for (const q of seg.matchAll(/(?:by|from|of|and|,|the)\s+(?:the\s+|a\s+|an\s+)?((?:\p{Lu}[\p{L}&.'-]*)(?:\s+(?:of|for|and|the|in|on|f\u00fcr|de|di)?\s*\p{Lu}[\p{L}&.'-]*){0,8})/gu)) { const nme = q[1].replace(/[.,]$/, '').replace(/\s+(?:Grant|Award)$/, ''); if (nme.length > 2 && (!thanks || /\b(?:Foundation|Trust|Council|Commission|Ministry|Fund|Stiftung|Endowment)\b/.test(nme)) && !/^(?:The|This|We|Grant|Award|Project|No|Number|January|February|March|April|May|June|July|August|September|October|November|December|PI|Dr|Prof)\b/.test(nme)) fund.names.push(nme); }
        fund.grants.push(...[...t.matchAll(/\b(?:grant|award|project|agreement|no\.?|number|ref\.?|#)\s*(?:no\.?|number|agreement|ref\.?|#|:)?\s*:?\s*([A-Z]{0,8}[-/ ]?\d[\w/.-]{3,24})/gi)].map(x => x[1]).filter(x => !/^(?:19|20)\d\d$/.test(x)));
      }
      fund.occ ||= occ(p, a + m.index, a + m.index + m[0].length, 30);
    }
    if (fund.state !== 'none_found' && fund.occ && !['funding', 'ack'].includes(p.cat)) break;
  }
  fund.names = uniq(fund.names).slice(0, 8); fund.grants = uniq(fund.grants).slice(0, 8);
  const roleM = all.map(p => [p, /\b(?:(?:funder|sponsor|funding (?:body|source|agency|agencies|organi[sz]ation))s?\s+(?:had|has|have|played|took|did)\s+[^.]{0,80}(?:role|part|influence|involve|input)|(?:trust|fund|foundation|council|commission|ministry|agency|which|who|that|university|department|they|it)\s+(?:had|has|have|played|plays|took)\s+no\s+(?:role|part|say|influence|input|involvement)\b|(?:which|who) did not see (?:this|the) \p{L}+ before|role of the (?:funder|sponsor|funding))/iu.exec(p.text)]).find(x => x[1] && (/\b(?:funder|sponsor|funding)/i.test(x[1][0]) || ['funding', 'ack'].includes(x[0].cat) || /\b(?:funded|funding|grant|financ\w+|paid for)\b/i.test(x[0].text.slice(Math.max(0, x[1].index - 200), x[1].index + 120)))); if (roleM) fund.role = occ(roleM[0], roleM[1].index, roleM[1].index + roleM[1][0].length);
  const coiM = doc.by('coi')[0] ? occ(doc.by('coi')[0], 0, 120) : (() => { for (const p of all) { const m = /\b(?:conflicts? of interests?|competing interests?|conflicting interests?|declaration of interests?|nothing to (?:declare|disclose)|no (?:known )?(?:competing|conflicting))\b/i.exec(p.text); if (m) return occ(p, m.index, m.index + m[0].length); } return null; })();
  const contribM = doc.by('contrib')[0] ? occ(doc.by('contrib')[0], 0, 120) : (() => { for (const p of all) { const m = /\b(?:CRediT|author contributions?|conceptuali[sz]ation[,:;]|(?:both|all) authors contributed|contributed equally)\b/.exec(p.text); if (m) return occ(p, m.index, m.index + m[0].length); } return null; })();
  stats.funding = { state: fund.state, names: fund.names, grants: fund.grants, evidence: fund.occ, role: fund.role, coi: coiM, contrib: contribM };
  if (fund.state === 'none_found') add('FUND-01', 'B', { occ: [], gap: 'No statement about funding was found, not even "no funding was received".', verify: 'Search for "fund", "grant", "support" and "acknowledg".' });
  else if (fund.state === 'named' && !fund.role) add('FUND-04', 'C', { occ: [fund.occ], gap: `The paper names support${fund.names.length ? ` from ${fund.names.slice(0, 3).join(', ')}` : ''}, and does not say what role the funder had in the design, the analysis or the decision to publish.`, verify: 'Read the funding note and the methods for a sentence about the funder\'s role.' });
  if (!coiM) add('COI-01', 'B', { occ: [], gap: 'No statement on conflicts of interest or competing interests was found.', verify: 'Search for "conflict", "competing" and "interest".' });
  if (doc.authors.length >= 2 && !contribM) add('FUND-06', 'C', { occ: [], gap: `The paper has ${doc.authors.length} authors and no statement of who did what.`, verify: 'Search for "contribution" and "CRediT".' });
  // author's own institution as a case
  const shortForms = a => { const w = a.split(/\s+/), out = [a]; const m = a.match(/^(.*?)\b(?:,?\s+)(\p{Lu}[\p{L}]+)$/u); const ac = w.slice(0, -1).filter(x => /^\p{Lu}/u.test(x)).map(x => x[0]).join(''); if (/Institute|Universit/.test(a) && ac.length >= 3) out.push(`${ac} ${w[w.length - 1]}`); const full = w.filter(x => /^\p{Lu}/u.test(x)).map(x => x[0]).join(''); if (full.length >= 4) out.push(full); return uniq(out); };
  for (const a of doc.affiliations.filter(a => /Universit|Institute|College/.test(a) && a.split(' ').length >= 2)) {
    const forms = shortForms(a), r = new RegExp(`(?<![\\p{L}])(?:${forms.map(escRe).join('|')})(?![\\p{L}])`, 'gu'), hits = [];
    for (const p of doc.prose) if (!['methods', 'abstract'].includes(p.cat)) for (const m of p.text.matchAll(r)) { const [s, e] = sentAt(p, m.index), t = p.text.slice(s, e); if (!/\b(?:ethics|approv|IRB|IEC|committee|funded|grant|affiliat|Press)\b/i.test(t)) hits.push(occ(p, m.index, m.index + m[0].length, 24)); }
    if (!hits.length) continue;
    const told = doc.paras.some(p => p.sents.some(([s, e]) => { const t = p.text.slice(s, e); return new RegExp(r.source, 'u').test(t) && /\b(?:I am|I work|I teach|I study|I was|we are|we work|(?:the )?authors? (?:is|are|was|were|works?|teaches|studies|studied)|my (?:own )?(?:institution|university|employer|institute)|our (?:own )?(?:institution|university|institute)|insider|(?:first|second|lead|corresponding) author)\b/i.test(t); }) || /\bmy own (?:institution|university|campus|institute|college)|author(?:'s|s') (?:own )?(?:institution|employer|university|institute)|(?:employed|based|work(?:s|ing)?|teach(?:es)?|enrolled) at the (?:institution|university|institute|college) (?:studied|under study)/i.test(p.text));
    if (!told) add('COI-02', 'B', { occ: hits, key: a, gap: `The author${doc.authors.length > 1 ? 's list' : ' lists'} ${a} as an affiliation, and the paper discusses the same institution. No sentence tells readers this.`, verify: `Search for "${forms[forms.length > 1 ? 1 : 0]}" and for words such as "my own institution" or "positionality".` });
  }

  // ---------- replicability and ethics ----------
  step?.('replicate');
  const grab = (re, ps = all, test) => { for (const p of ps) { const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'); for (const m of p.text.matchAll(g)) { const [a, b] = sentAt(p, m.index), t = p.text.slice(a, b); if (!test || test(t, m, p)) return occ(p, m.index, m.index + m[0].length, 26); } } return null; };
  const notNeg = t => !/\b(?:no|not|without|lack(?:s|ed|ing)?|absence of|neither|unavailable)\b[^.]{0,40}$/i.test(t) || true;
  const MON = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\\.?', ppl = design.people, q = design.interviews || design.ethno;
  const repos = packs.flatMap(p => p.persistent_repositories || []).concat(['osf.io', 'zenodo', 'dataverse', 'figshare', 'dryad', 'icpsr', 'ukdataservice', 'qdr', 'github.com', 'openicpsr', 'harvard dataverse']);
  const repoRe = new RegExp(uniq(repos).map(escRe).join('|'), 'i');
  const item = (id, name, needed, found, partial, help) => ({ id, name, needed, state: !needed && !found ? 'na' : found ? 'yes' : partial ? 'partial' : 'no', evidence: found || partial || null, help });
  const appendixHas = re => doc.paras.some(p => p.cat === 'appendix' && re.test(p.text)) || doc.sections.some(s => s.cat === 'appendix' && re.test(s.title));
  const ownMat = t => !N.QUOTED.test(t) || /\b(?:we|our|this study|I )\b/i.test(t);
  const dataOwn = [...doc.by('data'), ...all];
  const ON_REQ = /\b(?:available|provided|shared|obtained|accessible)\b[^.]{0,60}\b(?:on|upon|by|at)\s+(?:reasonable\s+|written\s+)?request|\b(?:share|provide|send) the (?:data|dataset|transcripts) (?:if asked|when asked|to anyone who asks)|\bcontact (?:the )?(?:corresponding )?authors? for (?:the |access to (?:the )?)?data|\bdata(?:set)? (?:is |are )?available from the (?:corresponding |first |lead )?authors?\b/i;
  const WHYNOT = /\b(?:confidential|anonymity|privacy|sensitive|identif|consent|protect|cannot be shared|not (?:be )?(?:publicly )?(?:shared|available|public))/i;
  const ethicsNames = uniq(packs.flatMap(p => [...(p.ethics_body_aliases || []), ...(p.ethics_body_acronyms_case_sensitive || [])]).concat(['IRB', 'IEC', 'REC', 'HREC', 'REB', 'Ethics Committee', 'Ethics Board', 'Institutional Review Board', 'ethics review', 'ethical approval', 'ethics approval', 'ethical clearance', 'ethics clearance', 'Research Ethics', 'Ethikkommission', 'comit\u00ea de \u00e9tica', 'comit\u00e9 de \u00e9tica'])).filter(x => !/^(?:GDPR|DPIA)$/.test(x));
  const ec = new RegExp(`(?<![\\p{L}])(?:${ethicsNames.filter(x => /^[A-Z]{2,5}$/.test(x)).map(escRe).join('|')})(?![\\p{L}])`, 'u'), en = new RegExp(ethicsNames.filter(x => !/^[A-Z]{2,5}$/.test(x)).map(escRe).join('|'), 'i');
  const isEth = t => /\b(?:ethic|approv|review|clear|exempt|protocol|committee|board|reference|ref\b)/i.test(t);
  const ethFull = grab(new RegExp(`${ec.source}|${en.source}`, 'iu'), all, (t, m) => (/^[A-Z]{2,5}$/.test(m[0]) || m[0].length > 5) && isEth(t) && /\b(?:approv|clear|exempt|granted|reference|ref\b|no\.|number|protocol|review(?:ed)? by|waive)/i.test(t) && !/\b(?:no|not|without) [^.]{0,40}(?:approval|clearance|ethic)/i.test(t));
  const ethPart = ethFull ? null : grab(/\b(?:informed consent|(?:verbal|oral|written) consent|consent (?:was|were) (?:obtained|sought|taken|given)|participation was voluntary|anonymi[sz]ed|pseudonym|names (?:were|have been) changed|confidentiality)\b/i, all);
  const ethNone = grab(/\b(?:(?:was|is|were|found it|found)? ?exempt(?:ed)? from (?:ethic\w* |full |formal |further |IRB |board )?review|no (?:formal )?ethic\w* (?:approval|review|clearance)|ethic\w* (?:approval|review|clearance) (?:was|is) not (?:required|sought|needed))\b/i, all);
  const instr = grab(/\b(?:interview (?:guide|schedule|protocol)|questionnaire (?:is|was|items|wording)|survey (?:instrument|questions|items)|question wording|topic guide|discussion guide)\b/i, all, t => /\b(?:appendix|annex|supplement|available|attached|reproduced|online|provided|listed|table|osf|zenodo|deposited|published)\b/i.test(t)) || grab(/\b(?:questions?|protocol|questionnaire|guide|schedule)\b/i, all, (t, m, p) => /\b(?:appendix|annex|supplement)|https?:|osf\.io/i.test(p.text.slice(Math.max(0, m.index - 300), m.index + 500)) && /\b(?:interview|survey|focus group|question|guide|questionnaire)/i.test(t)) || (appendixHas(/\b(?:questionnaire|interview|survey|questions?|guide)\b/i) ? occ(doc.paras.find(p => p.cat === 'appendix') || doc.paras[0], 0, 80) : null);
  const instrP = grab(/\b(?:interview (?:guide|schedule|protocol)|semi-structured (?:guide|questionnaire)|questionnaire|google form|topic guide)\b/i, methods.length ? methods : all);
  const repo = grab(repoRe, dataOwn, t => !/\bretrieved from\b/i.test(t)), code = grab(/\b(?:(?:replication|analysis|analytic|R|Stata|Python|do-?) ?(?:code|scripts?|files?|package)|code (?:is|are|and data|to reproduce))\b/, all, t => /\b(?:available|deposit|repository|github|osf|zenodo|dataverse|replicat|supplement|online)/i.test(t));
  const datesRe = new RegExp(`\\b(?:(?:between|from|during|in|over|since)\\s+)?(?:\\d{1,2}\\s+)?${MON}\\s+(?:\\d{1,2},?\\s+)?(?:\\d{4}\\s*)?(?:to|and|until|through|\\u2013|-)\\s*(?:\\d{1,2}\\s+)?(?:${MON}\\s+)?(?:\\d{1,2},?\\s+)?\\d{4}|\\b(?:in|during|throughout|since|between|from)\\s+(?:(?:early|late|mid-?)\\s+)?(?:${MON}\\s+|(?:the\\s+)?(?:spring|summer|autumn|fall|winter|monsoon)(?:\\s+of)?\\s+)?20\\d{2}(?:\\s*(?:and|to|\\u2013|-)\\s*(?:20)?\\d{2})?`, 'i');
  const COLL = /\b(?:conducted|collected|fieldwork|field work|interview(?:s|ed)?|survey(?:ed)?|carried out|took place|data collection|administered|recruit|observ|visited|circulated|distributed|held|ran|open|gathered|archiv|consult|spent|months|between)\b/i;
  const dates = grab(datesRe, methods.length ? [...methods, ...doc.by('abstract', 'intro', 'data')] : doc.prose, (t, m) => COLL.test(t) && !/\b(?:published|enacted|passed|elected)\b/i.test(t) && !/^\(/.test(m[0]));
  const samp = grab(/\b(?:snowball|purposive|purposeful|convenience|stratified|random(?:ly)?(?: sampl| select| assign)|quota|theoretical sampl|cluster sampl|non-?probability|nationally representative|recruited (?:through|via|from|by|using)|were (?:recruited|selected|chosen|approached)|sampling (?:frame|strategy|method)|inclusion criteria|maximum variation|(?:through|via|from) (?:\p{L}+ )?(?:contacts|networks|acquaintances|word of mouth|gatekeepers)|census of|(?:random|systematic|lottery) draw|draw(?:n|ing)? (?:at random|by lot)|(?:chosen|picked|selected|drawn|sampled) (?:at random|by lot|from (?:the|a|an|its|their) (?:\p{L}+ ){0,3}(?:lists?|registers?|rolls?|directory|records))|every (?:second|third|fourth|fifth|tenth|nth) |all (?:students|members|staff) (?:of|in|at))/iu, methods.length ? [...methods, ...doc.by('abstract')] : doc.prose);
  const reflex = grab(/\b(?:positionality|reflexiv|my (?:own )?position|insider|outsider status|as an? (?:\p{L}+ ){1,4}(?:researcher|scholar|woman|man)|author's position)\b/iu, doc.prose);
  const prereg = grab(/\b(?:pre-?registered|pre-?registration|registered report|PROSPERO|AsPredicted|AEA RCT|ClinicalTrials\.gov|study registration)\b/i, all), plan = grab(/\b(?:pre-?analysis plan|analysis plan|study protocol|review protocol|published protocol)\b/i, all);
  const coding = grab(/\b(?:codebook|coding (?:frame|scheme|tree|manual)|coded (?:by|using|in|the|inductively|deductively|for)|thematic analysis|NVivo|ATLAS\.ti|MAXQDA|inter-?coder|grounded theory|open coding|themes (?:were|emerged))\b/i, all);
  const onReq = grab(ON_REQ, dataOwn), why = grab(WHYNOT, [...doc.by('data'), ...methods, ...doc.by('ethics'), ...all.filter(p => /\bdata\b[^.]{0,80}\b(?:available|shared)/i.test(p.text))], t => /\b(?:data|transcript|recording|interview|dataset|material|response)/i.test(t));
  const ai = grab(/\b(?:ChatGPT|GPT-?[345]\w*|Claude|Gemini|Copilot|large language models?|LLMs?|generative AI|DeepL|Grammarly)\b/, all, t => /\b(?:used|assist|generat|translat|edit|cod(?:e|ing)|transcri|draft|proofread|disclos)/i.test(t) && !N.QUOTED.test(t));
  const empirical = ppl || design.stats || design.review || design.experiment || design.quasi;
  const rep = [
    item('prereg', 'Registered before the study', design.experiment || design.review, prereg, null, 'A public record of the plan, made before the data was seen.'),
    item('plan', 'Protocol or analysis plan', design.experiment || design.review, plan, null, 'A written plan for how the data would be analysed.'),
    item('instrument', 'Questions asked', ppl && (design.survey || design.interviews), instr, instrP, 'The questionnaire or interview guide, so others can see how questions were worded.'),
    item('data', 'Data or codebook', empirical, repo, why || onReq || coding, 'A lasting link to the data or codebook, or a reason why it is closed.'),
    item('code', 'Analysis code', design.stats, code, null, 'The commands used for the statistics.'),
    item('dates', 'Dates of data collection', ppl, dates, null, 'When the survey, interviews or fieldwork took place.'),
    item('sampling', 'How people were chosen', ppl, samp, null, 'Who could take part, and how they were found.'),
    item('ethics', 'Ethics approval', ppl, ethFull || ethNone, ethPart, 'The ethics body and reference, or a stated exemption.'),
    item('reflexivity', 'Author\'s own position', ppl && q, reflex, null, 'How the author\'s background may have shaped the work.'),
    item('coding', 'How material was analysed', ppl && q, coding, null, 'How interviews or notes were coded into themes.'),
    item('ai', 'Use of AI tools', false, ai, null, 'If AI helped with coding, translation or writing, how. Shown only when the paper mentions it.')
  ];
  stats.rep = rep; stats.design = design; stats.hasData = empirical;
  const gaps = rep.filter(r => ['instrument', 'data', 'code', 'dates', 'sampling', 'prereg'].includes(r.id) && r.needed && (r.state === 'no' || (r.id === 'instrument' && r.state === 'partial')) && !(r.id === 'prereg' && design.review && plan));
  const core = gaps.filter(g => ['dates', 'sampling', 'data', 'code'].includes(g.id) || g.state === 'no');
  if (gaps.length >= 2 || core.length) add('REP-01', gaps.length >= 2 ? 'B' : 'C', { occ: sample.main ? [occ(sample.main.p, sample.main.s, sample.main.e, 24)] : methods[0] ? [occ(methods[0], 0, 80, 20)] : [], key: 'rep', title: `Missing from the paper: ${gaps.map(g => g.name.toLowerCase()).join(', ')}`, gap: `For ${/^[aeiou]/i.test(design.kind) ? 'an' : 'a'} ${design.kind.toLowerCase()}, readers would expect these and they were not found: ${gaps.map(g => g.name.toLowerCase()).join('; ')}.`, standard: `Guide for this type of study: ${design.guide}. ${RULES['REP-01'].standard}`, verify: 'Read the methods section and any appendix. Search for "questionnaire", "appendix", "OSF" and month names.', items: gaps.map(g => g.id) });
  if (onReq && !repo && !why) add('REP-02', 'B', { occ: [onReq], gap: 'The data is offered only on request, with no link and no reason for keeping it closed.', verify: 'Read the data statement, and look for a repository link or a privacy reason.' });
  if (ppl && !ethFull && !ethNone) add('ETH-01', 'B', { occ: ethPart ? [ethPart] : sample.main ? [occ(sample.main.p, sample.main.s, sample.main.e, 20)] : [], key: 'eth', gap: ethPart ? 'The paper mentions consent or anonymity, and names no ethics body, approval number or exemption.' : 'The study collected data from people, and names no ethics body, approval number, exemption or consent.', verify: 'Search for "ethic", "IRB", "IEC", "committee" and "consent".' });

  // ---------- reach of the claims ----------
  step?.('reach');
  const phr = uniq(packs.flatMap(p => [...(p.scope_leaping_phrases || []), ...(p.scope_leaping_phrases_weak || [])])).filter(x => !/^(?:globally|inherently|uniformly)$/i.test(x));
  const people = '(?:Indians?|women|men|students|youth|young people|Muslims|Hindus|Dalits|Christians|Adivasis|citizens|societies|communities|institutions|universities|campuses|cultures|humans|families|voters|workers|migrants|Americans|Europeans|Africans|teenagers|children|countries|schools|towns|villages|cities|hostels)';
  const LEAP = new RegExp(`\\b(?:${phr.map(escRe).concat(['nationwide', 'nation-?wide', 'worldwide', 'around the world', 'across the (?:country|nation|world|globe|subcontinent)', 'across India', 'throughout (?:the country|India|the world)', 'every (?:segment|section|stratum|walk of life|household|farmer|worker|voter|woman|man|child|family|corner|campus|community|student|region|society|institution|citizen|Indian|university|college|school|village|town|city|hostel|district|state|workplace|part of (?:the country|India|society))', 'every \\p{Ll}+ (?:in|across) (?:India|the (?:country|nation|world))', 'almost always', 'without exception', 'invariably', 'universal(?:ly)?', 'everywhere', 'in all (?:societies|cases|contexts|countries)', 'the entire (?:nation|country|community|population|society)', `all (?:\\p{L}+ )?${people}`, 'pan-?Indian?', 'the whole (?:country|nation|of (?:India|society))']).join('|')})(?![\\p{L}])`, 'iu');
  const SAMPLING = /\b(?:recruit|sampled?\b|sampling|respondents? (?:were|came|from)|participants? (?:were|came|from)|interviewed|surveyed|distributed|circulated|collected|universities across|drawn from|responses from|data from|study sites?|selected)/i;
  const BOUND = new RegExp(`\\b(?:${uniq(packs.flatMap(p => p.transferability_disclaimers || [])).map(escRe).concat(['(?:can|could|do(?:es)?|may|should|must|is|are|was)\\s?(?:not|n\'t) (?:be )?(?:statistically )?(?:generali[sz]|representative|intended to (?:be representative|generali[sz])|claim to (?:represent|generali[sz])|represent|stand for|speak for|support (?:claims|conclusions))', 'not (?:be )?generali[sz]', 'limits? (?:the )?generali[sz]', 'limited generali[sz]', 'no claim(?:s)? (?:is|are) made (?:about|for|beyond)', '(?:makes?|made) no claims?', 'apply only to', 'applies only to', 'only (?:to|for) (?:the|this|these) (?:\\p{L}+ )?(?:sites?|sample|case|hostels?|schools?|group|participants|people|village|town|city)', 'specific to (?:the|this|these) (?:sites?|sample|case|context)', 'within the (?:two|three|one|single) \\p{L}+ studied', 'caution (?:is needed|against|in generali)']).join('|')})`, 'iu');
  const bounds = []; for (const p of doc.prose.concat(doc.by('limitations').filter(x => x.small))) for (const [a, b] of p.sents) { const m = BOUND.exec(p.text.slice(a, b)); if (m && !N.QUOTED.test(p.text.slice(a, b))) bounds.push(occ(p, a, b, 30)); }
  const leaps = [], mSec = doc.sections.findIndex(s => s.cat === 'methods');
  for (const p of doc.prose) { if (['lit', 'methods', 'intro', 'front2', 'limitations'].includes(p.cat) || (p.cat === 'other' && mSec >= 0 && p.sec < mSec)) continue; for (const [a, b] of p.sents) { const t = p.text.slice(a, b), m = LEAP.exec(t); if (!m) continue;
    const own = /^(?:(?:the|this|our|my) (?:case|study|paper|article|findings?|results?|data|analysis|evidence|survey|interviews)|(?:we|I) (?:find|found|show|conclude|argue))\b/i.test(t), cs = cit.cites.filter(c => inS(c, a, b, p)), after = own && cs.every(c => c.idx > a + m.index && /,? as\b[^,.;]{0,50}$/i.test(p.text.slice(a, c.idx + 1)));
    if (/^every /i.test(m[0]) && /^\s*(?:(?:in|of|from) (?:the|this|our|my|these) (?:sample|study|survey|\p{L}+ (?:studied|visited|surveyed))|(?:we|I|that we|that I)\b|(?:studied|visited|surveyed|sampled|covered)\b)/iu.test(t.slice(m.index + m[0].length))) continue;
    if ((cs.some(c => c.ref) && !after) || N.QUOTED.test(after ? t.slice(0, Math.max(m.index + m[0].length, cs.length ? Math.min(...cs.map(c => c.idx)) - a : t.length)) : t) || SAMPLING.test(t) || /^["']/.test(t) || BOUND.test(t) || /\?\s*$/.test(t) || /\b(?:not|no|nor|cannot|hardly|neither|if|whether|would|should|must|could|need to|ought|asked|seek|may not|future|universal (?:suffrage|health|basic|declaration|credit|design|grammar|coverage|access|franchise|primary)|all (?:students|participants|women|men|children|respondents|workers|schools|citizens) (?:who|in the|were|at the|in this))\b/i.test(t)) continue;
    leaps.push({ ...occ(p, a + m.index, a + m.index + m[0].length, 28), phrase: m[0], cat: p.cat }); } }
  const siteTxt = mtext + '\n' + abs, oneSite = /\b(?:one|a single|single|only one)\s+(?:[\p{L}-]+\s+){0,2}?(?:district|campus|college|university|village|city|town|school|hostel|hospital|ward|neighbou?rhood|slum|factory|block|parish|municipality)\b/iu.exec(siteTxt)?.[0] || null;
  const small = ((design.prob ? n && n < 150 : n ? n < 1000 : ppl) || !!oneSite && (ppl || !!n)) && !design.review; stats.reach = { leaps, bounds, small };
  const samTxt = (n ? `a ${design.nonprob ? design.nonprob + ' ' : ''}sample of ${fmt(n)}${sample.main.unit && !/^interview/.test(sample.main.unit) ? ' ' + sample.main.unit : ''}` : sample.interview ? `${sample.interview.n} interviews` : design.ethno ? 'fieldwork at selected sites' : 'the material studied') + (oneSite ? ` from ${oneSite.toLowerCase().replace(/^(?:only one|single)/, 'one')}` : '');
  if (leaps.length && small && (n || sample.interview || design.people)) {
    add('EXTRAP-01', 'C', { occ: leaps, key: 'leap', gap: `The study rests on ${samTxt}. ${plural(leaps.length, 'sentence makes', 'sentences make')} a much wider claim in the paper's own voice: ${uniq(leaps.map(l => `"${l.phrase}"`)).slice(0, 6).join(', ')}.`, verify: `Search for "${leaps[0].phrase}" and compare the claim with the sample described in the methods.` });
    if (bounds.length) add('ASSUMP-02', 'C', { occ: [bounds[0], ...leaps.slice(0, 4)], key: 'limit', gap: `The paper sets a limit on its own findings${P(bounds[0].page)}. Later wording goes past it: ${uniq(leaps.map(l => `"${l.phrase}"`)).slice(0, 4).join(', ')}.`, verify: 'Read the limit and the later claim side by side, in full.' });
  }
  // denominators
  const sw = (text.match(/\b(?:school|pupil|classroom|grade (?:six|seven|eight|nine|ten|\d))/gi) || []).length, hw = (text.match(/\b(?:universit|college|campus|higher education|postgraduate|undergraduate|PhD|hostel)/gi) || []).length, dens = [];
  for (const p of packs) for (const [id, d] of Object.entries(p.denominators || {})) {
    if (d.usable_as_denominator === false || /sample size/i.test(d.label || '')) continue; const pct = /%|percent|per cent|share|rate/i.test(d.label || '') || /percent|rate|share/i.test(d.unit || ''); if (pct) continue;
    for (const k of ['total_enrollment', 'fallback_global_reference_enrollment', 'population', 'total_population', 'adult_population', 'households', 'value', 'registered_institutions', 'institutions']) if (typeof d[k] === 'number' && d[k] > 1) dens.push({ id: id + ':' + k, pack: p.pack_id, iso: p.iso_scope || 'GLOBAL', label: d.label || id, period: d.reference_period || '', kind: /instit/.test(k) ? 'institutions' : /household/i.test(k + d.label) ? 'households' : /school enrol/i.test(d.label) ? 'pupils' : /elector|voting/i.test(d.label) ? 'voters' : /enrol/.test(k) ? 'students' : d.kind || 'people', value: d[k], url: d.source_url || '', approx: !!d.is_approximate_placeholder });
  }
  const dk = new Set(); for (let i = dens.length - 1; i >= 0; i--) { const q = dens[i].label + dens[i].value; if (dk.has(q)) dens.splice(i, 1); else dk.add(q); }
  stats.denominators = dens; const stu = dens.filter(d => d.kind === 'students'), best = sw > hw && sw >= 6 ? dens.find(d => d.kind === 'pupils') : hw >= 6 ? stu.find(d => d.iso !== 'GLOBAL') || stu[0] : dens.find(d => d.kind === 'people');
  stats.universe = best && n ? { ...best, n, ratio: Math.round(best.value / n) } : null;
  // small groups
  if (n && n <= 2000) {
    const tiny = []; for (const g of stats.groups) if (g.kind !== 'multi') g.parts.forEach((x, i) => { const c = g.counts?.[i]; if (c && c <= 5 && x.label && x.label.length > 1) tiny.push({ label: x.label, c, page: g.page, quote: g.quote }); });
    stats.tiny = tiny;
    const STOP = /^(?:did|not|no|yes|maybe|other|others|unsure|uncertain|unemployed|rural|urban|semi|strict|strictly|never|were|female|male|prefer|missing|undecided|some|neither|only|from|were|states?)\b/i;
    for (const t of tiny) { const w = t.label.match(/\p{Lu}[\p{L}-]{2,}(?:\s\p{Lu}[\p{L}-]+)?/u)?.[0] || (/^[A-Z]{2,4}$/.test(t.label) ? t.label : null) || t.label.split(' ').sort((a, b) => b.length - a.length)[0]; if (!w || w.length < 2 || STOP.test(w)) continue;
      const re = new RegExp(`(?<![\\p{L}])${escRe(w.replace(/s$/, ''))}s?(?![\\p{L}])`, 'u'), hits = [];
      for (const p of [...doc.by('abstract'), ...doc.by('discussion'), ...doc.closing]) for (const [a, b] of p.sents) { const s = p.text.slice(a, b), m = re.exec(s); if (m && /\b(?:often|generally|typically|tend|always|largely|mostly|experience|feel|face|are|suffer|remain|conform|students|women|men|people|communit)/i.test(s) && !cit.cites.some(c => inS(c, a, b, p)) && !/\d/.test(s)) hits.push(occ(p, a + m.index, a + m.index + m[0].length, 28)); }
      if (hits.length) add('EXTRAP-02', 'C', { occ: [...hits.slice(0, 3), { page: t.page, quote: t.quote }], key: 'tiny' + w, title: `General statement about a group of ${t.c}`, gap: `The sample has ${plural(t.c, 'person', 'people')} in the group "${t.label}". The paper then makes a general statement about that group.`, verify: `Search for "${w}" and compare the count with the general statement.` });
    }
  }
  // ---------- contrary results ----------
  step?.('contrary');
  const THEORY = new RegExp(`\\b(?:internali[sz]|habitus|false consciousness|hidden transcripts?|hegemon\\w*|docil\\w*|disciplin(?:ary|ing) power|biopower|biopolitic\\w*|naturali[sz]ed|normali[sz]ed|interpellat\\w*|symbolic violence|covert resistance|everyday resistance|power (?:operat|work)\\w*|complicit|ideolog\\w*|misrecogni\\w*|self-?censor\\w*|silent|silence|silenc(?:ed|ing))`, 'iu');
  // theorists: a capital, the whole word, and never "-ist" or "-ism"; names that are also plain words do not count at the start of a sentence
  const THEORIST = new RegExp(`(?<![\\p{L}])(?:${uniq((canon?.works || []).map(w => escRe(String(w.author).split(',')[0].trim()))).join('|') || 'Foucault'})(?:'s?)?(?![\\p{L}-])`, 'gu'), COMMON = /^(?:Said|Guest|Mill|Young|Hall|Marshall|Cook|Butler|Price|Rich|Wolf|Brown|White|Black|Small|Long|King|Bell)\b/;
  const theoryIn = u => THEORY.test(u) || [...u.matchAll(THEORIST)].some(m => m.index > 0 || !COMMON.test(m[0]));
  const AGAINST = /(?:\b(?:only|just|merely)\s+(?:\d|a (?:few|minority|small))|\bno (?:unanimous )?consensus|\b(?:did|do|does|had|have|has|were|was|would) not\b|\bnever\b|\bdisagreed?\b|\bdenied\b|\brejected\b|\bminority\b|\b(?:while|although|though|despite|even though|however|yet)\b|\bno (?:problem|restriction|discrimination)|\bsaw (?:it|this|the \p{L}+|regulations?) as)/iu, RESP = /\b(?:respondents?|participants?|students?|interviewees?|informants?|interlocutors?|per cent|percent|women|men|residents?|one|others|some|many|most|majority)\b|\d\s?%/i;
  const TURN = /\b(?:should not be (?:mis)?(?:interpreted|read|taken|understood|mistaken)|can be (?:read|understood|interpreted|seen) as|reflects?|reveals?|suggests?|indicates?|points to|shows? how|this is (?:not|an? )|rather|instead|in fact|testif|illustrates?|demonstrates?|speaks to|evidence of|does not mean|is itself|explains?)\b/i;
  const HARD = /\b(?:only|just|merely)\s+(?:\d|a (?:few|minority|small))|\bno (?:unanimous )?consensus|\b(?:respondents?|participants?|students?|interviewees?|they|who|majority|most|many|\d+%)\s+(?:\p{L}+\s+)?(?:did|do|had|have|were) (?:not|never)\b|\bdisagreed?\b|\bdenied\b|\brejected\b|\bminority\b|\bhad never\b|\bsaw (?:it|this|the \p{L}+) as/iu;
  const contra = [];
  for (const p of doc.findings.filter(p => !p.small)) for (let i = 0; i < p.sents.length; i++) { const [a, b] = p.sents[i], t = p.text.slice(a, b); if (!AGAINST.test(t) || !RESP.test(t) || cit.cites.some(c => inS(c, a, b, p) && c.ref) || (!HARD.test(t) && !/\d\s?%|per cent|\d+ (?:of|out of)|\b(?:respondents?|interviewees?)\b|\b(?:some|most|many|few) (?:students|participants|women|men|people)\b.*\b(?:considered|saw|viewed|felt that|said|did not)\b/i.test(t))) continue;
    for (let j = i; j <= Math.min(i + 3, p.sents.length - 1); j++) { const u = p.text.slice(...p.sents[j]); if ((j > i || HARD.test(t)) && theoryIn(u) && TURN.test(u)) { contra.push({ result: occ(p, a, b, 28), theory: occ(p, p.sents[j][0], p.sents[j][1], 28) }); i = j; break; } } }
  stats.contra = contra;
  if (contra.length) add('ASSUMP-01', 'C', { occ: contra.slice(0, 5).flatMap(c => c.result.quote === c.theory.quote ? [c.result] : [c.result, c.theory]), key: 'contra', gap: `${contra.length === 1 ? 'Once' : contra.length === 2 ? 'Twice' : contra.length + ' times'}, a result that cuts against the argument is followed by a theory that turns it into support.`, verify: 'Read each pair. Ask what answer from the respondents would have counted against the argument, and whether they were asked why.' });
  // ---------- cause ----------
  step?.('cause');
  const CAUSE = /\b(?:caus(?:es|ed)|(?<!\b(?:the|a|an|of|this|one|root|no|and|or)\s)cause(?!\s+of\b|d|s)|leads? to|led to|results? in|resulted in|drives|produces|produced by|determines|proves|proved that|brings about|is responsible for|are responsible for|ha(?:s|ve) (?:increased|reduced|eroded|destroyed|transformed|ended|replaced)|(?:increases?|reduces?|improves?|lowers?|raises?|raised|destroys?|erodes?|boosts?) (?:\p{L}+ )?(?:scores?|mood|stress|fear|trust|memory|health|attendance|performance|conversation|confidence|income|violence|learning|outcomes?|anxiety|happiness|participation|walking)|(?:made|makes?|making) (?:\p{L}+ ){1,2}(?:more|less|withdrawn|afraid|anxious|walk|feel|stop)|(?:is|are) the reason (?:why|that|for)|the (?:effect|impact) of .{3,60} (?:is|was))\b/iu, causal = [];
  if (!design.causal && empirical) for (const p of doc.paras.filter(p => ['abstract', 'results', 'discussion', 'conclusion'].includes(p.cat) && !p.small)) for (const [a, b] of p.sents) { const t = p.text.slice(a, b), m = CAUSE.exec(t); if (m && !cit.cites.some(c => inS(c, a, b, p)) && !N.QUOTED.test(t) && !/\b(?:may|might|could|can|whether|if|perhaps|possibly|not|cannot|does not|believe|felt|said|told|argued|perceiv|according|suggest|asked|correlat|associat)\b/i.test(t) && !/^["']/.test(t)) causal.push({ ...occ(p, a + m.index, a + m.index + m[0].length, 28), cat: p.cat }); }
  stats.causal = causal;
  const noCause = []; for (const p of doc.prose.concat(doc.by('limitations').filter(x => x.small))) for (const [a, b] of p.sents) if (/\b(?:can(?:not|'t| not)|do(?:es)? not|unable to|not possible to|impossible to|not able to|no)\b[^.;]{0,50}\b(?:caus(?:e|al|ality|ation)\b|causal (?:claims?|inference|effects?|link))/i.test(p.text.slice(a, b)) && !N.QUOTED.test(p.text.slice(a, b))) noCause.push(occ(p, a, b, 30));
  const late = causal.filter(o => o.cat === 'conclusion' || o.cat === 'abstract');
  if (noCause.length && late.length) add('ASSUMP-02', 'C', { occ: [noCause[0], ...late.slice(0, 4)], key: 'cause', gap: `The paper says it cannot show cause${P(noCause[0].page)}. Its ${late[0].cat} then uses the language of cause in ${plural(late.length, 'sentence', 'sentences')}.`, verify: 'Read the limit and the later claim side by side, in full.' });
  if (causal.length >= 2 || (causal.length === 1 && /\b(?:causes?|caused|leads? to|led to|results? in|proves?)\b/i.test(causal[0].quote))) add('CAUSAL-01', 'C', { occ: causal, key: 'cause', gap: `${causal.length === 1 ? 'One sentence says' : causal.length + ' sentences say'} that one thing causes another. The design (${design.kind.toLowerCase()}) can show a link, and cannot by itself show a cause.`, verify: 'For each sentence, ask what else could explain the link and whether the paper rules it out.' });

  // ---------- framing ----------
  step?.('words');
  const DEF = [['authoritarian'], ['fascis'], ['hegemon'], ['neoliberal', 'neo-liberal'], ['majoritarian'], ['brahmanical', 'brahminical', 'brahmanism'], ['hindutva'], ['hindu nationalis'], ['marxis'], ['communis'], ['maois', 'naxal'], ['islamis'], ['zionis'], ['biopolitic', 'bio-politic'], ['colonial', 'coloniality', 'decolonial'], ['anti-national', 'antinational'], ['populis'], ['subaltern'], ['patriarch'], ['islamophob'], ['jihad'], ['appeasement'], ['urban naxal'], ['woke'], ['cultural marxis'], ['leftist', 'radical left'], ['elitis'], ['supremacis'], ['genocid'], ['apartheid'], ['indoctrinat'], ['propaganda'], ['extremis'], ['radicali'], ['globalis'], ['imperialis'], ['oppress'], ['upper-caste', 'savarna', 'upper caste'], ['purity'], ['state violence'], ['epistemic violence'], ['intersectional'], ['resilien'], ['empower'], ['moral panic'], ['pseudo-secular'], ['welfare dependen'], ['illegal immigra'], ['free market'], ['technocra'], ['securiti'], ['hydropolitic'], ['gastronationalis'], ['gastro-politic']];
  const LN = { 'authoritarian': 'authoritarian', fascis: 'fascism', hegemon: 'hegemony', neoliberal: 'neoliberal', biopolitic: 'biopolitics', populis: 'populism', patriarch: 'patriarchy', islamophob: 'Islamophobia', 'cultural marxis': 'cultural Marxism', elitis: 'elitism', supremacis: 'supremacism', genocid: 'genocide', indoctrinat: 'indoctrination', extremis: 'extremism', radicali: 'radicalisation', globalis: 'globalism', imperialis: 'imperialism', oppress: 'oppression', resilien: 'resilience', empower: 'empowerment', 'welfare dependen': 'welfare dependency', 'illegal immigra': 'illegal immigration', technocra: 'technocracy', securiti: 'securitisation', intersectional: 'intersectionality', brahmanical: 'brahmanical', hydropolitic: 'hydropolitics', gastronationalis: 'gastronationalism', 'gastro-politic': 'gastro-politics', hindutva: 'Hindutva', 'hindu nationalis': 'Hindu nationalism', marxis: 'Marxism', communis: 'communism', maois: 'Maoism', islamis: 'Islamism', zionis: 'Zionism' };
  const extra = uniq(packs.flatMap(p => p.framing_terms || [])).map(x => [String(x).toLowerCase()]);
  const CUE = /\b(?:defin(?:e|ed|es|ition)|refers? to|referred to|understood (?:here )?as|conceptuali[sz]ed|operationali[sz]|I use|we use|is used (?:here )?(?:to|as)|used here|by which|by this I mean|by this we mean|I mean|we mean|means? (?:that|the|a)|denotes?|the term|the concept of|the notion of|describes? (?:a|the|an)|characteri[sz]ed by|that is,|i\.e\.|, or |a form of|an? (?:ideology|theory|concept|regime|system|set) (?:of|that|in which|which)|following \p{Lu}|drawing on \p{Lu}|in \p{Lu}\p{Ll}+'s sense)\b/iu;
  const secOrder = ['abstract', 'intro', 'lit', 'methods', 'results', 'discussion', 'conclusion', 'other']; stats.terms = [];
  // the paper's own one-word keywords count as its key ideas, whatever the topic
  const ownKeys = doc.keywords.filter(k => /^\p{L}[\p{L}-]{4,}$/u.test(k.trim()) && !/^\p{Lu}\p{Ll}+(?:a|i|pur|bad|garh|desh|land)$/u.test(k) && !/method|interview|survey|ethnograph|analysis|qualitative|quantitative/i.test(k)).map(k => [k.trim()]).filter(k => !DEF.concat(extra).some(f => f.some(x => x.toLowerCase().startsWith(k[0].toLowerCase().slice(0, 6)))));
  for (const forms of DEF.concat(extra, ownKeys)) {
    const g = new RegExp(`(?<![\\p{L}])(?:${forms.map(f => escRe(f).replace(/\\?-/g, '[- ]?')).join('|')})[\\p{L}]*`, 'giu'); const hits = [];
    for (const p of doc.prose) for (const m of p.text.matchAll(g)) hits.push({ p, i: m.index, l: m[0].length });
    if (!hits.length || (ownKeys.includes(forms) && hits.length < 4)) continue;
    let def = null; for (const h of hits.slice(0, 5)) { const si = h.p.sents.findIndex(([a, b]) => h.i >= a && h.i < b); for (const k of [si, si + 1]) { const s = h.p.sents[k]; if (!s || def) continue; const t = h.p.text.slice(...s), c = CUE.exec(t); if (c && (k > si || Math.abs(c.index - (h.i - s[0])) < 130)) def = occ(h.p, h.i, Math.min(s[1], h.i + 160), 28); } }
    const sec = {}; for (const h of hits) { const c = secOrder.includes(h.p.cat) ? h.p.cat : 'other'; sec[c] = (sec[c] || 0) + 1; }
    stats.terms.push({ term: LN[forms[0]] || forms[0], forms, total: hits.length, per1000: round(hits.length / Math.max(1, words) * 1000, 2), defined: !!def, definition: def, pages: uniq(hits.map(h => doc.pageOf(h.p, h.i)).filter(x => x != null)), sections: sec, first: occ(hits[0].p, hits[0].i, hits[0].i + hits[0].l, 26), examples: hits.slice(0, 4).map(h => occ(h.p, h.i, h.i + h.l, 22)) });
  }
  stats.terms.sort((a, b) => b.total - a.total || (a.term < b.term ? -1 : 1));
  const judge = new Set(['authoritarian', 'fascism', 'hegemony', 'neoliberal', 'majoritarian', 'brahmanical', 'Hindutva', 'Hindu nationalism', 'Marxism', 'communism', 'Maoism', 'Islamism', 'Zionism', 'biopolitics', 'anti-national', 'populism', 'Islamophobia', 'jihad', 'appeasement', 'urban naxal', 'woke', 'cultural Marxism', 'leftist', 'supremacism', 'genocide', 'apartheid', 'indoctrination', 'propaganda', 'extremism', 'globalism', 'imperialism', 'oppression', 'upper-caste', 'patriarchy', 'subaltern', 'securitisation', 'state violence', 'epistemic violence']);
  const und = stats.terms.filter(t => !t.defined && judge.has(t.term) && t.total >= (words > 4000 ? 5 : 3));
  if (und.length) add('FRAME-01', 'C', { occ: und.slice(0, 8).map(t => t.first), key: 'terms', gap: `${und.map(t => `"${t.term}" (${t.total} uses)`).slice(0, 8).join(', ')}: no definition was found near the first uses.`, verify: `Search for "${und[0].forms[0]}" and read the first few uses. Is there a sentence that says what counts and what does not?`, items: und.map(t => t.term) });
  if (doc.keywords.length && doc.findings.length) {
    const ft = ' ' + deaccent(doc.findings.map(p => p.text).join(' ')).toLowerCase() + ' ', bt = ' ' + deaccent(doc.prose.filter(p => !['abstract'].includes(p.cat)).map(p => p.text).join(' ')).toLowerCase(); const METH = /method|review|interview|survey|ethnograph|analysis|qualitative|quantitative|case study|theory|india|states|kingdom|europe|africa|asia|america|policy|research/i;
    stats.keywords = doc.keywords.map(k => { const w = deaccent(k).toLowerCase().split(/[^a-z]+/).filter(x => x.length > 3 && !/^(?:with|from|this|that|and)$/.test(x)).map(x => x.length > 6 ? x.slice(0, Math.max(5, x.length - 3)) : x.replace(/s$/, '')); const inn = t => w.length ? w.every(x => t.includes(x)) : t.includes(k.toLowerCase()); const cnt = w.length ? (ft.match(new RegExp(escRe(w.sort((a, b) => b.length - a.length)[0]), 'g')) || []).length : 0; return { keyword: k, findings: inn(ft), body: inn(bt), count: inn(ft) ? cnt : 0, skip: METH.test(k) || /^\p{Lu}\p{Ll}+$/u.test(k) && /(?:a|i|pur|bad|garh|desh|land)$/.test(k) }; });
    const mk = stats.keywords.filter(k => !k.findings && !k.skip), kp = doc.by('keywords')[0];
    if (mk.length && ft.length > 1500) add('FRAME-02', 'C', { occ: [occ(kp, 0, kp.text.length, 30)], key: 'kw', gap: `${mk.map(k => `"${k.keyword}"`).join(', ')} ${mk.length === 1 ? 'is a keyword' : 'are keywords'}, and the findings and discussion never use ${mk.length === 1 ? 'it' : 'them'}.`, verify: `Search for "${mk[0].keyword}" and see which sections it appears in.`, items: mk.map(k => k.keyword) });
  } else stats.keywords = doc.keywords.map(k => ({ keyword: k, findings: null }));
  for (const g of packs.flatMap(p => (p.taxonomy_guards || []).map(x => ({ ...x, pack: p.pack_id })))) {
    const opts = g.match_terms?.length === 2 ? g.match_terms : (g.pair || []).map(s => String(s).split('/').map(x => x.trim()).filter(x => x.length > 2)); if (opts.length !== 2) continue;
    const r = opts.map(o => new RegExp(`(?<![\\p{L}])(?:${o.map(x => escRe(x).replace(/\\?[ -]/g, '[ -]')).join('|')})(?![\\p{L}])`, 'iu')), generic = /^(?:general|unreserved)$/i;
    const gOcc = []; let gW = null;
    for (const p of doc.prose) for (const [a, b] of p.sents) { const t = p.text.slice(a, b), m = r[0].exec(t), q2 = r[1].exec(t); if (!m || !q2 || /\b(?:distinct|differ|unlike|not|versus|rather than|whereas|as opposed|separate|distinguish|neither)\b/i.test(t)) continue; if (Math.abs(m.index - q2.index) > 60) continue; if (generic.test(m[0]) && !/categor|reserv|caste/i.test(t)) continue; gW ||= [m[0], q2[0]]; gOcc.push(occ(p, a + Math.min(m.index, q2.index), a + Math.max(m.index + m[0].length, q2.index + q2[0].length), 28)); }
    if (gOcc.length) add('CONST-01', 'C', { occ: gOcc, key: g.id || String(g.pair), gap: `"${gW[0]}" and "${gW[1]}" appear together with no word that separates them. ${g.note || ''}`.trim(), verify: 'Read the sentence and check whether the paper explains the difference anywhere.', source: { label: g.pack, url: g.verification?.sources?.[0]?.url } });
  }
  stats.sample = sample.main ? { n, unit: sample.main.unit, ...occ(sample.main.p, sample.main.s, sample.main.e, 24) } : null; stats.interviews = sample.interview ? { n: sample.interview.n, ...occ(sample.interview.p, sample.interview.s, sample.interview.e, 22) } : null;

  // ---------- questions for a specialist ----------
  const Q = [];
  for (const c of stats.canon.filter(c => c.bridge && c.cites)) Q.push({ about: c.label, q: c.bridge });
  if (stats.ledger.some(l => ['news', 'wire', 'opinion'].includes(l.cls) && l.claim)) Q.push({ about: 'News sources', q: 'Open each cited article. Does it say what the sentence says it says, including any denial or correction it reports?' });
  if (ppl && n) Q.push({ about: 'Sample', q: `Who is missing from these ${fmt(n)} ${sample.main?.unit && PEOPLEISH(sample.main.unit) ? sample.main.unit : 'people'}, and would they have answered differently?` });
  if (q && ppl) Q.push({ about: 'Interviews', q: 'Could anyone be recognised from the details given about them, such as role, caste, place and department together?' });
  if (/[\u0900-\u0dff\u0600-\u06ff]/.test(doc.mainText) || /\b(?:translat|hindi|bengali|tamil|urdu|marathi|vernacular)\w*/i.test(text)) Q.push({ about: 'Language', q: 'Were quotations translated? If so, by whom, and is the original wording given?' });
  if (design.archive) Q.push({ about: 'Archives', q: 'Are the file numbers and dates enough for another reader to call up the same documents?' });
  Q.push({ about: 'Argument', q: 'What evidence would show that the main argument is wrong? Did the study look for it?' });
  stats.questions = Q.slice(0, 9);
  return { findings: F, stats };
}
const PEOPLEISH = u => !/interview|response|article|case|document/.test(u);
