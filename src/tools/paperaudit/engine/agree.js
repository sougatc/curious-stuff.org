// Figures that appear more than once (FIG-01), tables, figures and appendices that are pointed to (FIG-02), and appendix text.
// Everything here prefers silence: two statements are compared only when nothing in the wording suggests two different things.
import { NUM, NUMWORD, toNumber, uniq, round } from './text.js';

// ================= appendix text =================
const SHOWV = '(?:shows?|lists?|gives?|contains?|presents?|provides?|reports?|includes?|has|have|is|are|was|were|and|or|to|in|of|on|for|describes?|sets?|reproduces?|explains?|summari[sz]es?|also|which|that)';
const APPH = new RegExp(`^(?:APPENDI(?:X|CES)|Appendi(?:x|ces)|ANNEX(?:URE)?S?|Annex(?:ure)?s?)(?:\\s*[-\\u2013\\u2014:.]?\\s*(?:[Nn]o\\.?\\s*)?[A-Z0-9]{1,4}(?![\\p{L}\\d]))?\\s*[-\\u2013\\u2014:.)]?(?:\\s+(?!${SHOWV}\\b)["'(]?[\\p{Lu}\\d].*)?$`, 'u');
export const appendixHead = t => t.length <= 90 && APPH.test(t);
const TOOLHEAD = /^(?:(?:[A-H]|\d{1,2}|[IVX]{1,4})[.)]\s+)?(?:(?:the |full |final |semi-structured |sample )?(?:interview (?:guide|schedule|protocol|questions)|(?:survey )?questionnaire|survey (?:form|instrument|questions|items)|topic guide|focus group (?:guide|schedule|questions)|consent form|codebook|coding (?:scheme|frame))|list of (?:interviews|interviewees|participants|respondents|informants)|supplementary (?:tables?|figures?))(?: (?:for|of|used|with|and)\b.{2,40})?$/i;
const LETTERED = /^[A-H]\.?\d?\.?\s+\p{Lu}\p{Ll}+(?:\s+(?:\p{Ll}[\p{Ll}-]+|[A-Z]{2,5}|\d+)){1,8}$/u;
// headings that start an appendix without the word itself, after the reference list; and sub-headings inside an appendix before it
export function markAppendix(lines, refHead) {
  const dated = l => /\b(?:1[5-9]|20)\d{2}[a-z]?\b|\bn\.d\.|forthcoming/i.test(l.t);
  let end = false, app = false;
  for (const l of lines) {
    if (refHead && l === refHead) { app = false; continue; }
    if (!refHead || l.i < refHead.i) {
      if (['conclusion', 'discussion'].includes(l.head)) { if (!app) end = true; }
      if (l.head === 'appendix') app = end; else if (app && l.head && ['abstract', 'funding', 'coi', 'ack', 'contrib', 'bio', 'ethics', 'notes', 'keywords', 'references'].includes(l.head)) app = false; else if (app && l.head) l.head = 'appendix';
    } else if (!l.head && l.gap > 1.25 && !dated(l) && !/[.,;]$/.test(l.t) && (TOOLHEAD.test(l.t) || LETTERED.test(l.t))) {
      const next = lines.slice(l.i + 1, l.i + 9); if (next.length && next.filter(dated).length < 2) { l.head = 'appendix'; l.num = null; l.subhead = false; }
    }
  }
}
// The appendix often describes another group (a pilot, an example), so the size of the main sample is used there only when the appendix prints it.
export function appendixGroups(groups, sample) {
  const n = sample?.main?.n;
  return groups.filter(g => {
    // "24% of respondents at Ashdown, 32% at Brook and 38% at Carr" is one share in three places, not one split
    if (g.type === 'pct' && g.kind !== 'pass') { const t = g.p.text.slice(g.s, g.e), k = (t.match(/(?:%|per cent|percent)\s+(?:of (?:the )?[\p{L}-]+\s+)?(?:at|among|for)\s/gu) || []).length, inn = /\b(?:account(?:s|ed)? for|ma[kd]e(?:s)? up|stood at|rang(?:es?|ed))\b/i.test(t) ? (t.match(/(?:%|per cent|percent)\s+(?:of (?:the )?[\p{L}-]+\s+)?in\s+\p{Lu}/gu) || []).length : 0; if (Math.max(k, inn) >= g.parts.length - 1 && g.parts.length >= 3) return false; }
    if (g.p.cat !== 'appendix' || g.own || g.kind === 'pass') return true;
    const k = g.p.sents.findIndex(([a]) => a === g.s), near = g.p.text.slice(g.p.sents[Math.max(0, k - 1)]?.[0] ?? 0, g.p.sents[Math.min(g.p.sents.length - 1, k + 1)]?.[1] ?? g.p.text.length);
    if (/\b(?:pilot|pre-?test|trial run|example|hypothetical|scenario|vignette|imagine|suppose|other stud|earlier (?:study|survey|round))/i.test(g.p.text)) return false;
    const printed = n && [...near.matchAll(new RegExp(`\\b(${NUM}|${NUMWORD})\\b`, 'gi'))].some(m => toNumber(m[1]) === n);
    if (printed) return true; if (g.type === 'count') return false; g.N = null; g.counts = null; return true;
  });
}

// ================= FIG-02: tables, figures and appendices that are not in the file =================
const ROM = { i: 1, v: 5, x: 10 };
const roman = s => { s = s.toLowerCase(); let n = 0; for (let i = 0; i < s.length; i++) { const a = ROM[s[i]], b = ROM[s[i + 1]] || 0; n += a < b ? -a : a; } return n; };
const KIND = s => /^(?:ta|t\s)/i.test(s) ? 'table' : /^app|^ann/i.test(s) ? 'appendix' : /^fi/i.test(s) ? 'figure' : 'other';
const ID = '(?:[A-Z]{1,2}[-.]?\\d{1,2}|\\d{1,2}(?:[.\\-]\\d{1,2})?|[IVX]{1,5}|[A-H])';
// "3a" -> 3, "IV" -> 4, "3.2" stays, "A1" stays
const norm = (s, kind) => { s = s.trim().replace(/\s+/g, ''); if (/^\d+$/.test(s)) return String(Number(s)); if (/^\d+[.\-]\d+$/.test(s)) return s.replace('-', '.'); if (/^[IVX]+$/.test(s) && !(kind === 'appendix' && /^[CD]$/.test(s))) return String(roman(s)); return s.toUpperCase().replace(/[-.]/g, ''); };
const LBL = { table: '(?:T\\s?ables?|TABLES?|T\\s?ABLE|Tab\\.)', figure: '(?:Figures?|FIGURES?|Figs?\\.?|FIGS?\\.?)', other: '(?:Charts?|CHARTS?|Graphs?|GRAPHS?|Maps?|MAPS?|Plates?|PLATES?|Diagrams?|DIAGRAMS?|Exhibits?|EXHIBITS?|Box|BOX|Images?|IMAGES?|Photos?|PHOTOS?|Photographs?|Illustrations?|Schemes?|Panel)', appendix: '(?:Appendi(?:x|ces)|APPENDI(?:X|CES)|Annex(?:ure)?s?|ANNEX(?:URE)?S?)' };
const CAP = new RegExp(`^[\\s*#_>|\\[(]*(?:(?:Insert|INSERT)\\s+)?(${LBL.table}|${LBL.figure}|${LBL.other}|${LBL.appendix})\\s*(?:[Nn]o\\.?|NO\\.?|Number|#)?\\s*[-\\u2013:.]?\\s*(${ID})(?![\\p{L}\\d])\\s*([a-z](?![\\p{L}])|\\([a-z]\\))?(.*)$`, 'u');
const INPROSE = /(?:\b(?:in|see|and|or|from|of|to|by|the|with|per|our|as|also|both|at|on|than|using|under|following|cf\.?|e\.g\.,?|Tables?|Figures?|Figs?\.?)|[(,;&\u2013-])\s*$/i;
const PROSEV = /^\s*(?:(?:also|then|below|above|here|further|clearly)\s+)?(?:shows?|presents?|gives?|lists?|reports?|summari[sz]es?|provides?|displays?|illustrates?|indicates?|contains?|compares?|sets? out|describes?|demonstrates?|reveals?|suggests?|makes?|depicts?|plots?|maps?|and|or|to|in|is|are|was|were|has|have|below|above|also|we|that|which|as|for|from|of|with|on|offers?|includes?|confirms?|highlights?|brings?|outlines?|details?|breaks?|puts?|adds?)\b|^\s*[,;)]/;

