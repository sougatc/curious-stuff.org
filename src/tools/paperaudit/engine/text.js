// PaperAudit engine: text clean-up, hashing and small shared helpers. Pure functions, no clock, no network.

const LIG = { '\ufb00': 'ff', '\ufb01': 'fi', '\ufb02': 'fl', '\ufb03': 'ffi', '\ufb04': 'ffl', '\ufb05': 'st', '\ufb06': 'st' };

export function cleanChars(s) {
  return String(s ?? '')
    .replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, '')
    .replace(/[\ufb00-\ufb06]/g, c => LIG[c])
    .normalize('NFKC')
    .replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000\t]/g, ' ')
    .replace(/[\u2018\u2019\u201b\u02bc]/g, "'")
    .replace(/[\u201c\u201d\u201f]/g, '"')
    .replace(/[\u2010\u2011]/g, '-')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
}

// Text used only for hashing: page breaks, line breaks, hyphenation, case and spacing do not change it.
export function canonicalText(s) {
  return cleanChars(s)
    .replace(/([A-Za-z])-\s*\n\s*([a-z])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const K = new Uint32Array(64), H0 = new Uint32Array(8);
(() => {
  let n = 0;
  for (let c = 2; n < 64; c++) {
    let p = true;
    for (let i = 2; i * i <= c; i++) if (c % i === 0) { p = false; break; }
    if (!p) continue;
    const frac = r => { const f = Math.pow(c, r); return ((f - Math.floor(f)) * 4294967296) >>> 0; };
    if (n < 8) H0[n] = frac(1 / 2);
    K[n++] = frac(1 / 3);
  }
})();

export function sha256Bytes(bytes) {
  const l = bytes.length, size = Math.ceil((l + 9) / 64) * 64, buf = new Uint8Array(size);
  buf.set(bytes); buf[l] = 0x80;
  const dv = new DataView(buf.buffer), W = new Uint32Array(64), h = H0.slice();
  dv.setUint32(size - 8, Math.floor(l / 536870912)); dv.setUint32(size - 4, (l << 3) >>> 0);
  const r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < size; o += 64) {
    for (let t = 0; t < 16; t++) W[t] = dv.getUint32(o + t * 4);
    for (let t = 16; t < 64; t++) {
      const a = W[t - 15], b = W[t - 2];
      W[t] = W[t - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + W[t - 7] + (r(b, 17) ^ r(b, 19) ^ (b >>> 10));
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let t = 0; t < 64; t++) {
      const t1 = (k + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + W[t]) >>> 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      k = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
  }
  return [...h].map(v => v.toString(16).padStart(8, '0')).join('');
}
export const sha256 = s => sha256Bytes(new TextEncoder().encode(s));

// JSON with sorted keys, so the same data always gives the same bytes.
export function stableJson(v) {
  if (v === undefined) return 'null';
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(stableJson).join(',') + ']';
  return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stableJson(v[k])).join(',') + '}';
}

export function simhash64(norm) {
  const w = norm.split(' ').filter(Boolean), acc = new Int32Array(64);
  for (let i = 0; i < Math.max(1, w.length - 2); i++) {
    const s = w.slice(i, i + 3).join(' ');
    let a = 0x811c9dc5, b = 0x9e3779b1;
    for (let j = 0; j < s.length; j++) { const c = s.charCodeAt(j); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ (c + 17), 0x85ebca6b) >>> 0; }
    a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d) >>> 0; b = Math.imul(b ^ (b >>> 13), 0x297a2d39) >>> 0;
    a = (a ^ (a >>> 12)) >>> 0; b = (b ^ (b >>> 15)) >>> 0;
    for (let k = 0; k < 32; k++) { acc[k] += (a >>> k) & 1 ? 1 : -1; acc[k + 32] += (b >>> k) & 1 ? 1 : -1; }
  }
  let hex = '';
  for (let i = 0; i < 64; i += 4) { let n = 0; for (let j = 0; j < 4; j++) if (acc[i + j] > 0) n |= 8 >> j; hex += n.toString(16); }
  return hex;
}
export function hamming(a, b) {
  if (!a || !b || a.length !== b.length) return 64;
  let d = 0;
  for (let i = 0; i < a.length; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { d += x & 1; x >>= 1; } }
  return d;
}

