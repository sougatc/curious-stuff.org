// Reference list parsing, in-text citation parsing and one-to-one matching.
import { fold, deaccent, uniq, quote } from './text.js';
import { W, NO, NONE, either } from './lang/words.js';

const Y = '(?:1[5-9]\\d{2}|20[0-4]\\d)';
const PART = "(?:(?:van|von|de|der|den|di|da|del|dos|du|la|le|el|al|bin|ibn|ten|ter|st\\.?)[ -]){0,3}";
const NAME = `${PART}\\p{Lu}[\\p{L}'\\-]+`;
const MONTH = /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?$/i;
export const ORGS = { unicef: 'united nations children', who: 'world health organi', unesco: 'united nations educational', undp: 'united nations development', unfpa: 'united nations population', ilo: 'international labour', imf: 'international monetary', oecd: 'organisation for economic', pti: 'press trust of india', ncrb: 'national crime records', nsso: 'national sample survey', nso: 'national statistic', iips: 'international institute for population', ncert: 'national council of educational', ugc: 'university grants', rbi: 'reserve bank', hrw: 'human rights watch', ons: 'office for national statistics', moe: 'ministry of education', mhrd: 'ministry of human resource', goi: 'government of india', niti: 'niti aayog' };
const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; };
const NOTNAME = new Set(('bs ad ce bce bc ah saka shaka samvat sambat hijri protocol approval permit licence license ref reference clearance january february march april may june july august september october november december spring summer autumn winter monday tuesday wednesday thursday friday saturday sunday in since by from until during after before between around circa the a an and of on at to for with as is was were are this that these those its their our we they it he she table figure fig section chapter article act bill law rules census survey round wave phase part panel model volume vol issue number no page pp year years early late mid fy q1 q2 q3 q4 covid olympics election elections budget source sources note notes see also however although while when where whereas thus hence therefore moreover further furthermore similarly finally first second third one two three constitution amendment order ordinance policy report plan agenda vision sdg cop version study data author authors adapted modified computed elaboration calculation calculations accessed retrieved total sample respondents percent per cent age aged male female n p hypothesis step appendix annex equation eq item items question no nr later earlier recently previously subsequently next then still yet indeed meanwhile likewise nevertheless nonetheless instead even only both many several some others recent such other another here there now today elsewhere again once perhaps certainly clearly notably').split(' '));
const PLACE = new Set('india delhi mumbai kolkata chennai bengaluru hyderabad london paris berlin york washington beijing tokyo brussels geneva kerala bihar gujarat punjab assam odisha rajasthan maharashtra china britain england france germany america europe africa asia brazil kenya nigeria pakistan bangladesh nepal russia ukraine japan canada australia mexico spain italy'.split(' '));

