// References kept in footnotes and endnotes: finds the notes, reads the citations inside them, and follows short forms, "supra note 4" and "Ibid."
// Everything here stays silent unless the notes were read cleanly. Papers that cite by author and year, or by numbers in a list, are left alone.
import { fold, deaccent, uniq, quote, sentences, plural } from './text.js';
import { parseEntry, join, parseReferences, parseCitations, matchCitations } from './refs.js';

const YR = '(?:1[5-9]\\d{2}|20[0-4]\\d)', MON = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; };
const words = s => ' ' + deaccent(s).toLowerCase().replace(/'s\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const has = (hay, name) => hay.includes(words(name)); // both padded, so only whole words count
const IBID = /^(?:ibid(?:em)?|idem|id)\b[.,]?/i;
const NOTELIST = /^(?:#+\s*)?(?:end ?|foot ?)?notes?(?: and references| & references)?[\s:.]*$|^(?:#+\s*)?references and (?:end|foot)?notes[\s:.]*$/i;

// A line that stripFurniture must keep: "4 Ibid., p. 12." looks like a running foot once its numbers are ignored.
// So does a line whose neighbour carries the next number: "4 Archive, HM/2/1." under "3 J. Example, ...".
const step = (t, o) => { const a = startNum(t), b = o && startNum(o.t); return !!(a && b && Math.abs(a.n - b.n) === 1 && /\p{L}{3}/u.test(t) && /\p{L}{3}/u.test(o.t)); };
export const isNoteLine = (t, l, lines) => (lines && (step(t, lines[lines.indexOf(l) - 1]) || step(t, lines[lines.indexOf(l) + 1]))) || /^\[?\^?\d{1,3}\]?[.)]?\s*(?:(?:see |cf\.? )?ibid|idem\b|id\. at\b|.{3,}(?:\bop\. ?cit|\bsupra note|\(n \d))/i.test(t);

// ---------- 1. finding and splitting the notes ----------
const startNum = t => { const m = /^(?:\[\^(\d{1,3})\]:?\s*|\[(\d{1,3})\]\s+|\((\d{1,3})\)\s+|(\d{1,3})(?!\d)(?:[.):]?\s+|\.?(?=[\p{Lu}"'(])))(?=\S)/u.exec(t); return m ? { n: Number(m[1] || m[2] || m[3] || m[4]), len: m[0].length } : null; };
const TERM = /[.!?)\]>"'\d]["']?$/;

// lines: the note zone in reading order, with l.run (one run = the notes at the foot of one page or column). Returns notes [{ n, lines }]
function chain(lines) {
  lines = lines.filter((l, i) => { const nx = lines[i + 1]; if (!/^\d{1,3}$/.test(l.t) || !nx || nx.run !== l.run || !l.size || l.size > nx.size * 0.8 || startNum(nx.t)) return true; nx.t = l.t + ' ' + nx.t; return false; }); // a raised number that was read as a line of its own
  const cand = lines.map((l, i) => { const s = startNum(l.t); if (!s) return null; const prev = lines[i - 1], first = !prev || prev.run !== l.run, rest = l.t.slice(s.len); let sc = first || TERM.test(prev.t) || l.blankBefore ? 2 : -1; if (new RegExp(`^${MON}\\b\\.?,? \\d{4}`, 'i').test(rest)) sc -= 3; if (/^\d/.test(rest) && !/^\[\^/.test(l.t)) sc -= 2; if (/^\p{Ll}/u.test(rest) && !/^(?:ibid|see|cf|id|idem|for|on|in|also|e\.g|quoted|van|von|de|al)\b/i.test(rest)) sc -= 2; return sc >= 0 || sc === -1 && /^["']?\p{Lu}/u.test(rest) ? { ...s, i, sc } : null; });
  const notes = [], series = [], lead = [1, 2, 3].find(n => cand.some(c => c?.n === n)) || 1; let cur = null, lost = [], e = lead, at = 0, gaps = 0;
  // a number in the middle of a sentence counts only if the next number follows, and nothing better does
  const next = (n, from, to = lines.length, weak = false) => { let best = null; for (let i = from; i < to; i++) if (cand[i]?.n === n && (weak || cand[i].sc >= 0)) { if (!best || cand[i].sc > best.sc) best = cand[i]; if (best.sc >= 2) break; } return best; };
  const inline = (n, from, to, skip) => { for (let i = from; i < to; i++) { const re = new RegExp(`(?<!\\b(?:[Nn]os?|[Vv]ols?|[Pp]p?|[Cc]h|[Aa]rt|[Ss]ec|[Pp]ara|[Rr]ev|REV|[A-Za-z]))[.!?]["')\\]]?\\s+(${n})[.)]?\\s+(?=["']?\\p{Lu}(?:\\p{Ll}|\\.|\\s))`, 'gu'); re.lastIndex = i === from ? skip : 0; const m = re.exec(lines[i].t); if (m) return { n, i, off: m.index + m[0].indexOf(String(n)), len: m[0].length - m[0].indexOf(String(n)) }; } return null; };
  while (at < lines.length || cur) {
    const upto = next(e + 1, at)?.i ?? (cur ? Math.min(at + 60, lines.length) : lines.length);
    let c = next(e, at, notes.length ? upto : lines.length) || (cur ? inline(e, cur.i, Math.max(upto, at), cur.off + cur.len) : null) || (cur && next(e + 1, at) ? next(e, at, upto, true) : null);
    if (!c) { // a number that could not be read: step over at most two, or start again at 1 (numbering by page or by section)
      const skip = [1, 2].map(k => next(e + k, at)).find(Boolean), again = next(1, at);
      if (notes.length && skip && !(again && again.i < skip.i)) { gaps += skip.n - e; for (let k = e; k < skip.n; k++) lost.push(k); c = skip; }
      else if (notes.length >= 1 && again) { series.push(notes.length); e = 1; c = again; }
      else break;
    }
    cur = { n: c.n, i: c.i, off: c.off || 0, len: c.len, s: series.length }; notes.push(cur); e = c.n + 1; at = c.i + (c.off ? 0 : 1); if (c.off) at = c.i + 1;
  }
  notes.forEach((x, k) => { // the lines of one note, including what runs on over the page
    const y = notes[k + 1], out = [], last = y ? y.i : lines.length - 1;
    for (let i = x.i; i <= last; i++) {
      const l = lines[i]; let t = l.t; if (y && i === y.i) t = y.off ? t.slice(0, y.off) : ''; if (i === x.i) t = t.slice(x.off + x.len); if (!t.trim()) continue;
      const p = lines[i - 1];
      if (i > x.i && p.run !== l.run) { if (!(p.full || !TERM.test(p.t)) || (!y && !/^\p{Ll}|^\d/u.test(t)) || l.runNo > p.runNo + 1) { for (let j = i; j < last; j++) lines[j].stray = true; if (!y) for (let j = i; j <= last; j++) lines[j].stray = true; break; } }
      else if (i > x.i && !y && l.gap > 2.4 && l.size) { l.stray = true; break; }
      out.push({ t: t.trim(), i: l.i, page: l.page });
    }
    x.out = out;
  });
  return { notes: notes.filter(x => x.out.length), gaps, lost, restarts: series.length, zone: lines };
}

function findNotes(doc, refs) {
  const L = doc.lines, pdf = doc.kind === 'pdf', zones = [];
  const secLines = (a, b) => L.slice(a, b).map(l => ({ ...l, run: 0, runNo: 0 }));
  // (a) a section headed Notes, or a numbered "References" list that is really a set of notes
  doc.sections.forEach((s, k) => { const h = L[s.start]; if (!h || !(s.cat === 'notes' || NOTELIST.test(h.t)) || !NOTELIST.test(h.t.replace(/\[\^[^\]]*\]/g, ''))) return; if (s.cat === 'references') return; zones.push({ kind: 'endnotes', lines: secLines(s.start + 1, doc.sections[k + 1]?.start ?? L.length) }); });
  const rs = doc.refSection, listed = refs.list.length && refs.style === 'numbered' && rs ? L.slice(rs.start + 1).filter(l => l.i >= rs.start) : [];
  if (listed.length && listed.filter(l => isNoteLine(l.t)).length >= 2) { const nx = doc.sections[doc.sections.indexOf(rs) + 1]; zones.push({ kind: 'endnotes', fromList: true, lines: secLines(rs.start + 1, nx ? nx.start : L.length) }); }
  const refSize = rs ? [...L.filter(l => l.i > rs.start && l.size).reduce((m, l) => m.set(l.size, (m.get(l.size) || 0) + l.t.length), new Map())].sort((a, b) => b[1] - a[1])[0]?.[0] || 0 : 0;
  // notes can share the last page with the start of the list: smaller print than the list, on the page where it opens
  const outside = l => !(rs && l.i >= rs.start && doc.sections.findLast(s => s.start <= l.i) === rs) || (l.page === L[rs.start].page && l.size < L[rs.start].size * 0.93 && l.size < refSizeNear(l) * 0.96);
  const refSizeNear = l => { const top = L.slice(rs.start + 1).find(x => x.page === l.page); return top ? top.size : refSize; };
  if (pdf) { // (b) small print at the foot of each page or column
    const chars = new Map(); let all = 0; for (const l of L) { const k = l.size.toFixed(1); chars.set(k, (chars.get(k) || 0) + l.t.length); all += l.t.length; }
    const body = Math.max(...[...chars].filter(([, c]) => c >= all * 0.2).map(([k]) => Number(k)), 0) || doc.bodySize, by = new Map(), out = [];
    for (const l of L) { const k = l.page + ':' + l.col; if (!by.has(k)) by.set(k, []); by.get(k).push(l); }
    let no = 0; const marked = new Set();
    for (const [k, v] of by) {
      no++; let a = v.length; while (a > 0 && v[a - 1].size < body * 0.93 && !v[a - 1].head && outside(v[a - 1])) a--;
      if (a === v.length) { // (c) notes set in the size of the text: a numbered line whose mark stands above it on the same page
        for (const [j, l] of v.entries()) { for (const m of l.t.matchAll(/(?!^)\[\^(\d{1,3})\]/g)) marked.add(l.page + ':' + m[1]); const s = startNum(l.t); if (j > 2 && s && !l.head && outside(l) && marked.has(l.page + ':' + s.n) && v.slice(j).every(x => !x.head)) { a = j; break; } }
      }
      const run = v.slice(a), right = Math.max(...run.map(l => l.x2), 0), wide = right - Math.min(...run.map(l => l.x), 0);
      run.forEach(l => out.push({ ...l, run: k, runNo: no, full: l.x2 > right - 0.14 * wide }));
    }
    if (out.length) zones.push({ kind: 'footnotes', lines: out });
  } else { // pasted text: "[^1]: ..." lines, or a numbered block that closes the paper
    const def = L.filter(l => /^\[\^\d{1,3}\]:/.test(l.t)); if (def.length >= 3) { const keep = []; let on = false; for (const l of L) { if (/^\[\^\d{1,3}\]:/.test(l.t)) on = true; else if (l.blankBefore || l.head) on = false; if (on) keep.push({ ...l, run: 0, runNo: 0 }); } zones.push({ kind: 'endnotes', lines: keep }); }
    else if (!zones.length && !rs) { let a = L.length; while (a > 0 && startNum(L[a - 1].t)) a--; const t = L.slice(a); if (t.length >= 4 && startNum(t[0].t).n === 1 && t.every((l, i) => startNum(l.t).n === i + 1)) zones.push({ kind: 'endnotes', lines: secLines(a, L.length) }); }
  }
  let best = null;
  for (const z of zones) { const c = chain(z.lines); if (c.notes.length >= 3 && (!best || c.notes.length > best.notes.length)) best = { ...c, kind: z.kind, fromList: !!z.fromList }; }
  if (!best) return null;
  const list = best.notes.map((x, k) => { const text = join(x.out).replace(/\s+([,.;])/g, '$1'); return { n: x.n, k, s: x.s, text, inner: x.out.slice(1).some(o => startNum(o.t)), page: x.out[0].page, line: x.out[0].i, lines: uniq(x.out.map(o => o.i)), ends: x.out.slice(0, -1).map(l => l.t.match(/\b10\.(?:\d{4,9}(?:\/\S*)?)?$/)?.[0]).filter(Boolean) }; });
  const inNote = new Set(list.flatMap(x => x.lines)), stray = best.zone.filter(l => l.stray || !inNote.has(l.i)).map(l => l.t).join('\n');
  return { list, kind: best.kind, fromList: best.fromList, gaps: best.gaps, lost: best.lost, restarts: best.restarts, zone: new Set(best.zone.map(l => l.i)), inNote, stray, last: list[list.length - 1].n, starts1: list[0].n === 1 };
}

// ---------- 2. the marks in the text ----------
function findMarks(doc, N) {
  const sup = new Map(), glued = [], tokens = new Set(), body = []; let pos = 0;
  const blank = (p) => { let t = p.text; p.map.forEach(([s, li], k) => { if (N.inNote.has(li)) { const e = p.map[k + 1]?.[0] ?? t.length; t = t.slice(0, s) + ' '.repeat(e - s) + t.slice(e); } }); return t; };
  const nums = s => s.split(/[,\s]+/).flatMap(x => { const [a, b] = x.split(/[\u2013-]/).map(Number); return b > a && b - a < 20 ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : a ? [a] : []; });
  for (const l of doc.lines) if (l.head || l.skip || l.i <= (doc.titleEnd ?? -1)) for (const m of l.t.matchAll(/\[\^([\d,\s\u2013-]+)\]/g)) for (const n of nums(m[1])) if (!sup.has(n)) sup.set(n, { p: null, idx: 0, line: l });
  for (const p of doc.paras) {
    if (p.cat === 'keywords') continue; const t = blank(p); if (!t.trim()) continue; body.push(t); pos += 1e6;
    for (const m of t.matchAll(/\[\^([\d,\s\u2013-]+)\]/g)) { if (/(?:\d|(?<!\p{L})(?:m|km|cm|mm|R|r|\u03c7|chi|ha|sq|x|p|\u03b7|\u03c9))$/u.test(t.slice(0, m.index)) && nums(m[1]).every(n => n < 4)) continue; for (const n of nums(m[1])) if (!sup.has(n)) sup.set(n, { p, idx: m.index, end: m.index + m[0].length, pos: pos + m.index }); }
    for (const m of t.matchAll(/(?<=[\p{Ll})"'\]][.,;:!?]?["')]?)(\d{1,3})(?=[\s,.;:)\]\u2013\u2014]|$)|(?<=[.,!?]["']?\s)(\d{1,3})(?=\s+["']?\p{Lu}|$)/gu)) glued.push({ n: Number(m[0]), p, idx: m.index, end: m.index + m[0].length, pos: pos + m.index });
    for (const m of t.matchAll(/\d{1,3}(?!\d)/g)) tokens.add(Number(m[0]));
  }
  // pasted text often has plain [1], [2]: taken as marks only when nearly every note has one, in order
  if (!sup.size) { const plain = new Map(); let at = 0; for (const p of doc.paras) { if (p.cat === 'keywords') continue; at += 1e6; for (const m of blank(p).matchAll(/\[(\d{1,3})\]/g)) if (!plain.has(Number(m[1]))) plain.set(Number(m[1]), { p, idx: m.index, end: m.index + m[0].length, pos: at + m.index }); }
    const got = N.list.map(x => plain.get(x.n)).filter(Boolean); if (got.length >= N.list.length * 0.8 && got.every((g, i) => !i || g.pos > got[i - 1].pos)) for (const [n, m] of plain) sup.set(n, m); }
  const marks = new Map(); let last = -1, near = N.list.filter(x => sup.has(x.n)).length >= N.list.length * 0.6;
  for (const x of N.list) { const s = sup.get(x.n); if (s) { marks.set(x.n, s); if (s.pos) last = s.pos; } else { const g = glued.find(g => g.n === x.n && g.pos > last); if (g) { marks.set(x.n, g); last = g.pos; } } }
  return { marks, sup, glued, tokens, raised: near, body: body.join('\n') };
}

// ---------- 3. reading the citations inside a note ----------
const NOT = new Set(('report reports history government committee proceedings file files department letter letters minute minutes petition annual census act bill home the of on in at to for from and with by a an his her their our this that these those state court high supreme ministry office board commission council general selections notes note see also cf compare quoted cited interview oral testimony private papers collection correspondence memorandum judicial revenue political police public works education railway bengal bombay madras punjab india indian british united provinces national archives archive gazette times journal review quarterly weekly daily economic social law constitution directive regulation order orders parliamentary debates debate hansard statesman tribune hindu herald express leader chronicle volume vol part chapter section article appendix table figure map box ms mss folio fol extract collector magistrate secretary resolution circular despatch dispatch telegram fortnightly weekly monthly speech diary witness evidence survey settlement manual handbook dictionary encyclopaedia encyclopedia university press institute society association museum library english hindi urdu persian sanskrit tamil french german latin emphasis translation translated author authors my all here there it i we he she they some many most other others such thus however no not new one two three first second third rig veda quran bible genesis exodus psalms gospel arthashastra manusmriti mahabharata ramayana gita upanishad dissent judgment per lord justice table tables figures statistics population trade commissioner president registrar governor viceroy superintendent director principal chairman chairperson vice chancellor inspector engineer officer agent resident surveyor major captain colonel general ambassador consul treasurer lieutenant deputy assistant joint under sub ex former acting chief head member members minister king queen maharaja raja nawab editor clerk manager judge barrister advocate attorney counsel plaintiff respondent appellant petitioner proceeding memo circulars notification bulletin newsletter pamphlet untitled anonymous anon idem').split(' '));
// Ancient and scriptural works are cited by name alone, by custom
const CLASSIC = new Set('plato aristotle homer cicero thucydides herodotus virgil ovid augustine aquinas kautilya manu panini kalidasa shakespeare dante livy tacitus plutarch seneca pliny horace sophocles euripides aeschylus polybius xenophon strabo ptolemy galen confucius mencius laozi rumi hafiz kabir tulsidas mirabai tukaram nanak ashoka megasthenes alberuni barani marx hegel kant hobbes locke rousseau machiavelli gandhi ambedkar nehru tagore milton chaucer'.split(' '));
const PARTICLE = /^(?:van|von|de|der|den|di|da|del|dos|du|la|le|el|al|bin|ibn|ten|ter|y|St\.?)$/i;
const isTok = w => /^(?:\p{Lu}\.?-?){1,4}$/u.test(w) && w.length <= 9 && (/\./.test(w) || w.length <= 3) || /^\p{Lu}\.?\p{L}*(?:['-]\p{L}+)*\p{Ll}[\p{L}'-]*$/u.test(w);
const nameToks = s => { const w = s.trim().replace(/,?\s+(?:Jr|Sr|II|III)\.?$/, '').replace(/(?<=\p{Lu}\.)(?=\p{Lu}[\p{Ll}])/gu, ' ').split(/\s+/); return w.length && w.length <= 6 && w.every(x => PARTICLE.test(x) || isTok(x)) && !w.some(x => !initials(x) && NOT.has(x.toLowerCase().replace(/\.$/, ''))) ? w : null; };
const initials = w => /^(?:\p{Lu}\.?-?){1,4}$/u.test(w) && !/^\p{Lu}\p{Ll}/u.test(w);
const fullName = s => { const w = nameToks(s); return w && w.length >= 2 && !PARTICLE.test(w[0]) && w.some(x => !initials(x) && !PARTICLE.test(x)) ? w : null; };
const surOnly = s => { const w = nameToks(s); return w && (w.length === 1 ? !initials(w[0]) && w[0].length >= 3 : w.slice(0, -1).every(x => PARTICLE.test(x)) && !initials(w[w.length - 1])) ? w : null; };
const surname = w => { let k = w.length - 1; while (k > 0 && initials(w[k])) k--; let a = k; while (a > 0 && PARTICLE.test(w[a - 1])) a--; return w.slice(a, k + 1).join(' '); };
const SIGNAL = /^(?:(?:see|see also|see generally|see,? (?:for example|for instance|e\.g\.)|but see|and see|also see|also|cf\.?|compare|and|but|e\.g\.,?|for example|for instance|(?:as )?(?:quoted|cited) in|qtd\.? in|again|similarly|especially|esp\.|contra|accord|in|from|by|here|following|generally|respectively)[,:]?\s+)+/i;
const LEADIN = /^(?:(?:for|on|about|regarding|as|this|these|the|in|i|we|an?|another|others?|other|several|some|much|his|her|their|and,? (?:for|on))\b[^;]{0,220}?\b(?:see(?: also)?|cf\.?)[,:]?\s+|(?:and,? )?(?:for|on|from|in) [^,;]{2,50},\s+)(?=["'\p{Lu}])/iu;
const ABB = /(?:^|[\s(,])(?:diss|trans|repr|comp|proc|progs?|dept|govt|univ|assoc|prof|conf|vols?|chap|poll?|ency|intro|pref|econ|hist|stud|revd?|leg|sch|wkly|const|corp|ltd|inc|sess|secy|commr|capt|gen|col|supp?l|ser|unpub|approx|cols|paras?|figs?|orig|publ|oct|sept|aug|nov|dec|jan|feb|hereafter)$/i;

function segments(t) {
  const out = []; let d = 0, q = false, s = 0;
  const cut = (i, skip) => { if (t.slice(s, i).trim()) out.push([s, i]); s = i + skip; };
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (c === '(' || c === '[' || c === '<') d++; else if (c === ')' || c === ']' || c === '>') d = Math.max(0, d - 1); else if (c === '"') q = !q;
    else if (c === ';' && !d && !q) cut(i, 1);
    else if (c === '.' && !d && !q && /^\.\s+["']?\p{Lu}/u.test(t.slice(i, i + 6))) { const h = t.slice(s, i); if ((/(?:\d|[)\]>"'])$/.test(h) && !/\b(?:no|nos|vol|vols|pp?)$/i.test(h) || /\p{Ll}{4}$/u.test(h) && !ABB.test(h) || /\bcit$/i.test(h) || /^\s*ibid$/i.test(h)) && !(/\b\d{1,2}$/.test(h) && /^\.\s+\d/.test(t.slice(i)))) cut(i, 1); }
    else if (c === '.' && !d && !q && /^\.\s+(?:see|cf\.?|see also|but see)\s+["']?\p{Lu}/u.test(t.slice(i, i + 22))) cut(i, 1);
    if ((c === '"' && !q || c === "'" && /[,.]'$/.test(t.slice(i - 1, i + 1))) && !d && /\.["']$/.test(t.slice(i - 1, i + 1)) && /^\s+(?:See|Cf|Compare|Also)\b/.test(t.slice(i + 1))) cut(i + 1, 0);
  }
  cut(t.length, 0);
  return out.map(([a, b]) => { const raw = t.slice(a, b), w = raw.match(/^\s*/)[0].length; return { a: a + w, b: a + raw.trimEnd().length, t: raw.trim() }; });
}
const PAGED = /\bpp?\.?\s*\d|(?:,|\)|\]|"|'|\?|\bat|:)\s*\d{1,4}(?:\s*[\u2013-]\s*\d+)?(?:,\s*\d+(?:[\u2013-]\d+)?)*\.?$|\bch(?:ap(?:ter)?)?\.?\s*\d|\bparas?\.?\s*\d|\[\d+\]/i;
const ARCH = /\b(?:archives?|file(?:\s+no\.?)?\s*\S*\d|box\s+\d+|fol(?:io|s)?\.?\s*\d|ms\.?\s?\S*\d|mss\b|(?:revenue|judicial|home|political|public|police|foreign|legislative|education)\b[^.;]{0,40}\b(?:proceedings|progs?|department|dept|poll?)\b|record office|(?:private )?papers of|collection|correspondence|memorandum (?:by|from|of)|letter (?:from|to)|minute by|petition of|interview(?:ed)? (?:with|by)|testimony|newspapers, week|NAI\b|IOR\b|TNA\b|[CF]O \d)|\b[A-Z]{2,4}\/\S*\d/i;
const ACT = new RegExp(`\\b(?:Act|Ordinance|Code|Rules|Regulations?)\\b,?\\s*(?:\\([^)]*\\),?\\s*)?(?:\\d{4}|No\\.?\\s*[\\dIVXLC]+)|\\bDirective \\d|\\bconst\\b\\.?\\s*(?:art|amend)|\\bH[CL] Deb\\b|\\bStat\\.\\s|\\u00a7\\s*\\d`, 'i'), CASE = /(?:\bv\.?|\bvs\.?|\bversus)\s+(?:the\s+)?\p{Lu}[\s\S]*(?:\b(?:AIR|SCC|ILR|SCR|WLR|AC|QB|KB|Cr\.? ?L\.?J|UKSC|UKHL|EWCA|EWHC|U\.?S\.?)\b|[\[(]\d{4}[\])])|^(?:In )?Re\s+\p{Lu}[\s\S]*[\[(]\d{4}[\])]/u;
const DATE = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MON}\\.?,?\\s+${YR}|\\b${MON}\\.?\\s+\\d{1,2},\\s+${YR}`, 'i');

function authorsOf(t) { // "Given Surname, ", "A B and C D, eds., ", "A B, C D, and E F, ", "Surname et al., "
  const m = /^(.{3,160}?)(?:,?\s+\(?(?:eds?|trans|comps?|hrsg)\b\.?\)?)?,\s+(?=\S)/u.exec(t); if (!m) return null;
  const grab = (s, f) => { const et = /\s+et al\.?$/i.test(s), a = s.replace(/,?\s+et al\.?$/i, '').split(/\s*,\s*(?:and\s+|&\s*)?|\s+and\s+|\s*&\s*/).filter(Boolean), w = a.map(f); return w.every(Boolean) ? { toks: w, et } : null; };
  const all = /^(.{3,200}?(?:\s+and|,\s*and|\s*&)\s+[^,(]{2,40}?)(?:,?\s+\(?(?:eds?|trans|comps?)\b\.?\)?)?,\s+(?=["'\p{L}])/u.exec(t);
  for (const x of [all, m]) if (x) for (const f of [fullName, surOnly]) { const g = grab(x[1], f); const rest = t.slice(x[0].length); if (g && !(x === all && x !== m && g.toks.length > 2 && !/^["'\p{Lu}]/u.test(rest)) && (g.toks.length < 2 || /\band\b|&/.test(x[1]))) return { names: g.toks.map(w => ({ sur: surname(w), name: w.join(' ') })), et: g.et, given: f === fullName, rest, head: x[1] }; }
  return null;
}
const titleOf = rest => { const par = !/^["']/.test(rest) && /^([^()]{4,240}?)\s+\((?=[^()]*(?:1[5-9]|20)\d\d[a-z]?\))/.exec(rest); if (par && !/,\s+(?:pp?\.?\s*)?\d+(?:[\u2013-]\d+)?$|,\s+\d{4}$|[a-z]\.\s/.test(par[1]) && !/\s\d+$/.test(par[1])) return { title: par[1].replace(/[\s.,]+$/, ''), after: rest.slice(par[1].length), quoted: false }; const q = /^"(.+?)[,.?!]*"/.exec(rest) || /^'(.+?)[,.?!]*'(?=[\s,.(]|$)/.exec(rest); if (q) return { title: q[1], after: rest.slice(q[0].length), quoted: true };
  const m = /^(.+?)(?=\s+\((?:[^()]*\d{4}|[^()]*\bed|[^()]*\bdiss|[^()]*\bn\.)|,\s+(?:\p{Lu}[\p{L}. ]+,\s+)?(?:\p{Lu}[\p{L}. ]+(?::|,)\s*[^,]*,?\s*)?\d{4}\b|,\s+(?:pp?\.?\s*)?\d|,\s+(?:vols?|chaps?|ch|paras?|trans|ed|eds|rev|\d\w\w ed|passim|esp)\b|\s+\d+\s+\(\d{4}\)|$)/u.exec(rest); const t = (m ? m[1] : rest).replace(/[\s.,]+$/, ''); return { title: t, after: rest.slice(t.length), quoted: false }; };

export function parseCite(seg) {
  let t = seg.replace(/\s+/g, ' ').trim(), cut = 0; const shift = re => { const m = re.exec(t); if (m) { t = t.slice(m[0].length); cut += m[0].length; } };
  shift(SIGNAL); shift(LEADIN); shift(SIGNAL);
  const c = { t, cut, page: PAGED.test(t.replace(/\s*(?:https?:\S+|accessed.*)$/i, '')), names: [], kind: 'comment' };
  if (IBID.test(t) && !/^id\s+\p{Ll}{3}/u.test(t)) return { ...c, kind: 'ibid' };
  const url = /\bhttps?:\/\/|\bwww\./.test(t);
  // "Guha (n 12) 45", "Guha, supra note 12, at 45", "supra notes 5-9", "n. 3 above"
  const x = /\(\s*(?:above |supra )?n(?:n|ote)?\.?\s?(\d{1,3})(?:\s*[\u2013-]\s*(\d{1,3}))?\s*\)/i.exec(t) || /\b(?:supra|above)\s*,?\s*(?:at\s+)?(?:notes?|nn?\.?)\s*(\d{1,3})(?:\s*[\u2013-]\s*(\d{1,3}))?/i.exec(t) || /\b(?:notes?|nn?\.?)\s*(\d{1,3})(?:\s*[\u2013-]\s*(\d{1,3}))?,?\s+(?:above|supra)\b/i.exec(t);
  if (x) { const who = t.slice(0, x.index).replace(/[\s,(]+$/, '').replace(/,?\s+(?:eds?|et al)\.?$/, ''), a = who && who.length < 90 && /^["'\p{Lu}]/u.test(who) && !/\b(?:text|discussion|accompanying|part|section|see|noted|discussed|mentioned|cited|explained|shown|described|as)\b/i.test(who) ? who : ''; return { ...c, kind: 'supra', to: Number(x[1]), to2: x[2] ? Number(x[2]) : null, who: a }; }
  // "see note 57" and nothing else: a pointer inside this paper, unless readNotes finds a book just before it
  const own = /^(?:end|foot)?notes?\s+(\d{1,3})(?:\s+below)?[.]?$/i.exec(t); if (own && /\b(?:see|cf\.?|compare)\b/i.test(seg)) return { ...c, kind: 'comment', own: Number(own[1]) };
  const au = authorsOf(t);
  if (au) {
    if (/^(?:op|loc|art)\.? ?cit/i.test(au.rest)) return { ...c, kind: 'short', names: au.names, given: au.given, title: '', op: true };
    const T = titleOf(au.rest); T.after = T.after.replace(/,?\s*[(\[]?(?:last )?(?:accessed|retrieved|visited|viewed)\b.*$/i, ''); const good = T.title.length >= 3 && /\p{L}{3}/u.test(T.title) && /^["'\p{Lu}\d]/u.test(T.title), yr = T.after.match(new RegExp(`(?<![\\d/])(${YR})(?![\\d/])`, 'g')), book = /\bin\b.*(?:\(eds?\.?\)|\beds?\.)|\bforthcoming\b|\bn\.d\b|\bunpublished\b/i.test(T.after), sent = !/^["']/.test(au.rest) && /\b(?:is|are|was|were|argues?|has|have|had|that|which|who)\b/.test(au.rest.slice(0, 60)) && !yr;
    if (good && !sent && !(CASE.test(t) || /\bv\.?\s/.test(au.head))) {
      if (au.given && (yr || book || url)) return { ...c, kind: 'full', names: au.names, et: au.et, title: T.title, after: T.after, quoted: T.quoted, year: yr ? Number(yr[yr.length - 1]) : null, url };
      if (!DATE.test(t) && !ACT.test(t) && !/\b(?:file|box|folio|ms|mss|fol)\b/i.test(t)) return { ...c, kind: yr && !au.given ? 'shortyear' : 'short', names: au.names, given: au.given, title: T.title, quoted: T.quoted, year: yr ? Number(yr[0]) : null };
    }
  }
  const sentence = t.length > 60 && /\b(?:is|are|was|were|has|have|had|argues?|shows?|uses|owe|thank|grateful)\b/.test(t) && !new RegExp(`\\(.*${YR}.*\\)|["<]`).test(t) || t.length > 420 || /^(?:I|We|My|Our|This|These|It|The authors?) \p{Ll}/u.test(t) || /^(?:\p{Lu}\S* ){1,4}(?:has|have|had|argues?|shows?|is|are|was|were|analy[sz]es|writes|suggests|describes|discusses|finds|makes)\s/u.test(t);
  if (sentence) return c;
  if (CASE.test(t)) return { ...c, kind: 'case' };
  if (ACT.test(t)) return { ...c, kind: 'statute' };
  if (ARCH.test(t)) return { ...c, kind: 'archive' };
  if (url) return { ...c, kind: 'web' };
  if (DATE.test(t) && /\p{Lu}/u.test(t)) return { ...c, kind: 'news' };
  if (/^["'\p{Lu}]/u.test(t)) { const T = titleOf(t); if (T.title.length > 5 && new RegExp(`\\([^()]*${YR}|,\\s*${YR}\\b`).test(T.after)) return { ...c, kind: 'titled', title: T.title, after: T.after }; if (T.title.split(' ').length <= 16 && (PAGED.test(T.after) || T.quoted) && T.title.length > 5) return { ...c, kind: 'titleshort', title: T.title }; }
  return c;
}
const FULL = new Set(['full', 'case', 'statute', 'archive', 'news', 'web', 'titled']);
const pretty = { full: 'a book or article', case: 'legal', statute: 'legal', archive: 'archive', news: 'news', web: 'web', titled: 'report' };
const keyw = s => uniq(deaccent(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3 && !/^(?:with|from|that|their|into|over|history|edited)$/.test(w)));
const overlap = (a, b) => { const A = keyw(a), B = new Set(keyw(b)); return A.length ? A.filter(w => B.has(w) || [...B].some(z => z.length > 5 && w.length > 5 && lev(w, z) <= 1)).length / A.length : 0; };
const sameTitle = (a, b) => { const x = fold(a), y = fold(b), m = Math.min(x.length, y.length); return m >= 15 && x.slice(0, m) === y.slice(0, m); };

// ---------- 4. the whole reading ----------
// Changes nothing unless the paper clearly cites through notes and they were read cleanly. Then refs.notes is set, and a paper without a list gets one built from its notes.
export function readNotes(doc, refs, cit, match) {
  let N; try { N = findNotes(doc, refs); } catch { N = null; } if (!N) return match;
  const M = findMarks(doc, N), para = x => x.para ||= { text: x.text, map: [[0, x.line]], first: x.line, small: true, cat: 'notes', sents: sentences(x.text) };
  // author and year in the running text means another system; its footnotes are remarks
  // films, lives and editions also stand as "Name (1965)", so without a list only clearer forms count
  const bodyCites = refs.list.length && !N.fromList ? cit.cites.filter(c => !c.num && c.ref && !c.p.small && c.p.cat !== 'notes' && !c.p.map.every(([, i]) => N.inNote.has(i))).length : (M.body.match(new RegExp(`\\((?:see |e\\.g\\.,? |cf\\. )?\\p{Lu}[\\p{L}'-]+(?:,? (?:and|&|et al\\.?|\\p{Lu}[\\p{L}'-]+))*,? ${YR}[a-z]?(?:[,:;] ?[^()]{0,40})?\\)|(?:et al\\.?|\\p{Lu}[\\p{L}'-]+) \\(${YR}[a-z]?[,:] ?\\d[^()]{0,12}\\)`, 'gu')) || []).length;
  for (const x of N.list) x.cites = segments(x.text).map(s => ({ ...parseCite(s.t), a: s.a, b: s.b, x }));
  const citing = N.list.filter(x => x.cites.some(c => c.kind !== 'comment' && c.kind !== 'titleshort')).length, n = N.list.length;
  if (bodyCites >= Math.max(3, n * 0.25) || citing < 3 || citing < n * 0.45 || (refs.style === 'numbered' && refs.list.length && !N.fromList)) return match;
  const foot = doc.refSection ? [...N.inNote].filter(i => i > doc.refSection.start && !N.fromList && N.kind === 'footnotes') : [];
  if (foot.length && refs.list.length) { for (const i of foot) doc.lines[i].foot = true; Object.assign(refs, parseReferences(doc)); const c = parseCitations(doc, refs); cit.cites = c.cites; cit.secondary = c.secondary; match = matchCitations(doc, refs, cit); }
  const bib = refs.list.length >= 2 && !N.fromList ? refs.list : null;

  // works given in full, in the order they first appear
  const works = [], all = N.list.flatMap(x => x.cites), person = c => c.kind === 'full';
  const sig = c => fold(c.t.replace(/\b(?:hereafter|accessed)\b.*$/i, '').replace(/,?\s*(?:pp?\.?|paras?|at|ch|s|art)\.?\s*[\d\u2013,\s-]+\.?$/i, '').replace(/,\s*\d{1,4}(?:[\u2013-]\d+)?\.?$/, ''));
  for (const c of all) if (FULL.has(c.kind)) {
    const w = works.find(w => w.kind === c.kind && (person(c) ? (sameTitle(w.title, c.title) || w.year === c.year && overlap(w.title, c.title) >= 0.9 && overlap(c.title, w.title) >= 0.9) && (fold(w.names[0].sur) === fold(c.names[0].sur) || lev(fold(w.names[0].sur), fold(c.names[0].sur)) <= 2) || (fold(w.title) === fold(c.title) && fold(w.names[0].sur) === fold(c.names[0].sur)) : c.kind === 'titled' ? sameTitle(w.title, c.title) : c.kind === 'statute' && w.t.slice(0, w.t.search(/\d{4}/) + 4) === c.t.slice(0, c.t.search(/\d{4}/) + 4) && /\d{4}/.test(c.t) || sig(w) === sig(c)));
    const w2 = w || (c.kind === 'titled' && works.find(w => w.kind === 'case' && fold(c.title).length > 5 && fold(w.t).startsWith(fold(c.title))));
    if (w2) { w2.uses.push(c); c.work = w2; } else { const o = { ...c, first: c.x, uses: [c] }; works.push(o); c.work = o; }
  }
  // short forms, "supra note" and Ibid.
  const before = (a, c) => a.x.k < c.x.k || (a.x === c.x && a.a < c.a), byName = s => works.filter(w => w.kind === 'full' && w.names.some(z => { const a = fold(z.sur), b = fold(s); return a === b || (b.length > 3 && a.endsWith(b)) || (a.length > 3 && b.endsWith(a)); }));
  const soFar = []; let acc = ' '; for (const x of N.list) { soFar.push(acc); acc += words(x.text).slice(1); }
  const everything = acc, bibText = bib ? words(bib.map(r => r.raw).join(' ')) : '', strayText = words(N.stray);
  const find = c => { for (const z of c.names) { const ws = byName(z.sur); if (ws.length) return [...ws].sort((a, b) => overlap(c.title, b.title) - overlap(c.title, a.title) || (before(b.uses[0], c) ? 1 : 0) - (before(a.uses[0], c) ? 1 : 0))[0]; } return null; };
  const missing = []; let prev = null, ok = 0, need = 0; const cnt = { full: 0, short: 0, ibid: 0, supra: 0, archive: 0, legal: 0, news: 0 };
  for (const c of all) {
    if (c.kind === 'comment') { if (c.a > 0 || !c.x.cites.some(q => q.kind !== 'comment')) continue; continue; }
    if (FULL.has(c.kind)) { cnt.full++; if (c.kind === 'archive') cnt.archive++; if (c.kind === 'case' || c.kind === 'statute') cnt.legal++; if (c.kind === 'news') cnt.news++; prev = c; c.ok = true; continue; }
    need++;
    if (c.kind === 'ibid') { cnt.ibid++; if (prev && c.x.k - prev.x.k <= 1) { c.work = prev.work; c.ok = !!(prev.work || prev.ok); } prev = c; continue; }
    if (c.kind === 'supra') { cnt.supra++; const t = N.list.find(x => x.n === c.to && x.s === c.x.s); c.target = t; const nm = c.who && surOnly(c.who.split(/,|\band\b|&/)[0].trim()); const ws = nm ? byName(surname(nm)) : []; c.work = ws.find(w => t && w.uses.some(u => u.x === t)) || ws[0] || (t && t.cites.find(q => FULL.has(q.kind))?.work) || null; c.ok = !!t; prev = c; continue; }
    if (c.kind === 'titleshort') { cnt.short++; const w = works.find(w => before(w.uses[0], c) && fold(w.t).includes(fold(c.title).slice(0, 40))); if (w) { c.work = w; c.ok = true; prev = c; } else { c.ok = soFar[c.x.k].includes(words(c.title.split(/[:,]/)[0])); if (!c.ok) need--; } continue; }
    cnt.short++; c.work = find(c); const names = c.names.map(z => z.sur);
    c.ok = !!c.work || names.some(s => has(soFar[c.x.k], s) && all.some(q => q !== c && before(q, c) && !['short', 'shortyear'].includes(q.kind) && has(words(q.t), s))) || (bib && names.some(s => has(bibText, s)));
    prev = c;
    if (c.given || c.kind === 'shortyear' || c.names.some(z => CLASSIC.has(fold(z.sur)))) { if (!c.ok) need--; else ok += 0; continue; }
    if (c.work ? !bib && !before(c.work.uses[0], c) && !names.some(s => has(soFar[c.x.k], s)) : !c.ok) missing.push(c);
  }
  ok = all.filter(c => ['ibid', 'supra', 'short', 'shortyear', 'titleshort'].includes(c.kind) && c.ok).length;
  const coverage = need ? Math.min(1, ok / need) : 1, found = N.list.filter(x => M.marks.has(x.n) || M.tokens.has(x.n)).length / n;
  // One number missing from an otherwise clean run is a fault of the paper, not of the reading, unless the number turns up somewhere it could have been misread
  const swallowed = k => { const q = N.list.findLast(x => x.n < k), t = ` ${q ? q.text : ''} ${N.stray} `; return !q || q.inner || N.list[q.k + 1]?.inner || N.stray.split('\n').some(startNum) || new RegExp(`(?<![\\d])${k}(?![\\d])`).test(t); };
  const absent = N.starts1 && !N.restarts && N.lost.length && N.lost.length <= (n >= 20 ? 2 : 1) && n >= 5 && !N.lost.some(swallowed) ? N.lost : [];
  const numbered = N.starts1 && !N.restarts && (N.gaps === 0 || absent.length === N.gaps), good = n >= 4 && N.starts1 && (numbered || N.gaps <= Math.max(n >= 10 ? 1 : 0, n * 0.04)) && (coverage >= 0.8 || need >= 3 && need - ok <= 1) && found >= 0.8 && (bib || works.length >= 2);
  const info = { N, M, all, works, missing, absent, bib, coverage, numbered, good, soFar, everything, bibText, strayText, stats: { count: n, markers: M.marks.size, full: cnt.full, short: cnt.short + cnt.supra, ibid: cnt.ibid, matched: ok, unresolved: Math.max(0, need - ok), archive: cnt.archive, legal: cnt.legal, news: cnt.news, works: works.length, kind: N.kind, bibliography: !!bib, numbered, read: good ? 'clean' : 'partly' } };
  refs.notes = info; if (!good) return bib ? { ...match, mode: 'notes' } : match; // a bibliography beside notes that were not read well: no verdict either way

  // where each citation stands: the sentence in the text that carries the mark, or else the note itself
  const place = c => { const m = N.restarts ? null : M.marks.get(c.x.n); return { ...(m?.p ? { p: m.p, idx: m.idx, end: m.end } : { p: para(c.x), idx: c.a, end: c.b }), form: 'note', page: c.page || c.kind === 'supra' && /\d\)?,?\s+(?:at\s+)?\[?\d/.test(c.t), names: c.names.length ? c.names.map(z => z.sur) : [c.t.slice(0, 40)], key: c.names.map(z => fold(z.sur)), year: c.year || null, suffix: '', text: c.t.slice(0, 120), note: c.x.n }; };
  if (bib) {
    for (const r of bib) { r.cites = []; listName(r); }
    for (const c of all) { const s = c.work || c; if (!s.names?.length && !s.title) continue; const ks = (s.names || []).map(z => fold(z.sur));
      const hit = bib.filter(r => ks.length ? ks.some(k => r.firstKeys.includes(k) || r.keys.includes(k) || has(words(r.raw), s.names[ks.indexOf(k)].sur)) : fold(r.raw).includes(fold(s.title).slice(0, 30))).sort((a, b) => overlap(s.title, b.raw) - overlap(s.title, a.raw) || (ks.includes(b.firstKeys[0]) ? 1 : 0) - (ks.includes(a.firstKeys[0]) ? 1 : 0))[0];
      if (hit) { c.entry = hit; hit.cites.push(place(c)); } }
  } else {
    refs.list = works.map((w, i) => {
      let raw = w.t; for (const e of w.x.ends) { const at = raw.indexOf(e + ' '); if (at >= 0 && /^(?:\/|10\.$|\S*\d)/.test(raw.slice(at + e.length + 1)) && /[./]$/.test(e)) raw = raw.slice(0, at + e.length) + raw.slice(at + e.length + 1); }
      const r = parseEntry(raw, i + 1), nm = (w.names || []).map(z => z.sur), first = nm[0] || (w.title || raw.replace(/^["']/, '')).split(/[,("]/)[0].slice(0, 60).trim();
      Object.assign(r, { authors: nm.length ? w.names.map(z => z.name) : [first], keys: uniq(nm.flatMap(s => [fold(s), fold(s.split(' ').pop())])), first, firstKeys: nm.length ? uniq([fold(nm[0]), fold(nm[0].split(' ').pop())]) : [fold(first)], corporate: !nm.length, year: w.year || (w.kind === 'full' ? r.year : Number(raw.match(new RegExp(`(?<![\\d/])(${YR})(?![\\d/])`, 'g'))?.pop()) || null), suffix: '', title: w.title || (r.corporate ? '' : r.title), same: false, num: null, page: w.x.page, lines: w.x.lines, doiEnds: w.x.ends, note: w.x.n, noteKind: w.kind });
      if (!nm.length) r.title = w.title || raw.slice(0, 160);
      r.label = `${first.length > 46 ? first.slice(0, 44).trimEnd() + '\u2026' : first}${nm.length > 2 || w.et ? ' et al.' : ''} (${r.year || 'no date'})`;
      r.cites = all.filter(c => c.work === w).map(place); return r;
    });
    refs.style = 'notes'; refs.quality = Math.min(coverage, found); refs.fromNotes = true;
  }
  const done = bib ? bib.filter(r => r.cites.length).length / bib.length : 1, cites = all.filter(c => c.work || c.entry).length;
  return { mode: 'notes', coverage: all.length ? (cnt.full + ok) / Math.max(1, cnt.full + need) : 0, unmatched: [], doubtful: [], mismatch: [], uncited: [], softUncited: [], total: cites, ok: cites, spelling: [], listed: done };
}

// "Surname, Given. Title. Place: Publisher, Year." : the list reader takes the publisher for a corporate author when no year follows the name
function listName(r) {
  const t = r.raw.replace(/^\[?\d{1,3}[\].)]+\s*/, ''), m = /^([^,.;:"(]{2,40}),\s+(?=(?:\p{Lu}\.|\p{Lu}[\p{Ll}'-]+))/u.exec(t); if (!m || !r.corporate) return; const w = nameToks(m[1]); if (!w || w.length > 3) return;
  const q = /["]([^"]{6,200})["]/.exec(t), ch = t.split(/(?<=[\p{Ll}\d)?!"]{2})[.?!]"?\s+|(?<=\b\p{Lu})\.\s+(?=\p{Lu}\p{Ll}+\s)/u), title = q ? q[1] : ch.slice(1).find(c => c.length > 5 && /\s|\p{Ll}{5}/u.test(c)) || '', head = t.slice(0, title ? t.indexOf(title) : 60);
  Object.assign(r, { corporate: false, first: m[1], firstKeys: uniq([fold(m[1]), ...w.map(fold)]).filter(k => k.length > 2), keys: uniq([...head.matchAll(/\p{Lu}[\p{L}'-]+/gu)].map(x => fold(x[0]))), title: (title || r.title).replace(/[\s.,]+$/, ''), authors: [m[1]] });
  r.label = `${m[1]} (${r.year || r.nd || 'no date'})`;
}

// ---------- 5. findings (never Tier A) ----------
export function noteRules({ doc, refs, stats, add }) {
  const I = refs.notes; if (!I) return; stats.notes = I.stats; if (!I.good) { if (I.bib) { stats.refs.mode = 'notes'; stats.refs.route = 'manual'; } return; }
  const { N, M, all, works, bib } = I; stats.refs.mode = 'notes'; stats.refs.route = 'matched'; stats.refs.source = bib ? 'notes_and_list' : 'notes';
  const at = (c, max = 24) => ({ page: c.x.page, quote: quote(c.x.text, c.a, c.b, max), at: [c.x.line, c.a] }), nx = x => `note ${x.n}`, P = n => n == null ? '' : ` on p. ${doc.label(n)}`;
  const entry = r => ({ page: r.page, quote: quote(r.raw, 0, r.raw.length, 20), at: [r.lines[0], 0] });
  const bodyW = words(M.body);
  // spelling first, so that one slip is not raised twice
  const spelt = [], years = [], seen = new Set(), pair = (k, o, to) => { if (!seen.has(k)) { seen.add(k); to.push(o); } };
  const EDN = /\b(?:repr(?:int(?:ed)?)?|rev(?:ised)?\.? ed|\d+(?:st|nd|rd|th) (?:ed|edn|edition)|edition|edn|first published|orig(?:inal(?:ly)?)?|new ed|trans(?:lated)?|vols?)\b/i;
  const mid = (after, y) => fold(after.slice(0, after.search(new RegExp(`(?<!\\d)${y}(?!\\d)`)))).replace(/^(?:in)?/, '');
  const fulls = all.filter(c => c.kind === 'full'), givenOk = (a, b) => { const f = s => fold(s.name.split(/\s+/)[0])[0]; return f(a) === f(b); };
  for (let i = 0; i < fulls.length; i++) for (let j = i + 1; j < fulls.length; j++) { const a = fulls[i], b = fulls[j]; if (!sameTitle(a.title, b.title) || a.quoted !== b.quoted) continue; const sa = fold(a.names[0].sur), sb = fold(b.names[0].sur);
    if (sa !== sb && a.year === b.year && a.names.length === b.names.length && Math.min(sa.length, sb.length) >= 5 && lev(sa, sb) <= (sa.length > 8 ? 2 : 1) && givenOk(a.names[0], b.names[0])) pair('s' + [sa, sb].sort(), { a, b, x: a.names[0].sur, y: b.names[0].sur }, spelt);
    if (sa === sb && a.year && b.year && a.year !== b.year && !EDN.test(a.quoted ? (a.after + ' ' + b.after).replace(/\bvols?\b/gi, '') : a.t + ' ' + b.t) && mid(a.after, a.year).length >= 4 && mid(a.after, a.year) === mid(b.after, b.year)) pair('y' + sa + fold(a.title).slice(0, 20), { a, b }, years); }
  for (const c of I.missing) for (const z of c.names) { const s = fold(z.sur); if (s.length < 5) continue; const w = works.find(w => w.kind === 'full' && c.title && overlap(c.title, w.title) >= 0.6 && w.names.some(q => { const d = lev(fold(q.sur), s); return d && d <= (s.length > 8 ? 2 : 1); })); if (w) { c.spelt = true; const o = w.names.find(q => lev(fold(q.sur), s) <= 2); pair('s' + [fold(o.sur), s].sort(), { a: w.uses[0], b: c, x: o.sur, y: z.sur }, spelt); } }
  if (bib) for (const c of fulls) { const t = fold(c.title); if (t.length < 15) continue; const r = bib.find(r => fold(r.raw).includes(t) && r.firstKeys.includes(fold(c.names[0].sur))); if (!r || !r.year || !c.year || r.year === c.year || r.years?.includes(c.year) || EDN.test(c.after + r.raw)) continue; const m = mid(c.after, c.year); if (m.length >= 4 && fold(r.raw).includes(m)) pair('y' + fold(c.names[0].sur) + t.slice(0, 20), { a: c, r }, years); }
  if (spelt.length + years.length <= 6) {
    for (const s of spelt) add('NOTE-05', 'B', { occ: [at(s.a), at(s.b)], key: 'sp' + fold(s.y), title: 'One author, two spellings in the notes', gap: `${nx(s.a.x)[0].toUpperCase() + nx(s.a.x).slice(1)} has "${s.x}" and ${nx(s.b.x)} has "${s.y}" for what looks like the same work.`, verify: `Search for both spellings, and check the title page of the work.` });
    for (const y of years) add('NOTE-05', 'B', { occ: [at(y.a), y.r ? entry(y.r) : at(y.b)], key: 'yr' + fold(y.a.title).slice(0, 30), title: 'One work, two years', gap: `"${y.a.title}" by ${y.a.names[0].name} is dated ${y.a.year} in ${nx(y.a.x)} and ${y.r ? `${y.r.year} in the bibliography` : `${y.b.year} in ${nx(y.b.x)}`}. The publication details are otherwise the same.`, verify: 'Check the year on the title page. If two editions were used, the notes should say which is which.' });
  }
  // a short form with nothing for it to stand for
  // the sentence must name the work itself: one word of the title may only be the subject of the paper
  const bodyGives = c => c.names.some(z => { const main = keyw(c.title.split(':')[0]), named = main.length > 1 ? main : keyw(c.title); const t = M.body, k = z.sur.split(' ').pop(); let i = -1; while ((i = t.indexOf(k, i + 1)) >= 0) { const w = words(t.slice(Math.max(0, i - 160), i + 260)); if (named.length && named.every(q => w.includes(' ' + q + ' ')) || new RegExp(`${YR}`).test(t.slice(i, i + 40))) return true; } return false; });
  const shorts = uniq(all.filter(c => c.kind === 'short' && !c.given).map(c => fold(c.names[0].sur))), miss = new Map();
  for (const c of I.missing) { const k = fold(c.names[0].sur); if (c.spelt || (!c.op && keyw(c.title).length < 1) || bodyGives(c) || c.names.some(z => has(I.strayText, z.sur))) continue; if (c.names.length === 1 && c.names[0].sur.length < 3) continue; if (!c.op && !c.page && !c.quoted || /\bto (?:the )?\p{Lu}/u.test(c.t)) continue; if (!miss.has(k)) miss.set(k, []); miss.get(k).push(c); }
  if (I.numbered && miss.size && miss.size <= Math.max(2, Math.floor(shorts.length * 0.25))) for (const cs of miss.values()) { const c = cs[0], who = c.names.map(z => z.sur).join(' and '), later = c.work?.uses[0];
    add('NOTE-01', 'B', { occ: cs.map(q => at(q)), key: fold(who), title: later ? 'Short note comes before the full one' : undefined, gap: later ? `${nx(c.x)[0].toUpperCase() + nx(c.x).slice(1)} cites ${who} in short form. The full details come only later, in ${nx(later.x)}.` : `${nx(c.x)[0].toUpperCase() + nx(c.x).slice(1)} cites ${who} in short form${c.title ? `, "${c.title.slice(0, 80)}"` : ''}. No earlier note${bib ? ', and no entry in the bibliography,' : ''} gives the full details.`, verify: `Search for "${c.names[0].sur}" and look for a note that gives the full title, place and year.` }); }
  // pointers to other notes
  const sup = all.filter(c => c.kind === 'supra'), wrong = [];
  // "see note 57" after a book in the same note may mean a note in that book
  if (I.numbered) for (const c of all) if (c.own && (c.own > N.last || I.absent.includes(c.own)) && !c.x.cites.some(q => q.a < c.a && q.kind !== 'comment')) wrong.push({ c: { ...c, to: c.own }, why: c.own > N.last ? `points to note ${c.own}, and the notes end at ${N.last}` : `points to note ${c.own}, and the notes have no number ${c.own}` });
  if (I.numbered) for (const c of sup) {
    if (c.to > N.last) { wrong.push({ c, why: `points to note ${c.to}, and the notes end at ${N.last}` }); continue; }
    if (I.absent.includes(c.to)) { if (!wrong.some(w => w.c.to === c.to)) wrong.push({ c, why: `points to note ${c.to}, and the notes have no number ${c.to}` }); continue; }
    if (!c.who || !c.target || c.to2 || /\band n\b|,\s*\d+\)/.test(c.t)) continue;
    const ks = words(c.who).trim().split(' ').filter(w => w.length > 3 && !/^(?:supra|note|lord|justice|judgment|case|para)$/.test(w)); if (!ks.length) continue;
    const named = x => { const w = words(x.text); return ks.some(k => w.includes(' ' + k + ' ') || w.split(' ').some(z => z.length > 5 && k.length > 5 && lev(z, k) <= 1)); };
    let t = c.target, hop = 0; while (t && IBID.test(t.text) && hop++ < 8) { if (named(t)) break; t = N.list[t.k - 1]; }
    if (!t || named(c.target) || named(t)) continue;
    const m = M.marks.get(c.target.n); if (!m?.p) continue; const near = words(m.p.text.slice(Math.max(0, m.idx - 700), m.idx + 200)); if (ks.some(k => near.includes(' ' + k + ' '))) continue; // the name may stand in the sentence, with only the report in the note
    const home = N.list.find(x => x.k < c.x.k && x !== c.target && x.cites.some(q => FULL.has(q.kind)) && ks.every(k => words(x.text).includes(' ' + k + ' ')));
    if (!home) continue; // without a better note to point to, this could be a name the reader set up elsewhere
    wrong.push({ c, why: `points to note ${c.to} for ${c.who.replace(/^["']|["']$/g, '')}, which that note does not name. Note ${home.n} does` });
  }
  if (wrong.length && wrong.length <= Math.max(3, sup.length * 0.34)) for (const w of wrong) add('NOTE-02', 'B', { occ: [at(w.c), ...(w.c.target ? [{ page: w.c.target.page, quote: quote(w.c.target.text, 0, w.c.target.text.length, 16), at: [w.c.target.line, 0] }] : [])], key: w.c.x.n + ':' + w.c.to, gap: `${nx(w.c.x)[0].toUpperCase() + nx(w.c.x).slice(1)} ${w.why}.`, verify: `Open note ${Math.min(w.c.to, N.last)} and see what it cites. Numbers often slip when a note is added or removed.` });
  // marks and notes, one to one
  if (I.numbered && N.list.length >= 5) {
    const noMark = N.list.filter(x => !M.marks.has(x.n) && !M.tokens.has(x.n)), noNote = M.raised ? [...M.sup].filter(([n, m]) => m.p && n > N.last && n <= N.last + 5 && !/\b(?:table|figure)\b/i.test(m.p.text.slice(0, 20)) && !words(N.list[N.list.length - 1].text + ' ' + N.stray).includes(` ${n} `)) : [];
    const holes = I.absent.map(k => [k, M.sup.get(k) || M.glued.find(g => g.n === k && g.pos > (M.marks.get(k - 1)?.pos ?? Infinity) && g.pos < (M.marks.get(k + 1)?.pos ?? -1))]).filter(([, m]) => m?.p), bad = noMark.length + noNote.length + holes.length;
    if (bad && noMark.length <= (N.list.length < 25 ? 1 : 2) && noNote.length <= 2) { const said = holes.map(([k]) => `The text has a mark for note ${k}, and the notes go from ${N.list.findLast(x => x.n < k).n} to ${N.list.find(x => x.n > k).n}`); if (noNote.length) said.push(`The text has ${noNote.length === 1 ? 'a mark' : 'marks'} for ${noNote.length === 1 ? 'note' : 'notes'} ${noNote.map(([n]) => n).join(', ')}, and the notes end at ${N.last}`); if (noMark.length) said.push(`No mark was found in the text for ${noMark.length === 1 ? 'note' : 'notes'} ${noMark.map(x => x.n).join(', ')}`);
      add('NOTE-03', 'B', { occ: [...holes.concat(noNote).map(([, m]) => ({ page: doc.pageOf(m.p, m.idx), quote: quote(m.p.text, Math.max(0, m.idx - 60), m.idx, 18), at: [m.p.first, m.idx] })), ...noMark.map(x => ({ page: x.page, quote: quote(x.text, 0, x.text.length, 18), at: [x.line, 0] }))], key: 'marks', confidence: 'needs_check', gap: said.join('. ') + '.', verify: 'Look at the page itself for the raised number, since small marks can be lost when a file is read.' }); }
  }
  // notes against the bibliography
  if (bib && bib.length >= 4 && !/\bselect/i.test(doc.refSection?.title || '')) {
    const notesW = I.everything + ' ' + I.strayText + ' ' + bodyW, used = s => s.split(/\s+/).filter(w => w.length > 2).some(w => has(notesW, w));
    const idle = bib.filter(r => !r.cites.length && !r.corporate && r.firstKeys.length && (r.year || r.nd) && r.first.length > 2 && !used(r.first) && !(r.title && fold(r.title).length > 12 && fold(notesW).includes(fold(r.title).slice(0, 24))));
    const out = works.filter(w => w.kind === 'full' && !w.entry && !w.uses.some(u => u.entry) && !w.names.some(z => has(I.bibText, z.sur) || keyw(z.sur).some(k => k.length > 5 && I.bibText.split(' ').some(b => lev(b, k) <= 1))) && !fold(I.bibText).includes(fold(w.title).slice(0, 24)));
    const people = works.filter(w => w.kind === 'full').length, say = [];
    if (idle.length && idle.length <= Math.max(1, bib.length * 0.25)) say.push(['idle', idle.map(entry), `${plural(idle.length, 'entry', 'entries')} in the bibliography ${idle.length === 1 ? 'has a name' : 'have names'} that no note and no sentence mentions: ${idle.slice(0, 6).map(r => r.label).join('; ')}.`, 'In the bibliography, not in the notes', `Search for "${idle[0].first}". The only match should be in the bibliography. Some bibliographies also list background reading.`]);
    if (out.length && people >= 4 && out.length <= Math.max(1, people * 0.2)) say.push(['out', out.map(w => at(w.uses[0])), `${plural(out.length, 'work is', 'works are')} cited in the notes and not listed in the bibliography: ${out.slice(0, 6).map(w => `${w.names[0].sur}, "${w.title.slice(0, 70)}" (note ${w.first.n})`).join('; ')}.`, 'In the notes, not in the bibliography', `Search the bibliography for "${out[0].names[0].sur}". Some journals list only the main works.`]);
    for (const [key, occ, gap, title, verify] of say) add('NOTE-04', 'B', { occ, key, title, gap, verify, confidence: 'needs_check' });
  }
}
// The kind of source, when the note itself settles it. Applied after classify(), which knows lists better than notes.
export function noteSource(r, src) {
  if (!r.noteKind) return src; const set = (cls, why) => ({ ...src, cls, why });
  if (r.noteKind === 'case' || r.noteKind === 'statute') return set('legal', 'The note cites a law, a case or a parliamentary record.');
  if (r.noteKind === 'archive') return /\b(?:government|department|dept|proceedings|secretary|collector|magistrate|commission|ministry|home|revenue|judicial)\b/i.test(r.raw) ? set('official', 'An official record kept in an archive.') : set('other', 'An archive record, letter or interview.');
  if (r.noteKind === 'news' && ['other', 'journal', 'book'].includes(src.cls)) return set('news', 'The note gives a title and a full date, like a newspaper item.');
  if (r.noteKind === 'titled' && src.cls === 'journal' && !r.doi) return set('other', 'A report or document cited by its title.');
  if (r.noteKind === 'full' && !/^[^,]*,\s*["']/.test(r.raw) && /\([^()]*:[^()]*\d{4}\)/.test(r.raw) && !r.doi) return set('book', 'An author, a title, a place and a publisher.');
  if (r.noteKind === 'full' && /^[^,]*,\s*["']/.test(r.raw) && DATE.test(r.raw) && src.cls === 'journal' && !r.doi && !/\b(?:vol|no)\b|\(\d{4}\)/i.test(r.raw)) return set('news', 'An author, a title and a full date, like a newspaper item.');
  if (r.noteKind === 'full' && /\b(?:diss(?:ertation)?|thesis)\b/i.test(r.raw)) return set('grey', 'Described as a thesis.');
  if (r.noteKind === 'full' && src.cls === 'journal' && !r.doi && (/page numbers/.test(src.why) || /\s\d+ \(\d{4}\)\.?$/.test(r.raw)) && !/^[^,]*,\s*["']/.test(r.raw) && !/\b\d+\s+\p{Lu}[\p{L}. ]{4,}\d/u.test(r.raw)) return set('book', 'An author, a title and a place or publisher, like a book.');
  if (r.noteKind === 'full' && ['other', 'news', 'advocacy', 'official', 'legal'].includes(src.cls) && !r.url) return set(/^[^,]*,\s*["']/.test(r.raw) ? 'journal' : 'book', 'An author, a title and a place or publisher, like a book or article.');
  return src;
}
export { pretty };