function rawLines(doc) {
  const out = [], turned = [];
  for (const p of doc.raw || [{ n: null, lines: doc.lines }]) { for (const l of p.lines) out.push({ ...l, t: String(l.t).replace(/[\u00a0\u2000-\u200a]/g, ' ').replace(/\[\^[^\]]*\]/g, '').replace(/\s+/g, ' ').trim(), page: l.page ?? p.n }); if (p.turned) turned.push(p.turned); }
  return { lines: out.filter(l => l.t), turned: turned.join(' ') };
}
export function findCaptions(doc) {
  const { lines, turned } = rawLines(doc), strong = [], ids = { table: new Set(), figure: new Set(), other: new Set(), appendix: new Set() }; let bareHead = false;
  lines.forEach((l, i) => {
    const prev = lines[i - 1]?.t || '', runs = !l.blankBefore && INPROSE.test(prev);
    const m = CAP.exec(l.t);
    if (m) {
      const kind = KIND(m[1]), rest = m[4] || ''; if (!runs && !(PROSEV.test(rest) && !/^\s*$/.test(rest))) { ids[kind].add(norm(m[2], kind)); if (/^\s*(?:$|[.:|\u2013\u2014)\]-]|["'(]?\p{Lu}|\d)/u.test(rest) && !(l.t.length > 95 && /[a-z]$/.test(prev) && !l.blankBefore)) strong.push({ kind, id: norm(m[2], kind), line: l, text: l.t }); }
    }
    if (/^[\s*#\d.]*(?:APPENDI|Appendi|ANNEX|Annex)/.test(l.t) && !runs && !new RegExp(`^\\S+(?:\\s+[A-Z0-9]{1,4})?\\s+${SHOWV}\\b`).test(l.t)) bareHead = true;
    if (TOOLHEAD.test(l.t) || /^(?:supplementary|supporting|additional) (?:material|information|data|file)/i.test(l.t)) bareHead = true;
    // rows of a page can be glued together, so a label inside a line counts as a caption when it is followed by a colon or opens a sentence
    for (const k of ['table', 'figure', 'other', 'appendix']) for (const x of l.t.matchAll(new RegExp(`${LBL[k]}\\s*(?:[Nn]o\\.?\\s*)?(${ID})(?:[a-z]|\\([a-z]\\))?\\s*(:|\\.(?=\\s+\\p{Lu})|(?:is |goes |placed )?(?:about )?here\\b|\\]|\\(?cont)`, 'gu'))) { const pre = l.t.slice(0, x.index); if (!x.index ? !runs : x[2] === '.' ? /[.!?:|]\s*$/.test(pre) : !/\b(?:in|see|and|from|of)\s*$/i.test(pre) || x[2] === ':') ids[k].add(norm(x[1], k)); }
  });
  for (const k of ['table', 'figure', 'other', 'appendix']) for (const x of turned.matchAll(new RegExp(`${LBL[k]}\\s*(?:[Nn]o\\.?\\s*)?[:.]?\\s*(${ID})(?![\\p{L}\\d])`, 'gu'))) ids[k].add(norm(x[1], k));
  if (/appendi|annex/i.test(turned)) bareHead = true;
  return { strong, ids, lines, turned, bareHead };
}
// An empty stretch on a PDF page that no caption explains may hold a picture of a table with its caption inside.
function unexplainedRoom(doc, caps) {
  if (doc.kind !== 'pdf') return false; const pages = doc.raw || doc.pages;
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i], ls = p.lines; if ((p.n || i + 1) < (doc.firstPage || 1)) continue; const last = i === pages.length - 1, H = ls[0]?.ph || p.height || 792;
    if (p.turned && p.turned.length > 200) continue; // a sideways page was read separately
    if (ls.map(l => l.t).join('').length < 150) { if (!last) return true; continue; }
    const cols = [...new Set(ls.map(l => l.col))].filter(c => c === 1 || c === 2), sets = cols.length ? cols.map(c => ls.filter(l => l.col === c || !l.col)) : [ls];
    for (const s of sets) {
      const v = [...s].sort((a, b) => b.y - a.y), pts = [{ y: H * 0.97, edge: 1 }, ...v, ...(last ? [] : [{ y: H * 0.03, edge: 1 }])];
      for (let k = 1; k < pts.length; k++) {
        const g = pts[k - 1].y - pts[k].y, foot = pts[k].edge || pts[k].y < 0.13 * H, lim = pts[k - 1].edge || foot ? 0.17 * H : 0.1 * H; if (g < lim || (last && foot)) continue;
        // the next page opens with a heading or a table: a page break explains the space at the foot
        if (foot && pages[i + 1]?.lines.some((l, j) => j < 12 && (caps.strong.some(c => c.line.t === l.t) || doc.lines.some(d => d.head && d.page === l.page && d.t === l.t)))) continue;
        if (!v.slice(Math.max(0, k - 4), k + 3).some(l => CAP.test(l.t) && !PROSEV.test(CAP.exec(l.t)[4] || ''))) return true;
      }
    }
  }
  return false;
}
const AWAY = /\b(?:online (?:appendi|supplement|annex|resource|table|figure)|(?:web|internet|electronic|digital) (?:appendi|supplement|annex)|supplementary|supplemental|supporting information|(?:appendi(?:x|ces)|annex(?:ure)?s?|tables?|figures?)[^.;]{0,60}\b(?:available|online|omitted|not (?:shown|included|reproduced|printed)|on request|upon request|separate (?:file|document)|at https?:|deposited)|(?:available|online|deposited|hosted|posted)[^.;]{0,60}\b(?:appendi(?:x|ces)|annex(?:ure)?s?)\b)/i;
const CITED = /\((?:[^()]*\b(?:1[89]|20)\d{2}[a-z]?[^()]*)\)|\[\d{1,3}(?:[,\u2013-]\s*\d{1,3})*\]|\b(?:ibid|op\. ?cit|et al|according to|census|NFHS|NSSO|HCES|AISHE|PLFS|NCRB|IHDS|OECD|World Bank|UNESCO)\b/i;
const MON = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
// "(between March and June 2021)" and "(N = 48, 2021)" are not citations
const noDates = t => t.replace(/\([^()]*\)/g, m => { const q = m.replace(new RegExp(`${MON}\\b\\.?`, 'g'), ' '); return q !== m && !/\p{Lu}\p{L}/u.test(q) ? ' '.repeat(m.length) : m; });
const cited = t => CITED.test(noDates(t).replace(new RegExp(`${MON}\\.? (?=(?:1[89]|20)\\d{2})`, 'g'), m => ' '.repeat(m.length)));

export function missingParts(doc) {
  const caps = findCaptions(doc), hit = { table: [], figure: [], appendix: [] }, all = doc.paras.map(p => p.text).join('\n');
  const one = `(?:${ID})(?:[a-z](?![\\p{L}])|\\s?\\([a-z]\\))?`, re = new RegExp(`(?<![\\p{L}\\d])(${LBL.table}|${LBL.figure}|${LBL.appendix}|(?<=\\b(?:in|see|from) )(?:table|figure|fig\\.|appendix|annexure))\\s*(?:[Nn]o\\.?\\s*)?(${one}(?:\\s*(?:,\\s*(?:and\\s+)?|and\\s+|&\\s*|or\\s+|to\\s+|[-\\u2013]\\s*)(?:(?:${LBL.table}|${LBL.figure}|${LBL.appendix})\\s*)?${one})*)(?![\\p{L}\\d]|\\.\\d)`, 'gu');
  const seenIds = { table: new Set(), figure: new Set(), appendix: new Set() };
  for (const p of doc.paras) {
    const skip = p.small || p.after && p.cat !== 'appendix' || ['front', 'notes', 'bio', 'keywords', 'front2', 'data'].includes(p.cat);
    // "in Appendix C. Transcripts were ..." : the letter and its full stop look like an initial, so the sentence is cut here
    const sents = p.sents.flatMap(([s, e]) => { const o = []; let a = s; for (const x of p.text.slice(s, e).matchAll(/(?:Appendix|Annexure|Annex|Tables?|Figures?) [A-Z0-9IVX]{1,4}\.(?=\s+\p{Lu}\p{Ll}*\s)/gu)) { if (!x.index) continue; o.push([a, s + x.index + x[0].length]); a = s + x.index + x[0].length + 1; } o.push([a, e]); return o; });
    for (const [s, e] of sents) {
      const t = p.text.slice(s, e); let m; re.lastIndex = 0;
      if (CAP.test(t) && !PROSEV.test(CAP.exec(t)[4] || '')) { const c = CAP.exec(t); if (/^\s*(?:$|[.:|\u2013\u2014-]|\p{Lu})/u.test(c[4] || '')) continue; }
      while ((m = re.exec(t))) {
        const kind = KIND(m[1]), before = t.slice(0, m.index), after = t.slice(m.index + m[0].length), list = m[2].replace(/(\d)([a-z])(?![\p{L}])/gu, '$1').replace(/\s?\([a-z]\)/g, '');
        const ids = []; let lastN = null; for (const x of (/s\.?$/i.test(m[1]) ? list.replace(/(\d)-(?=\d)/g, '$1 \u2013 ') : list).matchAll(new RegExp(`(to\\s+|[-\\u2013]\\s*)?(?:[\\p{L}.]{3,}\\s*)?(${ID})`, 'gu'))) { const v = norm(x[2], kind); if (x[1] && lastN && /^\d+$/.test(v) && /^\d+$/.test(lastN) && v - lastN > 1 && v - lastN < 12) for (let k = Number(lastN) + 1; k < Number(v); k++) ids.push(String(k)); ids.push(v); lastN = v; }
        for (const v of ids) seenIds[kind].add(v); if (skip) continue;
        // part of another work, or of something outside this file
        if (cited(t) || AWAY.test(t) || /https?:|\bwww\./.test(t)) continue;
        if ((before.match(/"/g) || []).length % 2) continue;
        const own = /^\s*(?:,\s*)?(?:(?:in|of|to|at) (?:this|our|the present) (?:paper|article|study|chapter|essay|work)|(?:at|in) the (?:end|next|following|previous)|in the (?:text|appendix|paper)|(?:below|above|overleaf)\b)/i.test(after);
        if (!own && /^\s*,?\s*(?:in|of|from|to|by|at|on|under|attached to|annexed to)\s+(?!(?:which|order|turn|brief|full|detail|more detail|particular|summary)\b)/i.test(after)) continue;
        if (/(?:\b(?:his|her|its|their|whose|original|official)|'s|s')\s+(?:\p{L}+\s+)?$/iu.test(before) || /(?:\p{Lu}[\p{L}'-]+|\d|\bp\.?|\bcit\.?|\bibid\.?|"|\*)\s*[,:]\s*$/u.test(before) && !/(?:Tables?|Figures?|Figs?\.?|Appendix|Annexure)\s+\S{1,4}\s*,\s*$/.test(before) && /\([^)]*$/.test(before)) continue;
        if (/,\s*$/.test(before) && !/(?:Tables?|Figures?|Figs?\.?|Appendix|Annexure)\s+\S{1,4}\s*,\s*$/.test(before) && (kind === 'appendix' || !PROSEV.test(after) || /^\s*[,;)]/.test(after))) continue; // "the syllabus, Appendix 3"
        if (/^\s*,?\s*(?:\(?pp?\.\s*\d|ibid)/i.test(after)) continue;
        if (/\b(?:[Tt]he|[Aa]n?|its|their|[Tt]his|that|(?:19|20)\d\d)\s+(?:[\p{L}-]+\s+){0,5}?(?:report|yearbook|handbook|manual|gazette|guidelines?|notification|circular|dataset|textbook|catalogue|treaty|convention|Act|Rules|Regulations?|Directive|Protocol)\b/u.test(t) && !own) continue;
        if (kind === 'appendix' && /\b(?:Act|Rules?|Treaty|Convention|Regulations?|Directive|Code|Constitution|Gazette|Government|Ministry|Commission|Committee|Order|CITES|Agreement|Protocol|Schedule|Court|Bill|Scheme|Department|Council)\b/.test(t)) continue;
        if (/\b(?:codex|manuscript|folio|atlas|novel|engraving|exhibition|museum)\b/i.test(t) && kind === 'figure') continue;
        for (const v of new Set(ids)) hit[kind].push({ kind, id: v, p, s: s + m.index, e: s + m.index + m[0].length, label: `${kind === 'appendix' ? m[1].replace(/ices$/i, 'ix').replace(/s$/i, '') : kind === 'table' ? 'Table' : 'Figure'} ${ids.length > 1 ? v : m[2].trim()}` });
      }
    }
  }
  const out = []; let room = null; const noRoom = () => !(room ??= unexplainedRoom(doc, caps));
  for (const kind of ['table', 'figure']) {
    const strong = caps.strong.filter(c => c.kind === kind), got = new Set(strong.map(c => c.id)), known = caps.ids[kind], style = v => /^\d+$/.test(v) ? 'n' : /^\d+\.\d+$/.test(v) ? 'd' : v.replace(/\d+/, ''), miss = new Map();
    if (!got.size) continue;
    for (const h of hit[kind]) {
      if (known.has(h.id) || caps.ids.other.has(h.id) || /^S/.test(h.id)) continue;
      const same = [...got].filter(v => style(v) === style(h.id)); if (!same.length || (style(h.id) !== 'n' && same.length < 2) || (style(h.id) === 'd' && !same.some(v => v.split('.')[0] === h.id.split('.')[0]))) continue;
      if (style(h.id) === 'n' && [...got].some(v => style(v) === 'd')) continue; // two ways of numbering in one file
      if (!miss.has(h.id)) miss.set(h.id, []); miss.get(h.id).push(h);
    }
    // captions of figures without a number, or a paper whose tables are kept elsewhere
    const loose = caps.lines.some(l => new RegExp(`^(?:${LBL[kind]})\\s*[:.\\u2013-]\\s*\\p{Lu}`, 'u').test(l.t)), away = new RegExp(`\\b(?:online|supplement\\w*|separate|omitted|end of the (?:file|document))\\b[^.]{0,50}\\b${kind}s?\\b|\\b${kind}s\\b[^.]{0,60}\\b(?:supplement|online|on request|available (?:at|from|on)|omitted)`, 'i').test(all);
    const nums = [...got].filter(v => /^\d+$/.test(v)).map(Number).sort((a, b) => a - b), top = nums[nums.length - 1] || 0;
    if (!loose && !away && miss.size && miss.size <= Math.max(1, Math.floor(got.size / 2)) && noRoom()) for (const [id, hs] of miss) out.push({ kind, id, hs, label: hs[0].label, found: list(kind, [...new Set([...got, ...known])]), gapped: /^\d+$/.test(id) && Number(id) < top });
    // a number left out of the captions and never mentioned
    if (!loose && !away && nums.length >= 3 && nums[0] === 1 && ![...got].some(v => /\./.test(v))) { const gap = []; for (let k = 1; k < top; k++) if (!known.has(String(k)) && !caps.ids.other.has(String(k)) && !miss.has(String(k)) && !seenIds[kind].has(String(k))) gap.push(k); if (gap.length === 1 && noRoom()) { const c = strong.find(c => c.id === String(nums.find(v => v > gap[0]))); out.push({ kind, id: String(gap[0]), skipped: true, line: c.line, found: list(kind, [...new Set([...got, ...known])]), label: `${kind === 'table' ? 'Table' : 'Figure'} ${gap[0]}` }); } }
  }
  // appendices: silent when any part of the file could be one, or when they are kept somewhere else
  const got = new Set(caps.strong.filter(c => c.kind === 'appendix').map(c => c.id)), known = caps.ids.appendix, hs = hit.appendix.filter(h => !known.has(h.id));
  const firstApp = caps.lines.findIndex(l => caps.strong.some(c => c.kind === 'appendix' && c.line === l)), tail = (doc.refSection || got.size) && doc.paras.length > 4, awayAll = AWAY.test(all) || /\b(?:online|web) (?:appendix|annex)/i.test(all) || doc.sections.some(s => /supplement/i.test(s.title));
  if (hs.length && tail && !awayAll) {
    const miss = new Map(); for (const h of hs) { if (!miss.has(h.id)) miss.set(h.id, []); miss.get(h.id).push(h); }
    const style = v => /^[A-H]$/.test(v) ? 'l' : /^\d+$/.test(v) ? 'n' : 'x', none = !got.size && !known.size && !caps.bareHead && !doc.sections.some(s => s.cat === 'appendix');
    if (none && noRoom()) for (const [id, h] of miss) out.push({ kind: 'appendix', id, hs: h, label: h[0].label, none: true });
    else if (got.size) for (const [id, h] of miss) if (style(id) !== 'x' && [...got].filter(v => style(v) === style(id)).length === got.size && miss.size === 1 && !caps.lines.some((l, j) => j > firstApp && new RegExp(`^${id}\\s*[.:)]\\s+\\p{Lu}`, 'u').test(l.t) && l.t.length < 90 && !/\b(?:1[89]|20)\d{2}\b/.test(l.t)) && noRoom()) out.push({ kind: 'appendix', id, hs: h, label: h[0].label, found: list('appendix', [...got]) });
  }
  return out;
}
const list = (kind, v) => { const s = v.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })); return `${kind === 'table' ? 'Table' : kind === 'figure' ? 'Figure' : 'Appendix'}${s.length > 1 ? (kind === 'appendix' ? '' : 's') : ''} ${s.length > 1 ? s.slice(0, -1).join(', ') + ' and ' + s[s.length - 1] : s[0]}`.replace(/^Appendix (?=.* and )/, 'Appendices '); };

// ================= FIG-01: one quantity, two values =================
const HEDGE = /\b(?:about|around|approximately|roughly|nearly|almost|over|under|above|below|more than|less than|fewer than|at least|at most|up to|close to|just (?:over|under)|some|upwards of|as many as|no more than|between|from|to|or|approx\.?|c\.|ca\.)\s*(?:the\s+|a\s+|a total of\s+)?(?:Rs\.?\s?|\$|\u20b9|\u00a3|\u20ac)?$|[~\u2248<>\u2264\u2265]\s*$/i;
const SOFT = /\b(?:[Aa]bout|[Aa]round|[Aa]pproximately|[Rr]oughly|[Nn]early|[Aa]lmost|[Ss]ome)\s+$/;
const MANY = /\b(?:study|experiment|survey|wave|round|phase|sample|cohort|stage|period) (?:1|2|3|one|two|three|I|II|A|B)\b|\b(?:two|three|four|both|several|multiple|separate|successive|repeated) (?:\p{L}+ )?(?:surveys|waves|rounds|studies|samples|experiments|cohorts|phases|stages|periods|visits|stints|seasons)\b|\b(?:first|second|third|follow-?up|baseline|endline|midline|earlier|later|initial|final|repeat) (?:survey|wave|round|study|sample|phase|cohort|stage|visit|period|interviews?|fieldwork|questionnaire)\b|\blongitudinal\b|\bpanel (?:data|survey|study)\b|\bweight(?:ed|ing)\b/iu;
const LOST = /\b(?:exclud|removed|dropped|incomplete|invalid|discard|attrition|response rate|valid responses|usable|withdr[ae]w|did not (?:finish|complete|return)|missing|left out|set aside|duplicates?)\b/i;
const CHG = /\b(?:increas|decreas|rose|risen|fell|fall(?:s|en|ing)?\b|grew|grow(?:s|th|ing)|declin|drop|jump|surge|up from|down from|higher than|lower than|compared (?:with|to)|as against|inflation|interest rate|confidence|significan|margin of error|variance|percentage points?|discount|odds|respectively|expected|target|predicted|estimated|projected)/i;
const STOP = new Set('a an the of in on at to for from by with as is are was were be been being has have had do does did it its this that these those they their them he she his her we our us i my you your who which what whom than then so such there here into out up over about only just also even still quite rather very may might can could would should will shall more most less least much many some any all each every per cent percent and or but if while whereas when where how why not no nor one of'.split(' '));
const stem = w => { w = w.toLowerCase().replace(/'s$|'$/, ''); const irr = { chose: 'choos', chosen: 'choos', went: 'go', gone: 'go', spent: 'spend', paid: 'pay', bought: 'buy', knew: 'know', known: 'know', felt: 'feel', left: 'leave', lost: 'lose', made: 'make', took: 'take', taken: 'take', kept: 'keep', held: 'hold', met: 'meet', children: 'child', owned: 'own', used: 'use', using: 'use', uses: 'use', usage: 'use', said: 'say', told: 'tell', found: 'find', families: 'famili', family: 'famili' }; if (irr[w]) return irr[w].replace(/[ey]$/, ''); if (w.length > 5) w = w.replace(/(?:ations?|ings?|edly|ies|ied|ed|ly|es|s|er|ers)$/, ''); else if (w.length > 3) w = w.replace(/(?<![su])s$/, ''); return w.replace(/(.)\1$/, '$1').replace(/[ey]$/, ''); };
const GENERIC = new Set('respondent participant interviewee informant people person individual subject sample survey surveyed study paper article abstract result finding find found show report say said tell told state answer respons reply asked ask question record note according total figure number proportion percentage table data describe indicate identify interview case overall whole among conclude mention agree'.split(' ').map(x => stem(x)));
// words that make two statements different: groups, times, places, strength and order
const MARK = [
  ['who', /\b(?:who|whose|whom)\b/i], ['F', /\b(?:wom[ae]n|females?|girls?|mothers?|wives|daughters?)\b/i], ['M', /\b(?:m[ae]n|males?|boys?|fathers?|husbands?|sons?)\b/i],
  ...'rural urban young|younger|youngest|youth old|older|oldest|elderly junior senior undergraduate|undergraduates postgraduate|postgraduates|master|masters|doctoral private public|government|state|municipal upper lower middle poor|poorer|poorest|low-income rich|richer|richest|wealthy married unmarried|single employed unemployed migrant|migrants local|locals minority first-year|freshers final-year online offline full-time part-time daily|day|days weekly|week|weeks monthly|month|months yearly|annual|annually|year|years hour|hours ever never always often|frequently|regularly|regular sometimes|occasionally|occasional rarely|seldom once twice|two past|last|previous|previously|earlier before|prior after|afterwards|following|since during|lockdown|pandemic|covid now|current|currently|today initially|initial|first second third later|finally|final strongly somewhat|partly|partially fully|completely|entirely both either|or neither only|solely|exclusively main|mainly|mostly|primary|primarily|chief least most|majority other|others|another|remaining|rest further|additional|extra if|when|whenever among|amongst|within those|these|them|whom|which if|unless not|no|none|nor|without|cannot disagree|disagreed|disagrees high|higher|highest low|lowest morning evening|night|nights work|worked|working average|mean median total|combined'.split(' ').map(w => [w.split('|')[0], new RegExp(`(?<![\\p{L}-])(?:${w})(?![\\p{L}-])|${w.startsWith('not') ? "n't\\b" : '(?!)'}`, 'iu')])
];
const neutral = t => t.replace(/\b(?:the |a )?(?:share|proportion|number) of\b/gi, ' ').replace(/\b(?:of|among|amongst|by|from)\s+(?:all\s+)?(?:(?:the|our|these|those|this)\s+)?(?:\d[\d,]*\s+)?(?:\p{L}+\s+)?(?:respondents|participants|people|individuals|sample|interviewees|informants|those (?:surveyed|interviewed|questioned|who (?:answered|responded|took part|replied)))\b(?:\s+(?:surveyed|interviewed|questioned))?(?! (?:who|aged|in|from|with)\b)/giu, ' ').replace(/^\W*(?:Overall\b(?!,)|First|Second|Third|Finally|Overall|However|In (?:total|all|sum|short|conclusion)|Among other things|In the (?:full |whole )?sample(?: as a whole)?|Our (?:survey|results|data) (?:shows?|found|finds?)(?: that)?),?\s/i, ' ');
const marks = t => MARK.filter(([, r]) => r.test(t)).map(([k]) => k).concat(uniq((t.match(/\b(?:1[89]|20)\d{2}\b/g) || [])), uniq([...t.matchAll(/(?<=[\p{Ll},;:)\d%] )\p{Lu}[\p{L}'-]+/gu)].map(m => m[0].toLowerCase()).filter(w => !/^(?:i|rs|inr|usd|n|table|figure|fig)$/.test(w)))).sort().join('|');
const seq = t => (t.replace(/\d[\d.,]*/g, ' ').match(/[\p{L}][\p{L}'-]*/gu) || []).filter(w => !STOP.has(w.toLowerCase())).map(stem).filter(w => w.length > 1 && !GENERIC.has(w));
// the same thing described twice: every key word of the shorter one is in the longer one, and the longer one adds little
function sameThing(a, b, pa, pb, min = 2) {
  const A = uniq(a), B = uniq(b), [s, l, ls] = A.length <= B.length ? [A, B, b] : [B, A, a], hit = s.filter(w => l.includes(w)), extra = l.filter(w => !s.includes(w));
  if (hit.length < min || hit.length < s.length || extra.length > (hit.length >= 5 ? 2 : hit.length >= 3 ? 1 : 0)) return false;
  if (extra.some(w => (ls === b ? pb : pa).includes(w))) return false; // "in hostels", "from the north": a part of the group
  return !extra.some(w => hit.includes(ls[ls.indexOf(w) + 1])); // "a shared phone" is not "a phone"
}
// "In hostels, 48% ..." or "Hostels: 48% ...": words that set the scene must be in the other statement too
const leadOf = t => { const m = /^\s*([^,:%]{2,90})([,:])\s/.exec(t); return !m || /\d\s?%|per cent/.test(m[1]) || (m[2] === ',' && !/^(?:In|Among|For|At|Within|With|When|On|By|As|After|During|Of|Under|Across|From|Where|If|Here)\b/.test(m[1])) ? null : { w: seq(m[1]), colon: m[2] === ':' }; };
const leadFits = (a, b, unit) => { if (!a.lead) return true; const miss = a.lead.w.filter(w => w !== unit && !b.all.includes(w)); return !miss.length || (a.lead.colon && a.lead.w.length >= 2 * miss.length && a.lead.w.length - miss.length > 1); };
const inPhrases = t => [...t.matchAll(/\b(?:in|at|from|for|among|under|with|without|within|across)\s+((?:[\p{L}'-]+\s*){1,4})/giu)].flatMap(m => seq(m[1]));
const dec = s => (String(s).split('.')[1] || '').length;
const close = (a, b, da, db) => Math.abs(a - b) <= 0.51 * 10 ** -Math.min(da, db) + 1e-9;
const PCT = /(\d{1,3}(?:[.,]\d{1,2})?)\s?(?:%|per\s?cent\b|percent\b)/gi;
const CUR = '(?:Rs\\.?|INR|\\u20b9|US\\$|USD|\\$|\\u00a3|GBP|\\u20ac|EUR|KES|KSh|NGN|\\u20a6|BRL|R\\$|ZAR)', SCALE = { lakh: 1e5, lakhs: 1e5, crore: 1e7, crores: 1e7, million: 1e6, mn: 1e6, billion: 1e9, bn: 1e9, thousand: 1e3 };
const MONEY = new RegExp(`(${CUR})\\s?(\\d[\\d,]*(?:\\.\\d+)?)\\s*(lakhs?|crores?|million|mn|billion|bn|thousand)?\\b`, 'g');
const cur = s => /Rs|INR|\u20b9/.test(s) ? 'INR' : /US|^\$/.test(s) ? 'USD' : /\u00a3|GBP/.test(s) ? 'GBP' : /\u20ac|EUR/.test(s) ? 'EUR' : s;
const MEAN = new RegExp(`\\b(mean|average|median)\\s+((?:(?!(?:was|is|of|were|came|stood|and|or)\\b)[\\p{L}-]+\\s+){1,5}?)(?:(?:of|for|among) (?:the |our |all )*(?:sample|respondents|participants|interviewees|students|group)\\s+)?(?:was|is|of|were|stood at|came to|=|:)\\s+(${CUR}\\s?)?(\\d[\\d,]*(?:\\.\\d+)?)(?!\\s?(?:%|per cent|percent)|[\\d]|-)\\s*(years?|hours?|minutes?|days?|months?|weeks?|km|kilomet(?:re|er)s?|rupees|lakhs?|crores?|million)?`, 'giu');

const SUMMARY = ['abstract', 'conclusion'], BODY = ['methods', 'results', 'discussion', 'other', 'limitations'];
const DESIGN = /\b(?:conduct(?:ed|ing)?|carried out|held|visited|select(?:ed|ion)|chose|sampled|interviewed|surveyed|recruited|analy[sz](?:ed?|es|ing)|collected|cod(?:ed|ing)|draw(?:s|n|ing)? (?:on|from)|drew (?:on|from)|based on|cover(?:s|ed)|examin(?:es?|ed|ing)|stud(?:y|ied|ies) (?:of|covers)|spoke (?:to|with)|took part|participated|consist(?:s|ed|ing) of|compris(?:es|ed|ing)|includes?|transcribed|read(?:s|ing)?|fieldwork|ethnograph\w*|us(?:es?|ed|ing))\b/i;
const OWN = /\b(?:we|I|our|my|us|this (?:study|paper|article|essay|research|project|thesis)|the (?:study|paper|article|research|survey|analysis|data|sample|fieldwork|corpus|team|authors?|researchers?)|(?:were|was) (?:conducted|held|carried out|selected|visited|interviewed|surveyed|recruited|analy[sz]ed|collected|sampled|coded|transcribed|chosen))\b/i;
const THING = '(?:interviews?|focus groups?(?: discussions?)?|FGDs?|group discussions?|oral histories|life histories|case studies|sites|villages|schools|colleges|universities|districts|hospitals|clinics|markets|cities|towns|wards|neighbou?rhoods|settlements|countries|factories|firms|companies|organi[sz]ations|NGOs|libraries|temples|documents|(?:newspaper |news |journal |press )?articles|editorials|judge?ments|court cases|cases|speeches|tweets|posts|letters|novels|films|poems|songs|advertisements|photographs|videos|studies|months of (?:ethnographic |participant |field )?(?:fieldwork|observation|research|ethnography)|weeks of (?:ethnographic |field )?(?:fieldwork|observation))';
const WHO = '(?:respondents|participants|interviewees|informants|students|women|men|people|persons|adults|children|households|families|teachers|workers|farmers|voters|patients|scholars|employees|users|girls|boys|mothers|migrants|citizens|officials|activists|journalists|leaders|villagers|residents|nurses|doctors|drivers|traders|vendors|artists|lawyers|weavers|shopkeepers|parents|trainees|managers|artisans|readers|editors|clerks|volunteers)';
const PLAIN = /^(?:semi-?structured|in-?depth|open-?ended|qualitative|detailed|long|face-?to-?face|individual|personal|primary|a total of|different|key|such|separate|selected|public)$/i;
const TH = s => { s = s.toLowerCase().replace(/^(?:newspaper|news|journal|press) /, ''); if (/fgd|group discuss|focus group/.test(s)) return 'focus groups'; if (/^(?:months|weeks) of/.test(s)) return s.split(' ')[0] + ' of fieldwork'; if (/judge?ment/.test(s)) return 'judgments'; if (/^court cases/.test(s)) return 'cases'; return s.replace(/^interview$/, 'interviews').replace(/organisation/, 'organization').replace(/neighbour/, 'neighbor'); };

// every statement of a quantity in one sentence
function statements(p, s, e, N) {
  const t = p.text.slice(s, e), out = [], full = neutral(t), core = full.replace(/(?:;|, (?:and that|which|and (?:this|it|these|they))\b)(?!.*%).*$/, ' '), base = { p, sent: [s, e], mk: marks(core.replace(PCT, ' ')), lead: leadOf(full), all: seq(full.replace(PCT, ' ')), pp: inPhrases(full), t };
  const push = (o, idx, len) => out.push({ ...base, ...o, s: s + idx, e: s + idx + len });
  const quotes = [...t.matchAll(/"[^"]*"/g)], inQ = i => quotes.some(q => i > q.index && i < q.index + q[0].length);
  // ---- shares ----
  const ps = [...t.matchAll(PCT)], ints = [...t.replace(new RegExp(`(?<!\\bof )(?<![\\d.,])\\d[\\d,]*(?=(?:\\s+(?!of\\b)[\\p{L}-]+){0,3}\\s*\\(\\s*\\d{1,3}(?:[.,]\\d+)?\\s?(?:%|per cent|percent)\\s*\\))`, 'gu'), m => ' '.repeat(m.length)).replace(PCT, m => ' '.repeat(m.length)).matchAll(new RegExp(`(?<![\\d.,])(\\d[\\d,]*)(?![\\d%]|\\.\\d)`, 'g'))].map(m => toNumber(m[1]));
  if (ps.length && ps.length <= 6 && !CHG.test(t) && !/\bof (?:these|those|them|whom|which)\b|\bp\s*[<=]|95\s?%/i.test(t)) ps.forEach((m, k) => {
    const v = parseFloat(m[1].replace(',', '.')); const soft = SOFT.test(t.slice(0, m.index)); if (!(v > 0 && v <= 100) || (!soft && HEDGE.test(t.slice(0, m.index))) || inQ(m.index)) return;
    if (ints.some(x => !(x >= 1800 && x <= 2099) && x !== N && !(N && Math.abs(x / N * 100 - v) < 1) && !(N && ps.some(q => Math.abs(x / N * 100 - parseFloat(q[1])) < 1)))) return; // another base is named
    const segs = [], lo = k ? ps[k - 1].index + ps[k - 1][0].length : 0, hi = ps[k + 1]?.index ?? t.length, B = /[,;:()]|\b(?:and|while|whereas|but|although|though)\b/gi;
    const cuts = [...t.slice(lo, hi).matchAll(B)].map(x => lo + x.index), paren = /\(\s*$/.test(t.slice(0, m.index));
    if (ps.length === 1) segs.push(full);
    if (paren) { const open = t.lastIndexOf('(', m.index), from = Math.max(lo, ...cuts.filter(c => c < open).map(c => c + 1)); segs.push(t.slice(from, open) + ' '); if (ps.length === 1) segs.push(t.slice(0, open) + t.slice(m.index + m[0].length)); }
    else { const from = Math.max(lo, ...cuts.filter(c => c < m.index).map(c => c + 1)), to = Math.min(hi, ...cuts.filter(c => c > m.index)); segs.push(t.slice(from, to)); }
    push({ kind: 'pct', soft, v, d: dec(m[1].replace(',', '.')), text: m[0].trim(), segs: uniq(segs.map(x => neutral(x))).map(x => seq(x.replace(PCT, ' '))) }, m.index, m[0].length);
  });
  // ---- averages and money ----
  const means = []; for (const m of t.matchAll(MEAN)) { const at = m.index + m[0].lastIndexOf(m[4]); if (inQ(m.index)) continue; means.push(at); const v = Number(m[4].replace(/,/g, '')), u = (m[5] || '').toLowerCase().replace(/s$/, ''); push({ kind: 'mean', stat: m[1].toLowerCase().replace('average', 'mean'), v: v * (SCALE[u] || 1), d: dec(m[4]), unit: m[3] ? cur(m[3].trim()) : u, text: (m[3] || '') + m[0].slice(m[0].lastIndexOf(m[4])).trim(), words: seq(neutral(m[2])).sort().join(' '), what: (m[1] + ' ' + m[2]).trim(), rel: SCALE[u] ? 0.02 : 0 }, m.index, m[0].length); }
  const ms = [...t.matchAll(MONEY)]; if (ms.length === 1 && !means.length && !CHG.test(t) && !HEDGE.test(t.slice(0, ms[0].index)) && !inQ(ms[0].index) && !/^\s*(?:[-\u2013]|to\b|or\b|per\b|an? (?:hour|day|week|month|year)\b)/.test(t.slice(ms[0].index + ms[0][0].length))) { const m = ms[0], sc = SCALE[m[3]?.toLowerCase()] || 1; push({ kind: 'money', unit: cur(m[1]), v: Number(m[2].replace(/,/g, '')) * sc, d: 0, rel: 0.02, text: m[0].trim(), segs: [seq(full.replace(MONEY, ' '))] }, m.index, m[0].length); }
  // ---- how many things, how many people ----
  if (OWN.test(t) && DESIGN.test(t) && !/\b(?:approached|invited|contacted|eligible|planned|pilot|pre-?test|first|later|additional|further|another|more|second|follow-?up|repeat|previous|earlier|other|previously|existing|literature|published)\b/i.test(t.replace(/\bmore than\b/gi, ' '))) {
    for (const [set, kind] of [[THING, 'thing'], [WHO, 'who']]) for (const m of t.matchAll(new RegExp(`(?<![\\d.,\\u2013-])\\b(${NUM}|${NUMWORD})\\s+((?:(?!(?:of|and|or|in|from|were|was|with|who|to|the)\\b(?!-))[\\p{L}-]+\\s+){0,3}?)(${set})\\b(?!-)`, 'giu'))) {
      const v = toNumber(m[1]), pre = t.slice(0, m.index); if (v < 2 || (v >= 1800 && v <= 2099 && !/,/.test(m[1])) || /^\W*In\s+$/.test(pre) || inQ(m.index) || HEDGE.test(pre)) continue;
      if (/(?:\b(?:of|one|article|section|class|grade|age[ds]?|chapter|table|figure|step)|[\d%])\s+(?:the\s+|these\s+|our\s+|all\s+)?$/i.test(pre) && !/\b(?:total of|sample of|survey of|stud(?:y|ies) of|analysis of|consist(?:s|ed|ing) of|reading of|corpus of|set of|interviews? of|made up of)\s+(?:the\s+)?$/i.test(pre)) continue;
      if (/^\s*(?:,\s*)?(?:of (?:which|whom|these|them)|out of)\b/i.test(t.slice(m.index + m[0].length))) continue;
      if (/\b(?:each|every|per)\b[^.;]{0,40}$/i.test(pre) || /^\s*,?\s*(?:(?:in|at|from|with|for|by) )?(?:each|every|per|apiece)\b/i.test(t.slice(m.index + m[0].length))) continue;
      const mod = m[2].trim().split(/\s+/).filter(w => w && !PLAIN.test(w)).map(stem).sort().join(' '), noun = kind === 'thing' ? TH(m[3]) : m[3].toLowerCase();
      if (kind === 'who' && !/\b(?:interview|survey|recruit|sampl|spoke|took part|participat|questionnaire|respond|particip|answer)/i.test(t)) continue;
      if (kind === 'thing' && /^(?:interviews|focus groups)$/.test(noun) && !/\b(?:conduct|carried|held|draw|drew|based|record|transcri|analy|did|us(?:e|ing)|compris|consist|includ|collect|through|interviews? were)/i.test(t)) continue;
      const tm = t.slice(m.index + m[0].length).match(/^\s+(with|from|in|across|of|on|about)\s+([^,.;:()]{3,60})/) || [], tail = seq(tm[2] || ''), prep = (tm[1] || '').replace('across', 'in').replace('about', 'on');
      push({ kind, noun, mod, tail, prep, v, d: 0, text: m[0].trim() }, m.index, m[0].length);
      if (kind === 'who' && (/\binterviewed\s+(?:a total of\s+)?$/i.test(pre) || /^\s+were interviewed\b/i.test(t.slice(m.index + m[0].length)))) push({ kind: 'thing', via: true, noun: 'interviews', mod: '', tail: [], prep: '', v, d: 0, text: m[0].trim() }, m.index, m[0].length); // one talk with each person
    }
  }
  // ---- when the work was done ----
  const ACT = [['fieldwork', /\b(?:field ?work|data (?:collection|gathering)|data (?:was|were) (?:collected|gathered)|ethnograph\w*|participant observation|(?:research|study) was (?:conducted|carried out|done))\b/i], ['interviews', /\binterview(?:s|ed)\b/i], ['survey', /\b(?:survey(?:ed)?|questionnaires?)\b/i], ['focus groups', /\bfocus groups?\b/i]].filter(([, r]) => r.test(t)).map(x => x[0]);
  if (ACT.length && /\b(?:we|I|our|my|this (?:study|paper|article|essay)|fieldwork|data (?:was|were|collection)|was|were|based on|draw(?:s|ing)? on)\b/i.test(t) && !/\b(?:published|released|national|census|since|until|before|after|follow-?up|again|return(?:ed|ing)?|first|second|later|then|design(?:ed)?|draft(?:ed)?|prepar(?:ed|ation)|piloted|tested|translated|plan(?:ned)?|analy[sz]ed|archiv|elections?|policy|act|law|revisit|archives?|records?|founded|began)\b/i.test(t)) {
    const Y = '((?:19|20)\\d{2})', R = new RegExp(`(?:\\b(?:between|from|during|in|over)\\s+|,\\s+|\\(\\s*)(?:\\d{1,2}(?:st|nd|rd|th)?\\s+)?(?:(${MON})\\.?\\s*(?:\\d{1,2},\\s*)?)?${Y}?\\s*(?:and|to|until|through|[-\\u2013\\u2014])\\s*(?:\\d{1,2}(?:st|nd|rd|th)?\\s+)?(?:(${MON})\\.?\\s*(?:\\d{1,2},\\s*)?)?${Y}\\b|\\b(?:in|during)\\s+(?:(?:early|late|mid|the (?:summer|winter|spring|autumn|monsoon) of|summer|winter|spring|autumn)[- ]?)?(?:(${MON})\\.?\\s+)?${Y}\\b`, 'gu');
    const ws = [...t.matchAll(R)].filter(m => m[2] || m[4] || m[6]), ys = uniq(t.match(/\b(?:19|20)\d{2}\b/g) || []);
    if (ws.length === 1 && ys.every(y => ws[0][0].includes(y))) { const m = ws[0], mo = x => x ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(x.slice(0, 3).toLowerCase()) / 3 : null, y2 = Number(m[4] || m[6]), y1 = Number(m[2] || y2), a = mo(m[1] || m[5]), b = mo(m[3] || m[5]); if (y1 <= y2 && y2 - y1 < 6) push({ kind: 'when', acts: ACT, y1, y2, a, b, range: a !== null && b !== null && !m[5], text: m[0].replace(/^,\s*/, '').trim() }, m.index, m[0].length); }
  }
  return out;
}

export function disagreements(doc, sample) {
  const N = sample?.main?.n || null, unit = sample?.main?.unit || null, sum = [], body = [], all = doc.paras.map(p => p.text).join('\n'), many = MANY.test(all.replace(/\b(?:cod(?:ed|ing)|analy[sz]ed|analysis|transcri\w+|read|reviewed|sorted|checked)\b[^.]{0,50}\b(?:rounds|stages|phases|steps|cycles)\b/gi, ' ')), lost = LOST.test(all);
  for (const p of doc.paras) {
    if (p.small || p.after || !(SUMMARY.includes(p.cat) || BODY.includes(p.cat))) continue;
    p.sents.forEach(([s, e], k) => {
      const t = p.text.slice(s, e); if (cited(t) || /\b(?:nationally\b|national (?:average|survey|data|figure|sample)|previous (?:studies|research)|other studies|literature)/i.test(t)) return;
      if (/^\s*["'(]?(?:Table|Figure|Fig)\b.{0,60}$/.test(t)) return;
      const prev = k ? p.text.slice(...p.sents[k - 1]) : '', title = doc.sections[p.sec]?.title || '';
      for (const x of statements(p, s, e, N)) { x.cat = p.cat; x.ctx = MARK.slice(0, 32).filter(([k, r]) => (k !== 'who' && r.test(title)) || (/^\s*(?:Of|Among|Here|In this group|They|These|Those|This group)\b/.test(t) && r.test(prev))).map(m => m[0]).join('|'); x.near = prev + ' ' + t + ' ' + (p.sents[k + 1] ? p.text.slice(...p.sents[k + 1]) : ''); (SUMMARY.includes(p.cat) ? sum : body).push(x); }
    });
  }
  const out = [], used = new Set(), unitWord = unit ? stem(unit) : null;
  const same = (a, b) => {
    if (a.kind !== b.kind) return false;
    if (a.kind === 'when') return a.acts.some(x => b.acts.includes(x)) && (a.acts.length === b.acts.length || a.acts.every(x => b.acts.includes(x)) || b.acts.every(x => a.acts.includes(x)));
    if (a.kind === 'thing' || a.kind === 'who') return a.noun === b.noun && a.mod === b.mod && !(a.prep === b.prep && a.tail.length && b.tail.length && !a.tail.some(w => b.tail.includes(w)));
    if (a.mk !== b.mk || a.ctx !== b.ctx || !leadFits(a, b, unitWord) || !leadFits(b, a, unitWord)) return false;
    if (a.kind === 'mean') return a.stat === b.stat && a.words === b.words && a.words.length > 1 && (a.unit === b.unit || !a.unit || !b.unit);
    const strip = w => w.filter(x => x !== unitWord);
    return (a.kind !== 'money' || a.unit === b.unit) && a.segs.some(x => b.segs.some(y => sameThing(strip(x), strip(y), a.pp, b.pp)));
  };
  const agrees = (a, b) => {
    if (a.kind === 'when') { if (a.y2 < b.y1 || b.y2 < a.y1) return false; return !(a.range && b.range && a.acts.join() === b.acts.join() && (a.a !== b.a || a.b !== b.b || a.y1 !== b.y1 || a.y2 !== b.y2)); }
    if (a.kind === 'thing' || a.kind === 'who') return a.v === b.v || (a.v >= 1000 && Math.abs(a.v - b.v) / a.v < 0.01);
    const zeros = v => 10 ** (String(Math.round(v)).match(/0*$/)[0].length), big = a.kind === 'mean' || a.kind === 'money'; if (big && a.v >= 100 && Math.abs(a.v - b.v) <= 0.51 * Math.max(zeros(a.v), zeros(b.v))) return true;
    return close(a.v, b.v, a.d, b.d) || Math.abs(a.v - b.v) <= (a.rel || b.rel || 0) * Math.max(a.v, b.v) || (a.kind === 'pct' && (Math.abs(a.v - b.v) <= (a.soft || b.soft ? 5 : 1) || Math.abs(a.v + b.v - 100) < 0.6));
  };
  const pool = [...sum.filter(x => x.cat === 'abstract').map(a => [a, [...body, ...sum.filter(x => x.cat === 'conclusion')]]), ...sum.filter(x => x.cat === 'conclusion').map(a => [a, body]), ...body.filter(x => ['discussion', 'limitations'].includes(x.cat) && x.segs || x.kind === 'mean' && x.cat === 'discussion').map(a => [a, body.filter(b => ['methods', 'results'].includes(b.cat))])];
  for (const [a, others] of pool) {
    const c = others.filter(b => same(a, b)); if (!c.length || c.some(b => agrees(a, b))) continue;
    if (many && a.kind !== 'mean' || (many && a.kind === 'mean')) continue;
    if ((a.kind === 'who' || a.kind === 'pct' || a.kind === 'mean' || /articles|documents|posts|tweets|cases|studies|judgments/.test(a.noun || '')) && a.kind !== 'pct' && lost) continue;
    if (/\bpilot|\bpre-?test/i.test(a.near + ' ' + c.map(b => b.near).join(' ')) && a.kind !== 'when') continue;
    const vals = uniq(c.map(b => a.kind === 'when' ? [b.y1, b.a, b.y2, b.b].join() : b.v)); if (vals.length > 1) continue;
    const b = c[0]; if (a.segs && others.some(o => o.kind === a.kind && agrees(a, o) && o.segs.some(x => a.segs.some(y => uniq(x).filter(w => y.includes(w)).length >= 2)))) continue;
    if (!!a.via !== !!b.via && (others.some(x => x.noun === 'interviews' && !x.via) || sum.some(x => x.noun === 'interviews' && x.via) || /\b(?:twice|again|more than once|repeat\w*|joint(?:ly)?|couples?|pairs?|in groups?|group (?:interviews?|discussions?)|focus groups?|follow-?up|second interviews?|re-?interview\w*|interviewed together|several times)\b/i.test(all))) continue;
    if (a.via && b.via) continue;
    if (a.kind === 'thing' || a.kind === 'who') {
      // parts that add up to the whole: 18 with teachers and 14 with parents are 32 interviews
      const text = (others.filter(x => x.kind === 'thing' || x.kind === 'who').map(x => x.near).join(' ') + ' ' + doc.by('methods').concat(c.map(x => x.p)).map(p => p.text).join(' ')).replace(/\b(?:Tables?|Figures?|Figs?\.?|Section|Appendix)\s+\d+|\bbetween (?:\d+|\p{L}+) and (?:\d+|\p{L}+)|\b(?:1[89]|20)\d{2}\b|\d+(?= (?:minutes|hours|years|days|weeks|months)\b)/gu, ' '), ns = uniq([...text.matchAll(new RegExp(`(?<![\\d.,])\\b(${NUM}|${NUMWORD})\\b(?!\\s?%)`, 'gi'))].map(m => toNumber(m[1]))).filter(x => x > 0 && x < 2e6), hi = Math.max(a.v, b.v), lo = Math.min(a.v, b.v);
      if (ns.some(x => lo + x === hi) || ns.some((x, i) => ns.slice(i + 1).some(y => x > 2 && y > 2 && lo + x + y === hi || x + y === hi && x !== lo && y !== lo))) continue;
      if (/\b(?:additional|further|another|supplement\w*|twice|repeat|again|re-?interview)\b/i.test(c.map(x => x.near).join(' '))) continue;
      if (hi / lo > 3) continue;
      if (a.kind === 'thing' && others.some(x => x.kind === 'thing' && x.noun === a.noun && x.v !== b.v && x.mod !== a.mod)) continue;
    }
    if (a.kind === 'when' && /\b(?:follow-?up|return(?:ed|ing)? to|second (?:visit|round|phase)|further interviews|revisit)/i.test(all)) continue;
    const key = [b.p.first, b.s, a.v, a.kind].join(); if (used.has(key)) continue; used.add(key);
    out.push({ a, b, kind: a.kind });
  }
  if (!many) for (const x of countedTwice(doc, lost)) if (!out.some(o => o.a.noun === x.a.noun)) out.push(x);
  return out;
}

// ---- any other thing that is counted twice: "212 petitions ... 1892 to 1921" and "221 petitions for the years 1892 to 1921" ----
const MEASURE = /^(?:years?|months?|weeks?|days?|hours?|minutes?|seconds?|decades?|centuries|pages?|times|miles|kilomet(?:re|er)s|met(?:re|er)s|acres|hectares|feet|inches|pounds|dollars|rupees|euros|pence|shillings|points|percentage|per|questions|items|words|lines|notes|chapters|sections|volumes|parts|tonnes|tons|litres|votes|seats|others|copies|deaths|was|is|has|his|its|this|as|us|lakhs?|crores?|millions?|thousands?|degrees|steps|stages|rounds|groups|categories|themes|codes|variables|factors|reasons|types|ways|countries|states|districts|villages|towns|cities|wives|sons|daughters|variables|standard|cases|women|men|girls|boys|places|points)$/i;
function countedTwice(doc, lost) {
  const by = new Map(), R = new RegExp(`(?<![\\d.,\\u2013$\\u00a3\\u20ac\\u20b9-])\\b(${NUM}|${NUMWORD})\\s+(?!(?:of|and|or|in|from|were|was|to|the|per)\\b)((?:\\p{Ll}[\\p{L}-]+\\s+)?)(\\p{Ll}[\\p{L}-]{2,}s)\\b(?!-)`, 'gu');
  for (const p of doc.paras) {
    if (p.small || p.after || !(SUMMARY.includes(p.cat) || BODY.includes(p.cat) || p.cat === 'intro')) continue;
    for (const [s, e] of p.sents) {
      const t = p.text.slice(s, e).replace(/\[\^[^\]]*\]/g, m => ' '.repeat(m.length)).replace(/^.*[.!?;,]"?\[\d{1,3}\]\s+(?=\p{Lu})/u, m => ' '.repeat(m.length)); if (!/[.!?]["')\]\s]*$/.test(t)) continue; const foreign = cited(t) || p.cat === 'intro';
      for (const m of t.matchAll(R)) {
        const v = toNumber(m[1]), noun = m[3].toLowerCase(); if (v < 6 || (v >= 1500 && v <= 2099 && !/,/.test(m[1])) || MEASURE.test(noun)) continue;
        const pre = t.slice(0, m.index), mod = m[2].trim(), part = /\b(?:only|another|further|additional|more|other|remaining|first|last|next|each|every|these|those|same|early|late|new)\s+(?:the\s+)?$/i.test(pre) || HEDGE.test(pre) || (t.slice(0, m.index).match(/"/g) || []).length % 2 || (mod && !PLAIN.test(mod)) || /^\s*(?:of (?:which|whom|them|these)|out of|more|fewer|each|a (?:day|week|month|year)|per\b)/i.test(t.slice(m.index + m[0].length)) || /\b(?:out of|one of|some of) the $/iu.test(pre);
        if (!by.has(noun)) by.set(noun, []); by.get(noun).push({ p, s: s + m.index, e: s + m.index + m[0].length, v, noun, cat: p.cat, part, foreign, text: m[0].trim(), corpus: new RegExp(`\\b(?:looks? at|draw(?:s|ing)? on|based on|using|uses|examin\\w+|analy[sz]\\w+|stud(?:y|ies) of|reads?|collected)\\s+(?:the\\s+|a set of\\s+|a total of\\s+)?$`, 'i').test(pre), whole: new RegExp(`\\b(?:${NUM}|${NUMWORD}) of the $`, 'i').test(pre) && /^\s*(?:[,.;]|(?:do|does|did|were|was|are|is|had|have|has|say|said|name|mention|give|gave)\b)/.test(t.slice(m.index + m[0].length)), yrs: uniq(t.match(/\b(?:1[5-9]|20)\d{2}\b/g) || []).sort().join(), words: uniq(seq(t)).filter(w => w !== stem(noun)), mk: marks(t), para: p.text });
      }
    }
  }
  const all = doc.paras.map(p => p.text).join(' '), uses = n => (all.match(new RegExp(`\\b${n.replace(/s$/, '')}s?\\b`, 'gi')) || []).length, out = [], digits = v => [...String(v)].sort().join('');
  for (const [noun, l0] of by) {
    const near = l0.filter(x => !x.foreign && !x.part).map(x => x.v), l = l0.filter(x => near.some(v => x.v / v < 20 && v / x.v < 20)); // a national total is another scale
    const vals = uniq(l.map(x => x.v)); if (vals.length !== 2 || l.some(x => x.part || x.foreign)) continue; // a third value, a part or somebody else's count: no clear conflict
    const A = l.filter(x => x.v === vals[0]), B = l.filter(x => x.v === vals[1]), hi = Math.max(...vals), lo = Math.min(...vals); if (hi / lo > 2) continue;
    if (lost && /articles|records|responses|questionnaires|entries|studies|interviews/.test(noun)) continue;
    const a = A[0], b = B[0]; if (a.p.sec === b.p.sec || !(SUMMARY.includes(a.cat) || SUMMARY.includes(b.cat))) continue;
    const ya = a.yrs, yb = b.yrs; if (ya && yb && ya !== yb) continue;
    const shared = a.words.filter(w => b.words.includes(w)).length, swap = digits(hi) === digits(lo) && lo >= 12;
    const total = ((a.corpus && SUMMARY.includes(a.cat) && b.whole) || (b.corpus && SUMMARY.includes(b.cat) && a.whole)) && lo / hi > 0.85 && !lost && uses(noun) >= 5 && (a.whole ? B : A).every(x => SUMMARY.includes(x.cat));
    if (!(shared >= 2 || (ya && ya === yb && ya.includes(',')) || swap || total)) continue; // "looks at 48 awards" and "31 of the 51 awards"
    const groups = k => k.split('|').filter(x => ['F', 'M', 'rural', 'urban', 'private', 'public', 'before', 'since', 'past'].includes(x)).join(); if (groups(a.mk) !== groups(b.mk) && !swap && !total) continue;
    const ns = uniq([...`${a.para} ${b.para}`.replace(/\b(?:\d+|\p{L}+) (?:to|or) (?:\d+|\p{L}+)\b/gu, m => new RegExp(`^(?:\\d+|${NUMWORD}) (?:to|or) (?:\\d+|${NUMWORD})$`, 'i').test(m) ? ' ' : m).matchAll(new RegExp(`(?<![\\d.,])\\b(${NUM}|${NUMWORD})\\b(?!\\s?%|\\])(?!\\s+(?:\\p{Ll}+\\s+)?(?!(?:was|is|has|${noun})\\b)\\p{Ll}{3,}s\\b)`, 'giu'))].map(m => toNumber(m[1]))).filter(x => x > 1); if (ns.includes(hi - lo) || /\b(?:later|added|closed|reopened|lost|destroyed|removed|left out|expanded|extended|by then|had (?:risen|fallen|grown))\b/i.test(a.para.slice(Math.max(0, a.s - 160), a.e + 160) + b.para.slice(Math.max(0, b.s - 160), b.e + 160))) continue;
    out.push({ a, b, kind: 'thing' });
  }
  return out;
}

// ---- tables whose row labels end in a number ("Hub 4 29 34 32 85"), and rows with a printed total ----
export function tableSums(doc) {
  const out = [], L = doc.lines, cells = (t, n) => { const k = t.trim().split(/\s+/), v = k.slice(-n), label = k.slice(0, -n).join(' '); return k.length > n && v.every(x => /^\d{1,3}(?:,\d{3})+$|^\d+$/.test(x)) && (/\p{L}/u.test(label) || /^\d{4}$|^\d+\s?[-\u2013]\s?\d+$/.test(label)) ? { label, v: v.map(x => Number(x.replace(/,/g, ''))) } : null; };
  for (let i = 3; i < L.length; i++) {
    const tm = L[i].t.match(/^(?:grand\s+)?total\s+((?:\d[\d,]*\s+)+\d[\d,]*)$/i); if (!tm) continue; const T = cells(L[i].t, tm[1].trim().split(/\s+/).length); if (!T) continue;
    const rows = []; let j = i - 1; for (; j >= 0 && i - j < 40 && L[j].page === L[i].page; j--) { const r = cells(L[j].t, T.v.length); if (!r || /total\b/i.test(r.label) || L[j].t.length > 90) break; rows.unshift({ ...r, line: L[j] }); }
    if (rows.length < 3) continue; const numbered = rows.some(r => /\d$/.test(r.label));
    const head = L[j]?.t || '', n = T.v.length, cols = T.v.map((t, c) => rows.reduce((a, r) => a + r.v[c], 0) - t), off = cols.map((d, c) => d ? c : -1).filter(c => c >= 0);
    // the header must say that the last column is a total, and the other rows must prove it
    if (n >= 3 && off.length <= 1 && /\b(?:total|all)$/i.test(head)) { const all = [...rows, { label: 'Total', v: T.v, line: L[i] }], bad = all.filter(r => r.v.slice(0, -1).reduce((a, b) => a + b, 0) !== r.v[n - 1]); if (bad.length === 1 && all.length - bad.length >= 3) { const r = bad[0], sum = r.v.slice(0, -1).reduce((a, b) => a + b, 0); if (Math.abs(sum - r.v[n - 1]) / r.v[n - 1] < 0.3) { out.push({ line: r.line, row: r.label, sum, total: r.v[n - 1], list: r.v.slice(0, -1), col: numbered && off.length === 1 && off[0] === n - 1 ? { sum: T.v[n - 1] + cols[n - 1], total: T.v[n - 1] } : null }); continue; } } }
    if (numbered && off.length === 1 && n >= 2 && Math.abs(cols[off[0]]) / Math.max(1, T.v[off[0]]) < 0.15) out.push({ line: L[i], c: off[0] + 1, rows: rows.length, sum: T.v[off[0]] + cols[off[0]], total: T.v[off[0]] });
  }
  return out;
}

// ---- a figure in the text that the table it names does not hold ----
// "would have shown 38.0%", "instead of", "if all nine were counted": a figure worked out by the authors, not one read from the table
const UNREAL = /\b(?:would|could|should|might|may|if|had|instead|rather than|otherwise|without|unless|suppos\w*|assum\w*|exclud\w*|includ\w*|leav\w+ out|adjust\w*|correct\w*|recalculat\w*|re-?count\w*|counting|calculat\w*|not (?:shown|in|given|listed|reported)|earlier|previous|another|other (?:table|survey|study)|differ\w*|points?|gap|twice|times|multipl\w*|divid\w*|sum\w*)\b/i;
const SAYS = (t, m) => /^\s*(?:also |then |clearly )?(?:shows?|gives?|lists?|reports?|presents?|indicates?|summari[sz]es|sets out)\b|^\s*[,)]/.test(t.slice(m.index + m[0].length)) || /^\s*\.?\s*$/.test(t.slice(m.index + m[0].length)) && /\b(?:shown|given|listed|reported|seen|see) in\s+$|\((?:see )?$/i.test(t.slice(0, m.index));
export function tableText(doc) {
  const caps = findCaptions(doc), out = [], claims = new Map();
  for (const p of doc.paras) {
    if (p.small || p.after || !['results', 'discussion', 'other', 'methods', 'conclusion'].includes(p.cat)) continue;
    let prevT = null;
    for (const [s, e] of p.sents) {
      const t = p.text.slice(s, e), own = [...t.matchAll(new RegExp(`(?:${LBL.table}|(?<=\\bin )table)\\s+(${ID})(?![\\p{L}\\d]|\\.\\d)`, 'gu'))], tb = own.length ? own : prevT || []; prevT = own.length === 1 && !UNREAL.test(t) ? own : null; if (tb.length !== 1 || cited(t) || UNREAL.test(t) || (own.length && !SAYS(t, own[0])) || CHG.test(t) || /\bFig|\bFigure|\bcombined|\btogether|\btaken together|\btotal|\baverage|\bin all\b|\brest\b|\bremaining/i.test(t) || CAP.test(t) && /^\s*[.:]/.test(CAP.exec(t)[4] || '')) continue;
      const id = norm(tb[0][1], 'table'); for (const m of t.matchAll(PCT)) { if (HEDGE.test(t.slice(0, m.index)) || /95\s?%/.test(m[0])) continue; if (!claims.has(id)) claims.set(id, []); claims.get(id).push({ p, s: s + m.index, e: s + m.index + m[0].length, v: parseFloat(m[1].replace(',', '.')), d: dec(m[1].replace(',', '.')), text: m[0].trim() }); }
    }
  }
  for (const [id, cs] of claims) {
    const cap = caps.strong.filter(c => c.kind === 'table' && c.id === id); if (cap.length !== 1) continue;
    const li = doc.lines.findIndex(l => l.page === cap[0].line.page && l.t.replace(/\[\^[^\]]*\]/g, '').replace(/\s+/g, ' ').trim() === cap[0].text); if (li < 0) continue;
    // rows are short lines that end in figures, directly under the caption (or directly above it)
    const row = l => { const n = l.t.match(/(?<![\d.,])\d+(?:[.,]\d+)*/g) || []; return n.length && !l.head && (l.t.length < 110 && /(?:\d%?\)?|[*\u2020-])$/.test(l.t)) && !/\p{Ll}{3,} \p{Ll}{2,} \p{Ll}{2,} \p{Ll}{2,} \p{Ll}{2,} \p{Ll}{2,} \p{Ll}{2,}/u.test(l.t); };
    const take = dir => { const r = []; let gap = 0; for (let i = li + dir; i >= 0 && i < doc.lines.length && Math.abs(i - li) < 50; i += dir) { const l = doc.lines[i]; if (CAP.test(l.t) && !PROSEV.test(CAP.exec(l.t)[4] || '')) break; if (row(l)) { r.push(l); gap = 0; } else if (++gap > (r.length ? 1 : 4)) break; } return r; };
    const rows = take(1).length >= 3 ? take(1) : take(-1); if (rows.length < 3) continue;
    const full = rows[rows.length - 1].i < doc.lines.length - 1 && doc.lines[rows[rows.length - 1].i + 1]?.page === rows[0].page; if (doc.kind === 'pdf' && !full) continue; // the table may run on to the next page
    const ns = rows.flatMap(l => (l.t.match(/(?<![\d.,])\d+(?:,\d{3})*(?:\.\d+)?/g) || []).map(x => ({ v: Number(x.replace(/,/g, '')), d: dec(x), raw: x }))); if (ns.length < 6) continue;
    const fits = c => ns.some(n => close(n.v, c.v, n.d, c.d) || close(100 - n.v, c.v, n.d, c.d) || close(n.v * 100, c.v, Math.max(0, n.d - 2), c.d)) || ns.some((a, i) => ns.some((b, j) => i !== j && (close(a.v + b.v, c.v, Math.max(0, Math.min(a.d, b.d)), c.d) || Math.abs(a.v + b.v - c.v) < 0.11 || (b.v > 0 && a.v <= b.v && Math.abs(a.v / b.v * 100 - c.v) <= 0.51 * 10 ** -c.d))));
    const good = cs.filter(fits), bad = cs.filter(c => !fits(c)); if (bad.length !== 1 || !good.length) continue;
    const c = bad[0], swap = ns.find(n => n.raw !== c.text && n.raw.replace(/\D/g, '').length > 1 && [...n.raw.replace(/\D/g, '')].sort().join('') === [...String(c.v).replace(/\D/g, '')].sort().join(''));
    if (!c.d && good.length < 2 && !swap) continue;
    out.push({ ...c, id, line: cap[0].line, near: swap?.raw || null, others: uniq(good.map(g => g.text)).slice(0, 3) });
  }
  return out;
}

// ================= findings =================
const PLACE = { intro: 'introduction', abstract: 'abstract', conclusion: 'conclusion', methods: 'methods section', results: 'findings', discussion: 'discussion', limitations: 'limitations section', other: 'body of the paper' };
export function runAgree({ doc, sample, add, occ, P, columns = [], twice }) {
  const taken = []; let n = 0;
  for (const x of disagreements(doc, sample)) {
    const { a, b } = x; if (twice && x.kind === 'who' && [twice.a.n, twice.b.n].includes(a.v) && [twice.a.n, twice.b.n].includes(b.v)) continue; // MATH-05 has it
    if (++n > 8) break; taken.push(a);
    const what = { pct: 'this share', mean: `the ${a.what}`, money: 'this sum', thing: `the number of ${a.noun}`, who: `the number of ${a.noun}`, when: `the time of the ${a.acts?.find(y => b.acts?.includes(y))}` }[x.kind];
    add('FIG-01', 'B', { occ: [occ(a.p, a.s, a.e, 26), occ(b.p, b.s, b.e, 26)], gap: `The ${PLACE[a.cat]} gives ${what} as "${a.text}". The ${PLACE[b.cat]} give${/s$/.test(PLACE[b.cat]) && b.cat !== 'limitations' ? '' : 's'} "${b.text}", and no reason for the difference was found.`, verify: `Search for "${a.text}"${P(doc.pageOf(a.p, a.s))} and "${b.text}"${P(doc.pageOf(b.p, b.s))}. Check whether both sentences are about the same thing and, if so, which figure is right.` });
  }
  for (const c of tableText(doc).slice(0, 4)) add('FIG-01', 'B', { occ: [occ(c.p, c.s, c.e, 26), { page: doc.kind === 'pdf' ? c.line.page : null, quote: c.line.t.slice(0, 160), at: [c.p.first, c.s] }], title: 'A figure differs from the table it points to', gap: `The text gives ${c.text} and points to Table ${c.id}, but that figure was not found in the table.${c.near ? ` The table has ${c.near}, with the same digits in another order.` : ''} Other figures from the same table do match (${c.others.join(', ')}).`, verify: `Open Table ${c.id}${P(doc.kind === 'pdf' ? c.line.page : null)} and look for ${c.text}. It may be a sum or share worked out from the rows.` });
  for (const t of tableSums(doc).filter(t => !(t.row && columns.some(c => c.line.i === t.line.i && Number(c.total) === Number(t.total)))).slice(0, 4)) { const pg = doc.kind === 'pdf' ? t.line.page : null; add('MATH-03', 'B', { occ: [{ page: pg, quote: t.line.t.slice(0, 160), at: [t.line.i, 0] }], title: t.row ? 'A row that does not add up to its total' : undefined, gap: t.row ? `In the row "${t.row}", ${t.list.join(' + ')} = ${t.sum}, and the table prints ${t.total}. The other rows do add up.${t.col ? ` The last column adds up to ${t.col.sum}, and the table prints ${t.col.total}.` : ''}` : `Column ${t.c} of the table: the ${t.rows} rows above "Total" add up to ${t.sum}, and the table prints ${t.total}.`, verify: `Open the table${P(pg)} and add up the ${t.row ? `row "${t.row}"` : `column`}.` }); }
  const miss = missingParts(doc), name = { table: 'table', figure: 'figure', appendix: 'appendix' };
  for (const k of ['table', 'figure', 'appendix']) for (const m of miss.filter(m => m.kind === k)) {
    if (m.skipped) { add('FIG-02', 'B', { occ: [{ page: doc.kind === 'pdf' ? m.line.page : null, quote: m.line.t.slice(0, 160), at: [0, 0] }], title: `A ${k} number is skipped`, gap: `The file has captions for ${m.found}, but none for ${m.label}, and the text does not mention it.`, verify: `Look through the ${k}s in order. Either a ${k} was left out or the later ones need new numbers.` }); continue; }
    add('FIG-02', 'B', { occ: m.hs.map(h => occ(h.p, h.s, h.e, 24)), gap: m.none ? `The text points to ${m.label}, but no appendix, annexure or supplement was found in this file.` : `The text points to ${m.label}, but no ${name[k]} with that number was found in this file. Found: ${m.found}.${m.gapped ? ` The numbering skips from one ${k} to the next at this point.` : ''}`, verify: k === 'appendix' ? `Look at the end of the paper, after the references, for ${m.label}. It may be kept online by the journal.` : `Look through the ${k}s for ${m.label}. Its caption may be part of a picture, or the number in the text may be wrong.` });
  }
  return { covers: f => taken.some(a => a.p === f.p && a.s < f.e && a.e > f.s), compared: n };
}
