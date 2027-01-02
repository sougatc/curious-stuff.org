// PaperAudit engine entry point. Same paper + same rules = same result, whatever the day, device or file name.
import { buildDocument, textToPages } from './document.js';
import { parseReferences, parseCitations, matchCitations } from './refs.js';
import { runRules } from './rules.js';
import { readNotes } from './notes.js';
import { RULES, DIMENSIONS } from './catalogue.js';
import { detectLanguage, scopeOf, allowed, limitStats, WORDS } from './lang.js';
import { setWords } from './lang/words.js';
import { sha256, sha256Bytes, stableJson, uniq, escRe } from './text.js';

export const ENGINE_VERSION = '0.1.0';
export const MIN_CHARS = 200, MIN_CONFIDENCE = 75;

export class PaperError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

// A country pack switches on only for strong signs of that country, never for one ambiguous short form.
export function detectPacks(doc, packs) {
  const text = doc.mainText, on = [];
  for (const p of packs) {
    if (/^global/.test(p.pack_id)) { on.push(p.pack_id); continue; }
    let score = 0; const seen = [];
    for (const m of p.auto_detect_markers || []) {
      const w = String(m), up = w.length <= 6 && !/\s|\./.test(w) && !/^(?:india|dalit|celex)$/i.test(w);
      const re = new RegExp(`(?<![\\p{L}\\d])${escRe(up ? w.toUpperCase() : w)}(?:n)?(?![\\p{L}\\d])`, up ? 'gu' : 'giu'), c = (text.match(re) || []).length;
      if (c) { score += up || (/^directive$/i.test(w) && !/\bDirective \(?(?:EU\) )?\d{2,4}\/\d+/.test(text)) ? 1 : Math.min(c, 4); seen.push(w); }
    }
    if (score >= 3 && seen.length >= 1) on.push(p.pack_id);
  }
  return on.sort();
}