// ---------- splitting the list into entries ----------
function entryLines(doc) {
  const s = doc.refSection; if (!s) return [];
  return uniq(s.paras.flatMap(p => p.map.map(m => m[1]))).sort((a, b) => a - b).map(i => doc.lines[i]).filter(l => !l.subhead && !l.foot);
}
const startsLike = t => W('CAT', null) && /^(?:\p{Lu}[\p{L}'-]+\s(?:(?:de|del|la|las|los|y|e)\s)+\p{Lu}[\p{L}'-]+(?:\s\p{Lu}[\p{L}'-]+)?[,.]|(?:Ley|Leyes|Decreto|Real Decreto|Resoluci\u00f3n|Sentencia)\s)/u.test(t) || /^(?:\[?\d{1,3}(?:\.\]|[\].)])\s*|[\u2014\u2013_-]{2,}|["'(]?(?:(?:van|von|de|der|den|di|da|del|dos|du|la|le|el|al|bin|ibn)\s)?\p{Lu}[\p{L}'.\-]*(?:,|\s\p{Lu}|\s\(|\s(?:and|&|of|for|et)\s|\.\s|\s\/))/u.test(t) || /^\d{1,3}\s+\p{Lu}/u.test(t);

const WRAPPED = new Map(), doiEnd = s => s.replace(/[.,;)\]]+$/, '').toLowerCase();
export function join(ls) {
  let t = '';
  for (const l of ls) {
    const s = l.t;
    if (!t) t = s;
    else if (/\b10\.\d{4,9}\/\S*[a-z]-$/i.test(t) && /^[a-z]/.test(s)) { const head = t.match(/\b10\.\d{4,9}\/\S*$/)[0].slice(0, -1), tail = s.match(/^\S+/)[0]; WRAPPED.set(doiEnd(head + tail), doiEnd(head + '-' + tail)); t = t.slice(0, -1) + s; } // the hyphen may belong to the DOI, so both forms are kept
    else if (/[a-z]-$/.test(t) && /^[a-z]/.test(s) && !/https?:\S*$/.test(t)) t = t.slice(0, -1) + s;
    else if (/(?:https?:\/\/|doi\.org\/|\b10\.\d{4,9}\/|www\.|doi:\s?)\S*$/i.test(t) && !/[,;)\]]$/.test(t) && !/^(?:accessed|retrieved|last|and|or|in|on|the|archived|\(|\[|[A-Z][a-z]+(?:[ ,.]|$))/.test(s) && (/[/._\-=&?%]$/.test(t) || /^[\w%./?=&#~+-]*[\d/._=&-][\w%./?=&#~+-]*(?:[\s.,;)]|$)/.test(s)) && !(/\.$/.test(t) && /^(?:19|20)\d\d\b/.test(s))) t += s;
    else if (/[\u2013/]$/.test(t) || /[A-Za-z]-$/.test(t)) t += s;
    else t += ' ' + s;
  }
  return t.replace(/\[\^[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
}

function split(doc) {
  const ls = entryLines(doc); if (!ls.length) return { style: 'none', groups: [] };
  const numOf = l => { const m = W('CAT', null) && l.t.match(/^(\d{1,3})\.(?=\p{Lu})/u) || l.t.match(/^\[?(\d{1,3})(?:\.?\]|\.(?=\s)|\)|(?=\s+\p{Lu}))/u); return m ? Number(m[1]) : null; };
  // numbered list: 1, 2, 3 in order
  let want = 1, hits = 0; const starts = new Set();
  ls.forEach((l, i) => { const n = numOf(l); if (n === want || (n !== null && hits > 3 && n > want && n <= want + 2)) { starts.add(i); want = n + 1; hits++; } });
  const numbered = hits >= 4 && hits >= ls.length / 9;
  const groups = []; let cur = null;
  const isPdf = doc.kind === 'pdf';
  let hang = false, gaps = false;
  if (!numbered && isPdf) {
    const at = ls.filter(l => Math.abs(l.indent) < 3).length, inn = ls.filter(l => l.indent > 6 && l.indent < 60).length;
    hang = inn >= ls.length * 0.2 && at >= ls.length * 0.12;
    if (!hang) { const g = ls.filter(l => !l.top && l.gap > 1.22).length; gaps = g >= ls.length * 0.12; }
  }
  const multiBlank = !isPdf && ls.filter(l => l.blankBefore).length > ls.length * 0.3 && !(W('CAT', null) && ls.filter(l => l.blankBefore).length < 2);
  ls.forEach((l, i) => {
    const p = ls[i - 1]; let st;
    if (numbered) st = starts.has(i);
    else if (!p) st = true;
    else if (hang) st = Math.abs(l.indent) < 3 && (startsLike(l.t) || /^\p{Lu}/u.test(l.t));
    else if (gaps) st = l.top ? startsLike(l.t) && /[.\d/)\]]$/.test(p.t) && /\b(?:1[5-9]|20)\d{2}/.test(l.t + (ls[i + 1]?.t || '')) : l.gap > 1.22;
    else if (multiBlank) st = !!l.blankBefore;
    else st = startsLike(l.t) && (!isPdf || /(?:[.\d/)\]]|\bpress|[a-z]{2}\/?\S*)$/i.test(p.t)) && /\b(?:1[5-9]|20)\d{2}[a-z]?\b|n\.d\./.test((l.t + ' ' + (isPdf ? ls[i + 1]?.t || '' : '')).slice(0, 260));
    if (st || !cur) { cur = [l]; groups.push(cur); } else cur.push(l);
  });
  return { style: numbered ? 'numbered' : 'author', groups };
}

const CORP = /\b(?:university|ministry|government|office|organi[sz]ation|commission|committee|council|bank|institute|association|agency|department|bureau|board|foundation|watch|trust|centre|center|network|union|nations|amnesty|society|court|federation|statistics|survey|international|news|times|hindu|express|telegraph|reuters|bbc|press|guardian|post|wire|print|daily|herald|tribune|chronicle|desk|correspondent|unicef|unesco|undp|who|oecd|imf|aishe|nsso|nfhs)\b/i;
export function acronym(s) { return s.split(/[\s/-]+/).filter(w => /^[A-Z]/.test(w) && !/^(?:Of|For|And|The|In)$/.test(w)).map(w => w[0]).join(''); }

export function parseEntry(raw, n) {
  let t = raw.replace(/^\[?\d{1,3}(?:\.\]|[\].)])\s*/, '').replace(/^\d{1,3}\s+(?=\p{Lu})/u, '');
  const r = { n, raw, authors: [], keys: [], year: null, suffix: '', years: [], title: '', doi: null, url: null, corporate: false };
  const d = t.match(/\b(10\.\d{4,9}\/[^\s"<>]+)/); if (d) { r.doi = doiEnd(d[1]); if (WRAPPED.has(r.doi)) r.doi_alt = WRAPPED.get(r.doi); }
  const u = t.match(/\b(?:https?:\/\/|www\.)[^\s<>"]+/i); if (u) r.url = u[0].replace(/[.,;)\]]+$/, '');
  if (/^https?:\/\/(?:dx\.)?doi\.org/i.test(r.url || '')) r.doiUrl = true;
  // year: in brackets near the front, else first bare year near the front, else last year in the entry
  const clean = t.replace(/https?:\/\/\S+/g, ' ').replace(/\b10\.\d{4,9}\/\S+/g, ' ');
  let m = clean.slice(0, 420).match(new RegExp(`[([]\\s*(?:\\d{1,2}\\s+)?(?:\\p{L}+\\.?\\s+(?:\\d{1,2},?\\s+)?)?(${Y})([a-z])?(?:\\s*[\\/,;\\u2013-]\\s*(?:\\p{L}+\\s*)?(${Y}|\\d{1,2})?)?[^)\\]]{0,24}[)\\]]`, 'u'));
  if (!m) m = clean.slice(0, 260).match(new RegExp(`(?:^|[\\s.,])(${Y})([a-z])?(?=[.,:;\\s])`, 'u'));
  if (m && m.index > 320 && !/^\s*[([]/.test(m[0])) m = null;
  let head = '', rest = clean;
  if (m) { r.year = Number(m[1]); r.suffix = m[2] || ''; head = clean.slice(0, m.index); rest = clean.slice(m.index + m[0].length); }
  const nd = !m && clean.match(W('nd', /[([]?\b(n\.d\.?|forthcoming|in press)[a-z]?\b[)\]]?/i));
  if (nd) { r.nd = nd[1].toLowerCase(); head = clean.slice(0, nd.index); rest = clean.slice(nd.index + nd[0].length); }
  // author-date styles keep authors before the year; note and MLA styles put the year last
  const lateYear = head.length > 170 || /["\u201c]/.test(head) || (/:\s/.test(head) && head.length > 80);
  r.late = lateYear;
  if (lateYear || !head.trim()) { const q = clean.search(/["\u201c]|(?<=[\p{Ll}\d)]{2})\.\s+(?=\p{Lu}[^.]{12,})/u); const h = q > 0 ? clean.slice(0, q + 1) : clean.slice(0, 80); rest = clean.slice(h.length - 1); head = h; }
  r.years = uniq([...clean.matchAll(new RegExp(`(?<![\\d\\u2013-])(${Y})(?![\\d])`, 'g'))].map(x => Number(x[1])));
  head = head.replace(W('EDS', /\((?:eds?|hrsg|trans|orgs?|comp)\.?\)?[\s.,]*$/i), '').replace(/[\s.,(:\[]+$/, '').trim();
  if (/^[\u2014\u2013_-]{2,}/.test(head) || /^[\u2014\u2013_-]{2,}/.test(t)) r.same = true;
  const CO = either('CORP', CORP).test(head) && !/,\s*\p{Lu}\.(?:\s*\p{Lu}\.)*(?:,|$|\s)/u.test(head);
  if (CO) { r.corporate = true; r.authors = [head.slice(0, 120)]; }
  else {
    const toks = head.replace(/\bet al\.?/g, '').split(/\s*(?:;|&|\band\b|\bund\b|\/|\by\b|\be\b(?=\s\p{Lu}))\s*/u).flatMap(x => x.split(/\s*,\s*/)).map(x => x.trim()).filter(Boolean);
    for (const k of toks) {
      if (/^(?:\p{Lu}\.?[\s-]?){1,4}$/u.test(k) && !/^\p{Lu}[\p{Ll}]/u.test(k)) continue; // initials
      const w = k.replace(/\b(?:\p{Lu}\.\s?-?)+/gu, ' ').replace(/\b(?:eds?|jr|sr|trans)\b\.?/gi, ' ').trim();
      if (/^\p{L}/u.test(w)) r.authors.push(w);
    }
  }
  const sur = a => { // surname from "Surname", "Surname Given" or "Given Surname"
    const p = a.replace(/\s+\p{Lu}{1,3}$/u, '').split(/\s+/); return p; };
  r.keys = r.corporate ? [] : uniq(r.authors.flatMap(a => sur(a).map(fold))).filter(k => k.length > 1);
  const first = r.authors[0] || '';
  const fam = head.match(new RegExp(`^(${NAME}(?:[ -]${NAME})?)\\s*,`, 'u'));
  r.first = r.corporate ? first : fam ? fam[1] : sur(first)[/^(?:\p{Lu}\.\s*)+\p{Lu}\p{Ll}/u.test(head) ? sur(first).length - 1 : 0] || first;
  r.firstKeys = r.corporate ? uniq([fold(first), ...[...first.matchAll(/\(([A-Z][A-Za-z-]{1,11})\)/g)].map(x => fold(x[1])), fold(acronym(first.replace(/\([^)]*\)/g, '')))]).filter(k => k.length > 1)
    : uniq([fold(r.first), ...r.first.split(/[\s-]+/).filter(w => /^\p{Lu}/u.test(w)).map(fold), fam ? '' : fold(sur(first)[sur(first).length - 1] || '')]).filter(k => k.length > 1);
  let title = rest.replace(/^[\s).,:;\]\u2013\u2014-]+/, '');
  const q = title.match(/^["\u201c'](.{8,300}?)["\u201d'](?=[\s.,]|$)/) || clean.match(/["\u201c](.{12,300}?)[.,]?["\u201d]/);
  title = q && (lateYear || title.startsWith(q[0][0])) ? q[1] : title.split(/(?<=[\p{Ll}\d)?!]{2})[.?!](?:\s|$)/u)[0];
  r.title = title.replace(/[\s.,]+$/, '').slice(0, 300);
  r.rest = rest;
  return r;
}

export function parseReferences(doc) {
  const { style, groups } = split(doc);
  const list = []; let prev = null;
  for (const g of groups) {
    let raw = join(g); const ends = g.slice(0, -1).map(l => l.t.match(/\b10\.(?:\d{4,9}(?:\/\S*)?)?$/)?.[0]).filter(Boolean); // a DOI that runs on to the next line has no real gap
    for (const e of ends) { const at = raw.indexOf(e + ' '), nx = at < 0 ? '' : raw.slice(at + e.length + 1).match(/^\S*/)[0]; if (/^(?:\/|10\.$)/.test(nx) || (/[./]$|\.\d{4,9}$/.test(e) && /\d/.test(nx) && !/^(?:19|20)\d\d\b/.test(nx) && !/^https?:/.test(nx))) raw = raw.slice(0, at + e.length) + raw.slice(at + e.length + 1); }
    if (raw.length < 18 || !/\p{L}{3}/u.test(raw)) continue;
    if (style === 'numbered' && W('CAT', null) && !/^\[?\d{1,3}/.test(raw)) continue; // a running head between two pages of the list
    const num = style === 'numbered' ? Number(raw.match(/^\[?(\d{1,3})/)?.[1]) : null;
    const r = parseEntry(raw, list.length + 1); r.num = num; r.page = g[0].page; r.lines = g.map(l => l.i); r.doiEnds = ends;
    if (r.same && prev) { r.authors = prev.authors; r.keys = prev.keys; r.first = prev.first; r.firstKeys = prev.firstKeys; r.corporate = prev.corporate; }
    r.label = `${r.corporate ? (r.first.length > 46 ? (acronym(r.first) || r.first.slice(0, 44)) : r.first) : deaccentKeep(r.first)}${!r.corporate && r.authors.length > 2 ? ' et al.' : ''} (${r.year ? r.year + r.suffix : r.nd || 'no date'})`;
    prev = r; list.push(r);
  }
  const good = list.filter(r => (r.year || r.nd) && r.firstKeys?.length && r.raw.length < 900).length;
  return { style, list, quality: list.length ? good / list.length : 0 };
}
const deaccentKeep = s => s.replace(/\s+/g, ' ').trim();

// ---------- in-text citations ----------
const LEAD = /^(?:see|cf\.?|e\.g\.,?|i\.e\.,?|for example,?|for instance,?|see also|also|and|as|in|quoted in|cited in|as cited in|following|after|from|by|inter alia,?|notably|both|especially|particularly|compare|contra|adapted from|based on|source:?|see,? for (?:example|instance),?|here|but|or|drawing on|per|according to)\s+/i;
const citeForms = (AND, OTH) => {
const YEARS = `(${Y}[a-z]?(?:\\s*[/\\[(]\\s*${Y}\\s*[)\\]]?)?(?:\\s*(?:,|;|${AND}|&)\\s*${Y}[a-z]?(?![\\d]))*)`;
const AUTH = `(?<![\\p{L}])(${NAME}(?:(?:,\\s*(?:${AND}\\s+|&\\s*)?|\\s+${AND}\\s+|\\s*&\\s*|\\s*\\/\\s*|\\s+)(?:\\p{Lu}\\.\\s*)*${NAME}){0,9}(?:,?\\s+(?:et\\s+al|${OTH})\\.?)?)(?:'s?|s')?`;
const reNarr = new RegExp(`${AUTH}\\s*[([]\\s*${YEARS}([^)\\]]{0,60})[)\\]]`, 'gu');
const reIn = new RegExp(`${AUTH}\\s*[,:]?\\s*[([]?${YEARS}`, 'gu');
return { YEARS, reNarr, reIn };
};
const EN_FORMS = citeForms('and', 'and others|and colleagues'), FORMS = new Map();
const forms = () => { const a = W('AND', null); if (!a) return EN_FORMS; if (!FORMS.has(a)) FORMS.set(a, citeForms(a, W('OTHERS', 'and others'))); return FORMS.get(a); };

// a bracket after these words is an interval, a crystal plane or a vector, not a citation
const MATHY = /(?:\b(?:range|interval|domain|plane|direction|axis|orientation|facet|vector|matrix|array|seed|bounds?)s?(?: (?:of|is|was|from|in|over|along|=))?|[=\u2208\u2264\u2265<>\u00d7]|\b(?:along|within|between|over) (?:the )?|(?<!\p{L})\p{Ll} in)\s*$/iu;
export function parseCitations(doc, refs) {
  const cites = [], secondary = [], { YEARS, reNarr, reIn } = forms(), ORG2 = { ...ORGS, ...W('ORGS', {}) }, notName = x => NOTNAME.has(x) || W('NOTNAME', NONE).has(x), ETAL = W('ETAL', null);
  const numbered = refs.style === 'numbered';
  const srcs = doc.paras.filter(p => p.cat !== 'keywords' && !(p.cat === 'front'));
  const spc = s => ' ' + deaccent(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const orgs = refs.list.filter(r => r.corporate || / v\.? /.test(r.raw.slice(0, 80))).map(r => ({ r, n: r.corporate ? r.first : r.raw.split(/\s*\(/)[0] })).filter(o => o.n.length > 2);
  let altId = 0;
  const push = (p, idx, len, names, years, form, tail) => {
    const alt = /\d{4}[a-z]?\s*[\/\[(]\s*\d{4}/.test(years) ? ++altId : 0; // "1999/2001": two editions of one work
    if (/^[\u2013-]\d{2}(?!\d)/.test(p.text.slice(idx + len))) return; // a survey round such as 2022-23
    if (p.small || p.cat === 'notes') { if (/^\(\p{Lu}[\p{L} ]+,? \d{4}\)/u.test(p.text.slice(idx - 1, idx + len + 1)) && !names.includes(' ')) return; } // (Dublin, 1984) in a note
    let a = names.replace(/\s+/g, ' ').trim(); const etal = /\bet\s+al|and others|and colleagues/.test(a) || !!ETAL?.test(a); if (ETAL) a = a.replace(ETAL, '');
    a = a.replace(/,?\s*(?:et\s+al|and others|and colleagues)\.?$/, '').replace(/'s?$/, '');
    let parts = a.split(W('and', /\s*(?:,|&|\/|\band\b)\s*/)).filter(Boolean);
    while (parts.length && parts[0].split(' ').every(w => NOTNAME.has(w.toLowerCase().replace(/\W/g, '')) || W('NOTNAME', NONE).has(w.toLowerCase().replace(/[^\p{L}]/gu, '')))) parts.shift();
    if (!parts.length) return;
    // drop sentence openers glued to a narrative name ("While Scott")
    const w = parts[0].split(' '); while (w.length > 1 && notName(w[0].toLowerCase())) w.shift(); parts[0] = w.join(' ');
    const last = parts[parts.length - 1].split(' ').pop();
    if (MONTH.test(last) || NOTNAME.has(last.toLowerCase().replace(/[^\p{L}]/gu, '')) || !/ /.test(parts[parts.length - 1]) && notName(last.toLowerCase().replace(/[^\p{L}]/gu, '')) || W('lawish', NO).test(a)) return;
    if (/\b(?:Act|Bill|Rules|Census|Constitution|Code|Ordinance|Treaty|Convention|Agreement|Resolution|Directive|Regulation|Survey|Round|Award|Games|Cup|Budget|Scheme|Mission|Yojana|Judgment|Amendment|Report|Conference|Summit|Election|Elections|Commission)$/.test(a)) { if (form !== 'paren' || !/\bCommission$|\bSurvey$/.test(a)) return; }
    for (const y of years.matchAll(new RegExp(`(${Y})([a-z])?`, 'g'))) cites.push({ names: parts, etal, year: Number(y[1]), suffix: y[2] || '', alt, p, idx, end: idx + len, form, page: /(?::\s*\d|\bpp?\.?\s*\d|,\s*\d{1,4}(?:\s*[\u2013-]\s*\d+)?\s*$|\bch(?:ap(?:ter)?)?\.?\s*\d)/i.test(tail || ''), key: uniq(parts.flatMap(n => [fold(n), ...n.split(/[\s-]+/).filter(x => /^\p{Lu}/u.test(x)).map(fold)])), text: p.text.slice(idx, idx + len) });
  };
  for (const p of srcs) {
    const t = W('CAT', null) ? p.text.replace(/\[(\p{Lu}[\p{Lu}\p{L}-]{1,11})\]/gu, '($1)') : p.text; // "(Instituto Nacional [INE], 2022)"
    if (numbered) {
      for (const m of t.matchAll(/\[((?:\d{1,3})(?:\s*(?:[,;]|[\u2013\u2014-]{1,3})\s*\d{1,3})*)(?:,?\s*pp?\.[^\]]*)?\]/g)) if (!MATHY.test(t.slice(Math.max(0, m.index - 40), m.index)) && !/^\s*(?:direction|plane|axis|orientation|zone)\b/i.test(t.slice(m.index + m[0].length))) addNums(m[1], m.index, m[0].length, p, 'bracket');
      for (const m of t.matchAll(/\[\^([\d,\s\u2013-]+)\]/g)) addNums(m[1], m.index, m[0].length, p, 'super');
      for (const m of t.matchAll(/\[\^(?:[\d,\s]*,)?(\d{1,3})[\u2013\u2014\u2212-]*\]\s*[\u2013\u2014\u2212-]*\s*\[\^[\u2013\u2014\u2212-]*(\d{1,3})[\d,\s]*\]/g)) if (/[\u2013\u2014\u2212-]/.test(m[0]) && Number(m[2]) > Number(m[1])) addNums(m[1] + '-' + m[2], m.index, m[0].length, p, 'super');
      for (const m of t.matchAll(/\((\d{1,3}(?:\s*[,\u2013-]\s*\d{1,3})*)\)/g)) if (!W('numsAside', false) || !/(?:^|[\s(])[\d.,]+\s*%?\s*$/.test(t.slice(0, m.index)) && !/\d\s*$/.test(t.slice(0, m.index).replace(/\([^)]*\)\s*$/, '')) && !(x => x.length === 2 && x[0] >= x[1])(m[1].split(',').map(Number))) addNums(m[1], m.index, m[0].length, p, 'round', t[m.index - 1] === ' ' && /\d\s*$/.test(t.slice(0, m.index)));
    }
    // parenthetical groups
    const taken = [];
    for (const g of t.matchAll(/[([]([^()[\]]*(?:\([^()]*\)[^()[\]]*)?)[)\]]/g)) {
      const inner = g[1]; if (inner.length > 600 || !new RegExp(Y).test(inner) || !/\p{Lu}\p{Ll}|\p{Lu}{2}/u.test(inner)) continue;
      let off = g.index + 1;
      for (const seg of inner.split(/(;)/)) {
        const sec = /\b(?:quoted|cited|as cited|quoted from|qtd\.?)\s+(?:in|from)\b/i.test(seg) || W('sec', NO).test(seg); let s = seg, o = off, k; off += seg.length;
        const ws = s.match(/^\s*/)[0].length; s = s.slice(ws); o += ws;
        while ((k = s.match(LEAD) || s.match(W('LEAD', NO)))) { s = s.slice(k[0].length); o += k[0].length; }
        // organisations and court cases are matched against the list first, by full name or initials
        const ss = spc(s), org = orgs.find(({ r, n }) => { const y = r.year ? String(r.year) : ''; return y && ss.includes(' ' + y) && [n, n.replace(/^the /i, ''), acronym(n), n.match(/\(([A-Z]{2,})\)/)?.[1], Object.keys(ORG2).find(k => spc(n).startsWith(' ' + ORG2[k]))].some(k => k && k.length > 2 && ss.startsWith(spc(k)) && spc(s.slice(0, s.search(/\d{4}/))).trim().length <= spc(k).trim().length + 12); });
        if (org) { const ym = [...s.matchAll(new RegExp(`(${Y})([a-z])?`, 'g'))]; for (const y of ym) cites.push({ names: [org.n], year: Number(y[1]), suffix: y[2] || '', p, idx: o, end: o + s.length, form: 'paren', key: uniq([fold(org.n), ...org.r.firstKeys]), corp: true, orgRef: org.r, page: /(?::\s*\d|\bpp?\.?\s*\d)/.test(s), text: s }); taken.push([g.index, g.index + g[0].length]); continue; }
        reIn.lastIndex = 0; let m; const ms = []; while ((m = reIn.exec(s))) ms.push(m);
        if (!ms.length) { // corporate or unusual names: "(Press Trust of India 2025a)"
          const c = s.match(new RegExp(`^([\\p{Lu}][^;\\d]{2,90}?),?\\s+${YEARS}`, 'u'));
          if (c && !W('lawish', NO).test(c[1]) && !/^No\b|^(?:Ref|Grant|Report|Order|Art|Sec)\b/.test(c[1]) && !/^[\u2013-]\d/.test(s.slice(c[0].length)) && !/[.!?]\s/.test(c[1]) && c[1].split(' ').length <= 10) { const w = c[1].split(' '); if (!MONTH.test(w[w.length - 1])) cites.push(...[...c[2].matchAll(new RegExp(`(${Y})([a-z])?`, 'g'))].map(y => ({ names: [c[1]], year: Number(y[1]), suffix: y[2] || '', p, idx: o, end: o + c[0].length, form: 'paren', key: uniq([fold(c[1]), fold(acronym(c[1])), ...c[1].split(/\s+/).filter(x => /^\p{Lu}/u.test(x)).map(fold)]), corp: true, page: /(?::\s*\d|\bpp?\.?\s*\d)/.test(s.slice(c[0].length)), text: c[0] }))); }
          continue;
        }
        ms.forEach((x, i) => push(p, o + x.index, x[0].length, x[1], x[2], 'paren', s.slice(x.index + x[0].length, ms[i + 1]?.index)));
        if (sec) secondary.push({ p, idx: g.index, end: g.index + g[0].length });
        taken.push([g.index, g.index + g[0].length]);
      }
    }
    reNarr.lastIndex = 0;
    for (const m of t.matchAll(reNarr)) if (!taken.some(([a, b]) => m.index >= a && m.index + m[0].length <= b)) push(p, m.index, m[0].length, m[1], m[2], 'narr', m[3]);
    for (const m of [...t.matchAll(/\b(?:quoted|cited|as cited) in\s+\p{Lu}[\p{L}'-]+/gu), ...(W('sec2', null) ? t.matchAll(W('sec2')) : [])]) if (!secondary.some(s => s.p === p && m.index >= s.idx && m.index <= s.end)) secondary.push({ p, idx: m.index, end: m.index + m[0].length });
  }
  function addNums(s, idx, len, p, form, cell) {
    if (cell) return; // "73 (89)" in a table is a count with its share, not a citation
    const out = []; for (const part of s.split(/[,;]/)) { const [a, b] = part.split(/[\u2013\u2014-]+/).map(x => parseInt(x, 10)); if (b > a && b - a < 40) for (let i = a; i <= b; i++) out.push(i); else if (a) out.push(a); }
    for (const num of out) cites.push({ num, p, idx, end: idx + len, form, text: p.text.slice(idx, idx + len), names: [], key: [] });
  }
  return { cites, secondary };
}

// ---------- matching ----------
export function matchCitations(doc, refs, cit) {
  const { list } = refs, body = doc.paras.filter(p => p.cat !== 'front').map(p => p.text).join(' ');
  const bodyFold = ' ' + deaccent(body).toLowerCase().replace(/'s\b/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ';
  const refFold = ' ' + deaccent(list.map(r => r.raw).join(' ')).toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
  const spaced = s => ' ' + deaccent(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  for (const r of list) r.cites = [];
  const unmatched = [], mismatch = [];
  const numForms = new Map(); for (const c of cit.cites) if (c.num) numForms.set(c.form, (numForms.get(c.form) || 0) + 1);
  const numForm = [...numForms].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (refs.style === 'numbered' && numForm) {
    const byNum = new Map(list.map(r => [r.num, r]));
    const max = Math.max(...list.map(r => r.num || 0));
    for (const c of cit.cites) if (c.num && c.form === numForm) { const r = byNum.get(c.num); if (r) r.cites.push(c); else if (c.num > max && c.num <= max + 60) unmatched.push(c); }
    const used = list.filter(r => r.cites.length).length;
    return { mode: 'numbered', form: numForm, coverage: list.length ? used / list.length : 0, unmatched, mismatch, uncited: list.filter(r => !r.cites.length), softUncited: [] };
  }
  const nameHit = (c, r) => c.key.some(k => r.firstKeys.includes(k)) || (r.corporate && c.names.some(n => { const a = fold(n), b = fold(r.first); return a.length > 3 && (b.startsWith(a) || a.startsWith(b)); }));
  const anyHit = (c, r) => c.key.some(k => r.keys.includes(k));
  // a title that ends in a year, then its year of publication: "Crime in Example 2024, 2026" is one citation
  const titled = (c, r) => spaced(r.raw).includes(spaced(c.names[0] + ' ' + c.year)) || spaced(r.raw).includes(spaced(c.text.replace(/[\s,;]+\d{4}[a-z]?\s*$/, '')));
  const extra = new Set();
  for (const c of cit.cites) if (!c.num) { const mate = cit.cites.find(d => d !== c && !d.num && d.p === c.p && d.idx === c.idx && d.year > c.year); if (!mate) continue; const r = list.find(r => r.year === mate.year && titled(c, r)); if (r) { extra.add(c); mate.titleRef = r; } }
  if (extra.size) cit.cites = cit.cites.filter(c => !extra.has(c));
  const authorCites = cit.cites.filter(c => !c.num);
  for (const c of authorCites) {
    if (c.titleRef) { c.titleRef.cites.push(c); c.ref = c.titleRef; continue; }
    const named = list.filter(r => nameHit(c, r));
    if (c.orgRef) { const same = list.filter(r => r.year === c.year && r.first === c.orgRef.first), h = same.find(r => r.suffix === c.suffix) || same[0]; if (h) { h.cites.push(c); c.ref = h; continue; } }
    let hit = named.filter(r => r.year === c.year && (!c.suffix || !r.suffix || c.suffix === r.suffix));
    if (!hit.length) hit = named.filter(r => r.years.includes(c.year) && !r.suffix);
    if (!hit.length) hit = list.filter(r => r.year === c.year && anyHit(c, r) && !c.etal).slice(0, 1);
    if (!hit.length && c.corp) hit = list.filter(r => r.year === c.year && spaced(r.raw).includes(spaced(c.names[0]))).slice(0, 1);
    // a newspaper or body named in the text, whose entry opens with the headline
    if (!hit.length && (c.names[0].includes(' ') || either('CORP', CORP).test(c.names[0]))) hit = list.filter(r => r.year === c.year && spaced(r.raw).includes(spaced(c.names[0].replace(/^The /, '')))).slice(0, 1);
    if (!hit.length) hit = named.filter(r => r.nd).slice(0, 1);
    if (hit.length) { if (hit.length > 1 && c.names.length > 1) { const k2 = fold(c.names[1]); const h2 = hit.filter(r => r.keys.includes(k2)); if (h2.length) hit = h2; } else if (hit.length > 1 && !c.etal && c.names.length === 1) { const solo = hit.filter(r => r.authors.length === 1); if (solo.length) hit = solo; } hit[0].cites.push(c); c.ref = hit[0]; c.also = hit.slice(1); for (const h of c.also) h.maybe = true; }
    else if (named.length) mismatch.push({ c, refs: named });
    else unmatched.push(c);
  }
  // initials used in the text for a body named in full in the list, and sentence openers glued to a name
  for (const c of [...unmatched]) { const abbr = c.names[0].split(/\s+/).filter(x => /^[A-Z][A-Za-z]*[A-Z][A-Za-z]*$/.test(x) && x.length >= 3 && x.length <= 7 && (x.match(/[A-Z]/g) || []).length >= 2); if (!abbr.length) continue;
    const r = list.find(r => r.corporate && (r.year === c.year || r.years.includes(c.year)) && abbr.some(x => { const X = x.toUpperCase(), n = r.first.replace(/^(?:the|U\.?\s?S\.?(?:\s?A\.?)?|U\.?\s?K\.?|United States|Government of \p{Lu}\p{L}+)[\s,.]+/iu, ''), a = acronym(n).toUpperCase(), b = n.match(/\b(?:of|for)\b.*/) ? acronym(n.replace(/^.*?\b(?:of|for)\s+/, '')).toUpperCase() : ''; const o = { ...ORGS, ...W('ORGS', {}) }[x.toLowerCase()]; return a === X || b === X || (o && spaced(r.first).includes(' ' + o)); }));
    if (r) { r.cites.push(c); c.ref = r; unmatched.splice(unmatched.indexOf(c), 1); } }
  // a year range or a birth year after a name is a life, a reign or a period, never a citation
  const life = c => { const y = c.p.text.slice(c.idx, c.end + 12); return new RegExp(`${c.year}\\s*[\\u2013\\u2014-]\\s*(?:\\d{2,4}|present|\\))`).test(y) || new RegExp(`\\b(?:b|d|r|c|ca|born|died|reigned|est|founded)\\.?\\s*${c.year}`, 'i').test(y); };
  for (const c of [...unmatched]) if (life(c)) unmatched.splice(unmatched.indexOf(c), 1);
  for (const m of [...mismatch]) if (life(m.c) || (m.c.alt && authorCites.some(d => d !== m.c && d.alt === m.c.alt && d.ref))) mismatch.splice(mismatch.indexOf(m), 1);
  // one letter out: the same work under two spellings, not two defects
  const spelling = [];
  for (const c of [...unmatched]) { if (c.corp) continue; const k = fold(c.names[0]); if (k.length < 5) continue; const r = list.find(r => !r.cites.length && !r.corporate && r.year === c.year && r.firstKeys.some(f => f.length >= 5 && lev(f, k) <= (k.length >= 9 ? 2 : 1))) || spelling.find(x => x.r.year === c.year && fold(x.c.names[0]) === k)?.r; if (r) { r.cites.push(c); c.ref = r; spelling.push({ c, r }); unmatched.splice(unmatched.indexOf(c), 1); } }
  const uncited = [], softUncited = [];
  for (const r of list) if (!r.cites.length) {
    if (W('CAT', null) && /^(?:Ley|Leyes|Decreto|Real Decreto|Resolución|Sentencia|Constitución|Código)\s/.test(r.raw)) continue; // laws are cited by number, not by name and year
    const names = r.corporate ? uniq([r.first, ...r.firstKeys.filter(k => k.length >= 3)]) : [r.first, ...r.first.split(/\s+/).filter(w => w.length > 2)];
    const seen = names.some(n => n && bodyFold.includes(spaced(n))) || r.maybe || (r.corporate && r.url && bodyFold.includes(spaced(r.first.split(/\s+/).slice(0, 2).join(' '))));
    (seen || !r.firstKeys.length || (!r.year && !r.nd) ? softUncited : uncited).push(r);
  }
  // Tier A needs a sign that a person is being cited. Events, laws, films and cases also take the form "Name (year)".
  const STRONG = either('STRONG', /^[)\]]?,?\s*(?:(?:who|also|has|have|had|further|rightly|later|thus|similarly|therefore)\s+){0,2}(?:argu(?:e|ed|es|ing)|not(?:es|ed|ing)|writ(?:e|es|ing)|wrote|claim|contend|observ|maintain|insist|propos|agree|disagree|theori[sz]|ma(?:kes?|de) (?:the|a|an) (?:same |similar |related |further )?(?:point|case|argument|claim))/i), WEAK = either('WEAK', /^[)\]]?,?\s*(?:(?:who|also|has|have|had|further)\s+){0,2}(?:finds?\b|found (?:that|no)\b|studie[sd]\b|analy[sz]es?\b|analy[sz]ed\b|estimate[sd]?\b|measure[sd]?\b)/i);
  const LEADS = either('LEADS', /\b(?:follow(?:s|ing|ed)?|according to|draw(?:s|ing|n)? on|builds?(?:ing)? on|(?:argued|proposed|shown|developed|coined|described|found|noted) by|work of|borrow(?:s|ed|ing)? from|see|cf\.?|contra|in line with|echo(?:es|ing)?)\s+$/i);
  const EVENTN = either('EVENTN', /\b(?:elections?|riots?|judg(?:e)?ment|case|film|novel|act|war|battle|crisis|movement|ruling|verdict|pogrom|earthquake|floods?|cyclone|hurricane|storm|pandemic|treaty|referendum|book|play|song|painting|poem|law|campaign|protests?|massacre|rebellion|mutiny|famine|festival|match|vote|polls?|attacks?|bombings?|scandal|strike|operation|programme|scheme|project|policy|speech|disaster|revolution|coup|independence|partition|emergency|summit|exhibition|album|series|judges?|court|ruled|emperor|king|queen|president|minister|poet|painter)\b/i);
  const EVENT = new Set('brexit emergency partition independence katrina plassey vishaka holocaust watergate chernobyl fukushima bhopal godhra ayodhya babri kargil tiananmen woodstock hiroshima nagasaki vietnam korea suez windrush stonewall selma ferguson charlottesville grenfell hillsborough chilcot roe miranda obergefell shah godan sholay'.split(' '));
  const matchedParen = authorCites.filter(c => c.ref && c.form === 'paren').length;
  const clearCite = c => {
    const t = c.p.text, pre = t.slice(Math.max(0, c.idx - 60), c.idx), post = t.slice(c.end, c.end + 60), nm = c.names[0], w = nm.split(/\s+/).filter(x => !/^\p{Lu}\.?$/u.test(x));
    if (c.etal || c.page) return true; if (c.year < 1900) return false;
    const a = Math.max(t.lastIndexOf('. ', c.idx) + 1, 0), e = t.indexOf('. ', c.end), sent = t.slice(a, c.idx) + ' ' + t.slice(c.end, e < 0 ? t.length : e);
    if (w.some(x => EVENT.has(x.toLowerCase())) || either('theBefore', /\b[Tt]he\s+$/).test(pre)) return false;
    if (c.form === 'paren') { const open = t.lastIndexOf('(', c.idx), close = t.indexOf(')', c.end); if (cit.cites.some(d => d !== c && d.p === c.p && d.ref && d.idx > open && d.idx < close)) return true; }
    if (c.names.length > 1 && c.year >= 1950 && c.names.every(n => n.split(' ').length <= 2)) return true;
    if (w.length <= 2 && (STRONG.test(post) || LEADS.test(pre)) && !EVENTN.test(pre.split(/[,;]/).pop())) return true;
    if (w.length !== 1 && !(W('CAT', null) && w.length === 2) || EVENTN.test(c.form === 'paren' ? pre.slice(-32) : sent)) return false;
    const esc = nm.replace(/[^\p{L}]/gu, '.'), named = new RegExp(`\\b(?:${W('PREP', 'the|in|after|before|since|during|at|under')})\\s+${esc}(?![\\p{L}])(?!\\s*[(,]?\\s*(?:et al|\\d{4}))`, 'u').test(body);
    if (named) return false;
    return WEAK.test(post) || (c.form === 'paren' && matchedParen >= 2);
  };
  const definite = [], doubtful = [];
  for (const c of unmatched) {
    if (/^\d/.test(c.p.text.slice(c.end)) && /^[A-Z]{3,}$/.test(c.names[0]) || new RegExp(`\\b${c.names[0].replace(/[^\p{L}]/gu, '.')}(?:19|20)\\d{2}\\d{3,}`, 'u').test(c.p.text.slice(Math.max(0, c.idx - 4), c.end + 14))) continue; // a trial or case number
    const nb = c.p.text.slice(Math.max(0, c.idx - 24), c.idx), na = c.p.text.slice(c.end, c.end + 14);
    if (/[\/_]\d|[A-Z]{2,}[\/-]$|\b(?:registration|registry|approval|protocol|reference|ref|no|number|grant|trial)\b[^.;]{0,16}$/i.test(nb) || /^\s*[\/_-]\s*\d/.test(na) || /^[A-Z]{3,}[\/ -]?$/.test(c.names[0]) && /^[\/-]/.test(na)) continue; // a registration number, not a citation
    if (/\b(?:University|College|Institute|School|Hospital|IIT|Committee|Board)\b/.test(c.names.join(' ')) && /\b(?:ethic|approv|clear(?:ed|ance)|committee|IRB|IEC|thesis|dissertation|PhD)\b/i.test(c.p.text.slice(Math.max(0, c.idx - 160), c.end + 80))) continue;
    if ((c.p.small || c.p.cat === 'notes') && c.names.length === 1 && !c.etal && /(?:[,(]|\p{L}\.)\s*$/u.test(nb) && /^\s*[,).]/.test(na)) continue; // place and year inside a footnoted book reference
    const nm = c.names[0], w = nm.split(/\s+/), lastW = w[w.length - 1];
    const inList = refFold.includes(spaced(lastW)) || (c.corp && refFold.includes(spaced(nm)));
    const odd = inList || NOTNAME.has(w[0].toLowerCase()) || W('NOTNAME', NONE).has(w[0].toLowerCase()) || w.some(x => PLACE.has(x.toLowerCase()) || W('PLACE', NONE).has(x.toLowerCase())) || (w.length > 2 && !c.corp) || /^[A-Z]{2,}$/.test(nm) || c.corp || c.p.cat === 'front' || c.p.cells > 1 || c.year > (doc.year || 2100) + 1;
    if (/(?:\bv\.?|\bvs\.?)\s+(?:\p{Lu}[\p{L}.]*\s+)*(?:of\s+)?$/u.test(nb) || /\b(?:Board|Union|State|Republic|Battle|Siege|Treaty|Court) of\s+$/.test(nb)) continue; // the second half of a court case or an event
    if (W('EVENTN', NO).test(nb)) continue; // the strike of Cananea (1906) is an event
    (odd || !clearCite(c) ? doubtful : definite).push(c);
  }
  // names with a year that show no sign of being an author (events, films, lives) do not count against the match, unless there are many
  const ok = authorCites.filter(c => c.ref).length, all = ok + mismatch.length + definite.length + doubtful.length, total = ok >= 3 && doubtful.length <= 12 ? all - doubtful.length : all;
  return { mode: 'author', coverage: total ? ok / total : 0, unmatched: definite, doubtful, mismatch, uncited, softUncited, total, ok, spelling };
}

export function yearMismatches(m, refs) {
  // same surname cited with a year the list does not have, while a listed year for that surname is never cited
  const out = [], rest = [];
  for (const { c, refs: rs } of m.mismatch) {
    const free = rs.filter(r => !r.cites.length && r.year && (c.names.length < 2 || r.keys.includes(fold(c.names[1]))));
    const near = free.find(r => { const a = String(r.year), b = String(c.year); let d = 0; for (let i = 0; i < 4; i++) if (a[i] !== b[i]) d++; return d <= 1 || Math.abs(r.year - c.year) <= 2; });
    if (near) out.push({ c, r: near }); else rest.push({ c, refs: rs });
  }
  return { pairs: out, rest };
}
export { quote };
