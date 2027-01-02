// How far to trust the text of a page. The grade comes from the page itself: the share of words holding at least one letter the reader was unsure of.
// The bands are tied to measured errors on pages whose true text was known; the figures are in tests/ocr-results.json.
export const LEVELS = {
  good: { label: 'Reads clearly', expected: 'about 1 word in 50 misread, or fewer', text: 'The scan is clear. Expect about 1 word in 50 to be misread, or fewer.' },
  fair: { label: 'Mostly clear', expected: 'up to about 1 word in 10 misread', text: 'Parts of the scan are faint or rough. Up to about 1 word in 10 may be misread, so check figures against the page.' },
  poor: { label: 'Poor scan', expected: 'between 1 word in 8 and half the words misread', text: 'The scan is hard to read. Between 1 word in 8 and half the words may be wrong, and figures too. Treat every result as a hint, not a finding.' },
  unreadable: { label: 'Too poor to check', expected: 'more than half the words misread', text: 'Most words could not be read with any confidence, so a check would mean little. Try a better scan: 300 dots per inch, flat, in even light.' }
};
const ORDER = ['good', 'fair', 'poor', 'unreadable'];
export const level = low => low <= .03 ? 'good' : low <= .11 ? 'fair' : low <= .6 ? 'poor' : 'unreadable';
// stat: contrast 0 to 1, noise, shade (uneven light), textHeight in dots
export function reasons(s) {
  const r = []; if (!s) return r;
  if (s.contrast < .55) r.push('the print is faint'); if (s.noise > .02) r.push('the paper is speckled or stained'); if (s.shade > .2) r.push('the light is uneven'); if (s.textHeight < 31) r.push('the letters are small in the picture');
  return r;
}
// Blackletter (Gothic) type defeats this reader in a way of its own: ch comes out as dh, and the long s as f.
export const gothic = items => { const w = items.map(i => i.str).filter(t => /^\p{L}{3,}/u.test(t)); return w.length > 60 && w.filter(t => /dh|f[dt]h|[bcfghk-np-rtvwxz]f[bcdghkmnpqvwxz]|\p{Ll}d\)/u.test(t)).length / w.length > .06; };
export function make(low, stat, extra = {}, black = false) { const l = level(low), why = l === 'good' ? [] : [...(black && l !== 'fair' ? ['the page looks set in blackletter (Gothic) type, which cannot be read well yet'] : []), ...reasons(stat)], v = LEVELS[l]; return { level: l, label: v.label, text: v.text + (why.length ? ` Why: ${why.join(', ')}.` : ''), reasons: why, expected: v.expected, unsure: Math.round(low * 1000) / 1000, ...extra }; }
// The whole paper: unsure words counted over all pages, but never better than one step above its worst sizeable page.
export function whole(pages) {
  const p = pages.filter(x => x.words > 0); if (!p.length) return make(1, null);
  const n = p.reduce((a, x) => a + x.words, 0), low = p.reduce((a, x) => a + x.low, 0) / n, bad = p.filter(x => x.words > 60 && ['poor', 'unreadable'].includes(level(x.low / x.words)));
  const g = make(low, [...p].sort((a, b) => b.low / b.words - a.low / a.words)[0].stat, {}, p.filter(x => x.gothic).length > p.length / 2); if (g.level === 'good' && bad.length) Object.assign(g, make(.05, bad[0].stat), { unsure: g.unsure });
  if (bad.length && bad.length < p.length) g.text += ` Hardest to read: page${bad.length > 1 ? 's' : ''} ${bad.slice(0, 6).map(x => x.n).join(', ')}${bad.length > 6 ? ' and others' : ''}.`;
  return g;
}

// Many old PDFs already carry text that someone else's software read badly. This looks for words no language would print.
const ODD = /(?:\p{L}\d\p{L})|(?:\p{Ll}\p{Lu}{1,2}\p{Ll}?$)|(?:[\p{L}\d][|\\~^*_{}<>=][\p{L}])|(?:[^\p{L}\p{N}\s]{4,})|(?:([\p{L}])\1\1)/u;
// Old files often lose the spaces between words (historyof, suffragethe). Only some such pairs can be told from real words, so each one found stands for about six.
const GLUED = /^\p{Ll}{4,}(?:of|the)$/u, WHOLE = /(?:proof|hoof|roof|aloof|(?:there|where|here)of|(?:brea|soo|la|sca|clo|loa|see|ba|swa|ti|wri|absin|li)the)$/;
export function oddShare(text) {
  const w = text.split(/\s+/).filter(Boolean); if (w.length < 150) return null; let odd = 0, n = 0;
  for (const raw of w) { const t = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); if (/https?:|www\.|@|doi|10\.\d{4}|\//i.test(raw)) continue; n++; if (!t) { if (!/^[-–\u2014&=+<>%*•·|.…§©$₹]+$/.test(raw)) odd++; continue; }
    if (GLUED.test(t) && !WHOLE.test(t)) odd += 6; else if (ODD.test(t) || (/^[a-z]$/.test(t) && !/^[aeioynprtxzdf]$/.test(t)) || (/^[a-z]{4,}$/.test(t) && !/[aeiouy]/.test(t))) odd++; }
  return n ? Math.min(1, odd / n) : null;
}
// input: what engine/pdf.js returns. Gives null when the text looks sound or there is too little to judge.
export function gradeText(input) {
  if (input?.kind !== 'pdf' || input.ocr) return input?.ocr?.grade || null;
  const o = oddShare(input.pages.map(p => p.lines.map(l => l.t).join('\n')).join('\n')); if (o == null || o < .03) return null;
  const l = o < .08 ? 'fair' : 'poor', v = LEVELS[l];
  return { level: l, label: l === 'fair' ? 'Text has some faults' : 'Text has many faults', text: 'This PDF carries text that another program read from a scan, and some of it came out wrong. ' + (l === 'fair' ? 'Check figures against the page.' : 'Treat every result as a hint, or have it read again here from the page pictures.'), reasons: ['the text inside the file is faulty'], expected: 'not measured', unsure: Math.round(o * 1000) / 1000, oldText: true };
}
export const worst = (a, b) => ORDER.indexOf(a) > ORDER.indexOf(b) ? a : b;
export { gradeText as grade };
// What to tell the reader when a scan cannot be read: [heading, sentence].
export const ERRORS = {
  scan_poor: ['This scan is too poor to check', 'Most of its words could not be read with any confidence, so the checks would mean little. Try a better scan: 300 dots per inch, flat, in even light. Nothing was checked.'],
  no_text: ['No words could be read on these pages', 'The pages may be blank, handwritten, or in a script this tool cannot read yet. It reads printed English and other European languages. Nothing was checked.'],
  load: ['The reading tool could not be fetched', 'It is about 10 MB and is needed once. Check your connection and try again. Nothing was checked.'],
  ocr_start: ['This browser could not start the reading tool', 'Update the browser, or try Chrome, Edge, Firefox or Safari on a computer. You can also paste the text. Nothing was checked.'],
  ocr: ['Reading stopped part way', 'The device may be short of memory. Close other tabs and try again, or add fewer pages at a time. Nothing was checked.'],
  image_type: ['This browser cannot open this kind of picture', 'Save it as a JPG, PNG or PDF and add it again. Nothing was checked.'],
  image_small: ['This picture is too small to read', 'Use a scan of at least 200 dots per inch, or a photo that fills the frame with the page. Nothing was checked.'],
  too_many_pages: ['This scan has more than 400 pages', 'Split it and add the chapter or paper you want checked. Nothing was checked.'],
  abort: ['Reading was stopped', 'Nothing was checked.']
};