function parserGate(doc, refs, match) {
  const why = []; let c = 0;
  const pdf = doc.kind === 'pdf';
  const txt = !pdf || doc.charsPerPage >= 900 ? 30 : Math.round(30 * Math.max(0, doc.charsPerPage - MIN_CHARS) / 700); c += txt; if (txt < 20) why.push('Little text could be read from each page.');
  const r = refs.list.length >= 2 && refs.quality >= 0.5 ? Math.round(30 * Math.min(1, refs.quality / 0.9)) : 0; c += r; if (!r) why.push('No reference list could be read, so references need a manual check.');
  const has = ['abstract', 'intro', 'methods', 'conclusion'].filter(x => doc.sections.some(s => s.cat === x)).length + (doc.sections.some(s => ['results', 'discussion'].includes(s.cat)) || doc.sections.filter(s => s.cat === 'other').length >= 2 ? 1 : 0);
  const s = Math.round(25 * Math.min(1, has / 4)); c += s; if (has < 3) why.push('Few of the usual section headings were found.');
  const g = doc.parserInput.bad < 0.002 && doc.parserInput.alpha > 0.72 ? 15 : doc.parserInput.bad < 0.02 && doc.parserInput.alpha > 0.6 ? 7 : 0; c += g; if (g < 15) why.push('Some characters could not be read.');
  const fm = (doc.mainText.match(/\bibid\b|\bop\. ?cit\b/gi) || []).length;
  return { score: c, tierA: c >= MIN_CONFIDENCE, notes: why, footnotes: !refs.list.length && (fm > 1 || (doc.mainText.match(/\[\^\d|\p{Ll}[.,]\d{1,2}(?=\s+\p{Lu}|$)/gu) || []).length > 3) };
}

// the order of the steps, for a progress display. opts.onStep gets { step, label, n, of, facts } as each one really starts
export const STEPS = [['layout', 'Finding the title, headings and paragraphs'], ['match', 'Matching citations with the reference list'], ['sums', 'Adding up the numbers'], ['stats', 'Working out the statistics again'], ['promised', 'Looking for the data that was promised'], ['laws', 'Comparing laws and official surveys'], ['refs', 'Checking the references'], ['sources', 'Sorting the sources'], ['funding', 'Looking for funding and interests'], ['replicate', 'Checking what is needed to repeat the study'], ['reach', 'Measuring how far the claims go'], ['contrary', 'Reading how contrary results are treated'], ['cause', 'Checking claims about cause'], ['words', 'Checking loaded words'], ['id', 'Making the result ID']];
// input: { kind, pages } from the PDF reader, or textToPages(text). data: { packs, registry, canon, core, manifest }
export function audit(input, data, opts = {}) {
  const step = (id, facts) => { if (opts.onStep) { const i = STEPS.findIndex(s => s[0] === id); opts.onStep({ step: id, label: STEPS[i][1], n: i + 1, of: STEPS.length, facts: facts || null }); } };
  step('layout'); setWords(null); let doc = buildDocument(input); const cpp = doc.charsPerPage;
  if (doc.chars < 40) throw new PaperError(input.kind === 'pdf' ? 'no_text' : 'empty', 'No text could be read.');
  if (doc.kind === 'pdf' && cpp < MIN_CHARS) throw new PaperError('no_text', 'This PDF has almost no text that can be read.');
  if (doc.chars < 1200) throw new PaperError('too_short', 'This is too short to be a paper.');
  const lang = detectLanguage(doc); if (WORDS[lang.code]) { setWords(WORDS[lang.code]); doc = buildDocument(input); } doc.lang = lang;
  if (input.figures?.length) { doc.figures = input.figures; doc.layout_sha256 = sha256(doc.layout_sha256 + '|' + stableJson(input.figures)); } // what was measured in the drawings is part of the result ID
  const detected = detectPacks(doc, data.packs), active = uniq(opts.packs || detected).sort();
  const packs = data.packs.filter(p => active.includes(p.pack_id));
  step('match', { title: doc.title, pages: doc.pageCount || null, characters: doc.chars, packs: active }); const refs = parseReferences(doc), cit = parseCitations(doc, refs), match = readNotes(doc, refs, cit, matchCitations(doc, refs, cit)), gate = parserGate(doc, refs, match);
  if (input.ocr) { // text read from a picture: a misread digit looks like the author's slip, so nothing here may be called a clear mismatch
    const g = input.ocr.grade; if (g.level === 'unreadable') throw new PaperError('scan_poor', 'This scan is too poor to check.');
    doc.ocr = input.ocr; gate.tierA = false; gate.score = Math.min(gate.score, { good: 95, fair: 80, poor: 50 }[g.level]); gate.notes.unshift(g.text);
  }
  const { findings, stats } = runRules({ doc, refs, cit, match, packs, registry: data.registry, canon: data.canon, events: data.events, gate, step });
  step('id', { references: refs.list.length, findings: findings.length, text_read_pct: gate.score });
  return finish({ doc, refs, cit, match, gate, findings, stats, active, detected, data, meta: null });
}

export function finish(x) {
  const { doc, refs, gate, active, detected, data, meta } = x, scope = scopeOf(doc.lang?.code || 'en'), stats = limitStats(x.stats, scope);
  const all = x.findings.concat(meta?.findings || []).filter(f => allowed(scope, f)); // only checks that work in the paper's language
  const order = { A: 0, B: 1, C: 2 }, ids = Object.keys(RULES);
  all.sort((a, b) => order[a.tier] - order[b.tier] || ids.indexOf(a.rule_id) - ids.indexOf(b.rule_id) || (a.pages[0] ?? 999) - (b.pages[0] ?? 999) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const seen = new Map();
  const findings = all.map(f => {
    const r = RULES[f.rule_id], k = (seen.get(f.rule_id) || 0) + 1; seen.set(f.rule_id, k);
    return {
      id: `${f.rule_id}.${k}`, rule_id: f.rule_id, title: f.title, dimension: DIMENSIONS[f.dimension - 1].id + '. ' + DIMENSIONS[f.dimension - 1].name, dimension_id: f.dimension,
      band: f.band === 1 ? 'Band 1 (Locked Core)' : 'Band 2 (Reader prompt)', tier: f.tier, status: 'flagged', confidence: f.confidence, held_from_tier_a: !!f.held,
      pages: f.pages, page_labels: f.pages.map(doc.label), snippet_verbatim: f.snippet_verbatim, snippet_word_count: f.snippet_verbatim ? f.snippet_verbatim.split(/\s+/).length : 0,
      evidence: f.evidence.map(e => ({ page: e.page ?? null, page_label: doc.label(e.page ?? null), quote: e.quote })), evidence_total: f.evidence_total,
      observed_gap: f.observed_gap, schema_comparison: f.schema_comparison, verify_step: f.verify_step, source: f.source || null,
      tooltip: { title: r.title, meaning: r.meaning, calculation: r.calculation, accuracy_and_limits: r.accuracy_and_limits, verify_step: f.verify_step }
    };
  });
  const m = data.manifest, pv = data.packs.filter(p => active.includes(p.pack_id)).map(p => `${p.pack_id}@${p.version}#${(m.hashes?.[p.pack_id] || '').slice(0, 12)}`).sort();
  const manifest = { engine_ver: ENGINE_VERSION, engine_sha256: m.engine_sha256 || '', core_rules_ver: data.core?.version || '', core_sha256: (m.hashes?.core || '').slice(0, 12), active_packs: pv, source_reg_ver: data.registry?.registry_id || '', source_reg_sha256: (m.hashes?.registry || '').slice(0, 12), canon_ver: data.canon?.canon_id || '', canon_sha256: (m.hashes?.canon || '').slice(0, 12), pdf_reader: m.pdfjs || '', rules_date: m.rules_date, ref_cache_sha256: meta?.sha256 || 'OFFLINE', ...(doc.ocr ? { scan_reader: `${doc.ocr.engine} ${doc.ocr.version}, ${doc.ocr.runtime}, ${doc.ocr.files}` } : {}) };
  const payload = [doc.canonical_text_sha256, doc.layout_sha256, manifest.engine_ver, manifest.engine_sha256, manifest.core_rules_ver, manifest.core_sha256, pv.join(','), manifest.source_reg_ver, manifest.source_reg_sha256, manifest.canon_ver, manifest.canon_sha256, manifest.pdf_reader, manifest.ref_cache_sha256, ...(manifest.scan_reader ? [manifest.scan_reader] : [])].join('|');
  const audit_key = sha256(payload), d = String(m.rules_date || '2027-01-02');
  // the date in the ID is the date of the rules, never the day of the audit, so two readers on two days get one ID
  const result_id = `PA-${d.slice(0, 4)}-${d.slice(5, 7)}${d.slice(8, 10)}-${audit_key.slice(0, 8).toUpperCase()}`;
  const counts = { A: 0, B: 0, C: 0 }; for (const f of findings) counts[f.tier]++;
  const dims = DIMENSIONS.map(k => { const fs = findings.filter(f => f.dimension_id === k.id); return { id: k.id, name: k.name, tab: k.tab, A: fs.filter(f => f.tier === 'A').length, B: fs.filter(f => f.tier === 'B').length, C: fs.filter(f => f.tier === 'C').length, rules: Object.values(RULES).filter(r => r.dim === k.id).length }; });
  const paper = { title: doc.title, authors: doc.authors, affiliations: doc.affiliations, journal: doc.journal, year: doc.yearPrinted, doi: doc.doi, doi_printed: doc.doiPrinted, pages: doc.pageCount, page_labels: doc.pageCount ? [doc.label(1), doc.label(doc.pageCount)] : null, reference_count: refs.list.length, reference_style: refs.style, canonical_text_sha256: doc.canonical_text_sha256, layout_sha256: doc.layout_sha256, simhash: doc.simhash, characters: doc.chars, decimal_comma: doc.commaDecimal, language: { ...scope, ...(doc.lang?.also ? { also: doc.lang.also } : {}) } };
  const reflist = refs.list.map(r => ({ n: r.n, num: r.num ?? null, label: r.label, title: r.title, year: r.year, doi: r.doi, ...(r.doi_alt ? { doi_alt: r.doi_alt } : {}), url: r.url, page: r.page, cites: r.cites?.length || 0, pages: uniq((r.cites || []).map(c => doc.pageOf(c.p, c.idx)).filter(v => v != null)), cls: r.src?.cls, orientation: r.src?.orientation, why: r.src?.why, basis: r.src?.basis || '', text: r.raw.slice(0, 400), live: meta?.byRef?.[r.n] || null }));
  const locked = { paper, parser: { confidence_pct: gate.score, tier_a_allowed: gate.tierA, notes: gate.notes, footnote_route: gate.footnotes, chars_per_page: doc.charsPerPage, ...(doc.ocr ? { scan: { level: doc.ocr.grade.level, label: doc.ocr.grade.label, expected: doc.ocr.grade.expected, unsure_share: doc.ocr.grade.unsure, pages_read: doc.ocr.pages.length, corrected_by_reader: !!doc.ocr.corrected } } : {}) }, findings, counts, dimensions: dims };
  return { schema: 'paperaudit-report/1', result_id, audit_key, revision: meta ? 2 : 1, findings_sha256: sha256(stableJson(locked)), manifest, packs: { active, detected, coverage: active.some(a => !/^global/.test(a)) ? 'country_pack' : 'global_only' }, ...locked, stats: clean(stats), references: reflist, network: meta?.network || null, _x: x };
}
const clean = s => JSON.parse(JSON.stringify(s, (k, v) => k === 'at' || k === 'p' ? undefined : v));
export function reportJson(res, extra = {}) { const { _x, ...r } = res; return { ...r, ...extra }; }
export { textToPages, RULES, DIMENSIONS, stableJson, sha256, sha256Bytes };
// Recomputes the fingerprints inside a downloaded report, so a changed report shows itself.
export function verifyReport(r) {
  const m = r?.manifest, p = r?.paper; if (!/^paperaudit-(?:report|receipt)\/1$/.test(r?.schema) || !m || !p) return { ok: false, readable: false };
  const key = sha256([p.canonical_text_sha256, p.layout_sha256, m.engine_ver, m.engine_sha256, m.core_rules_ver, m.core_sha256, (m.active_packs || []).join(','), m.source_reg_ver, m.source_reg_sha256, m.canon_ver, m.canon_sha256, m.pdf_reader, m.ref_cache_sha256, ...(m.scan_reader ? [m.scan_reader] : [])].join('|'));
  const key_ok = key === r.audit_key && String(r.result_id).endsWith(key.slice(0, 8).toUpperCase());
  const findings_ok = sha256(stableJson({ paper: r.paper, parser: r.parser, findings: r.findings, counts: r.counts, dimensions: r.dimensions })) === r.findings_sha256;
  return { readable: true, key_ok, findings_ok, ok: key_ok && findings_ok };
}