export const deaccent = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u00df/g, 'ss').replace(/\u00f8/g, 'o').replace(/\u00d8/g, 'O').replace(/\u0142/g, 'l').replace(/\u0131/g, 'i');
export const fold = s => deaccent(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
export const escRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const uniq = a => [...new Set(a)];
export const plural = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : (many || one + 's')}`;
export const round = (x, d = 1) => Number(Number(x).toFixed(d));

// Verbatim quote of at most `max` words, centred on [s, e) inside text. Footnote marks are dropped.
export function quote(text, s = 0, e = text.length, max = 28) {
  const words = []; const re = /\S+/g; let m;
  while ((m = re.exec(text))) words.push([m.index, m.index + m[0].length]);
  if (!words.length) return '';
  let a = words.findIndex(w => w[1] > s), b = words.length - 1;
  if (a < 0) a = 0;
  while (b > a && words[b][0] >= e) b--;
  let cut = false;
  if (b - a + 1 > max) { b = a + max - 1; cut = true; }
  let spare = max - (b - a + 1), left = Math.min(a, Math.floor(spare / 2)); a -= left; spare -= left;
  const right = Math.min(words.length - 1 - b, spare); if (!cut) b += right;
  const out = text.slice(words[a][0], words[b][1]).replace(/\[\^[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  return (a > 0 ? '\u2026' : '') + out + (b < words.length - 1 ? '\u2026' : '');
}

const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
export const NUMWORD = `(?:(?:${Object.keys(TENS).join('|')})(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|${Object.keys(ONES).filter(k => k !== 'zero').join('|')}|(?:one|two|three|four|five|a) hundred(?: and (?:${Object.keys(TENS).join('|')})(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?)?)`;
export const NUM = `(?:\\d{1,3}(?:[,\\u202f ]\\d{2,3})+|\\d+)`;
export function toNumber(s) {
  s = String(s).trim().toLowerCase();
  if (/^\d/.test(s)) return Number(s.replace(/[, ]/g, ''));
  let n = 0;
  const h = s.match(/^(one|two|three|four|five|a) hundred(?: and (.*))?$/);
  if (h) return (h[1] === 'a' ? 1 : ONES[h[1]]) * 100 + (h[2] ? toNumber(h[2]) : 0);
  for (const p of s.split(/[- ]/)) n += TENS[p] ?? ONES[p] ?? 0;
  return n;
}

import { W, NO, NONE, either } from './lang/words.js';
const ABBR = /(?:\b(?:et al|e\.g|i\.e|etc|cf|vs|v|Dr|Prof|Mr|Mrs|Ms|St|No|Nos|Fig|Figs|Eq|Vol|pp?|ed|eds|Rs|Re|approx|ca|ch|chap|sec|Sec|art|Art|Ltd|Inc|Jr|Sr|Govt|Smt|Shri|ibid|Ibid|op|cit|resp|dept|Dept|U\.S|U\.K|U\.N|Ph\.D|M\.Phil|B\.A|M\.A|a\.m|p\.m)|\b[A-Z])\.$/;
// Sentence ranges [start, end) in a paragraph.
export function sentences(t) {
  const out = []; let s = 0; const re = W('SENT', null) ? new RegExp(W('SENT').source, 'gu') : /[.!?]["')\]]*(?:\[\^[^\]]*\])*\s+(?=["'(\[]?[\p{Lu}\d])/gu; let m;
  while ((m = re.exec(t))) {
    const head = t.slice(s, m.index + 1);
    if (t[m.index] === '.' && either('ABBR', ABBR).test(head.slice(-14))) continue;
    if (t[m.index] === '.' && /\d\.$/.test(head) && /^\s*\d/.test(t.slice(m.index + 1))) continue;
    out.push([s, m.index + m[0].trimEnd().length]); s = m.index + m[0].length;
  }
  if (s < t.length) out.push([s, t.length]);
  return out;
}
