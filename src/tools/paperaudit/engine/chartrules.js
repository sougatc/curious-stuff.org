// The checks on figures. Each one is a fixed rule on what was measured in engine/charts.js, and stays silent when the drawing could not be read well.
import { quote, sentences } from './text.js';
import { num } from './charts.js';

const QTY = /%|\bper ?cents?\b|\bpercentages?\b|\bshares?\b|\bproportions?\b|\bnumbers?\b|\bno\. of\b|\bcounts?\b|\bfrequenc|\brates?\b|\bratios?\b|\bindex|\bscores?\b|\bratings?\b|\bmeans?\b|\baverages?\b|\bmedian|\bmillions?\b|\bbillions?\b|\bthousands?\b|\bcrores?\b|\blakhs?\b|\bRs\b|US\$|[$\u20ac\u00a3\u20b9\u00a5]|\btonnes?\b|\bkg\b|\bkm\b|\bmm\b|\bcm\b|\bhectares?\b|\bacres?\b|\bhours?\b|\bminutes?\b|\bdays?\b|\bweeks?\b|\bmonths\b|\byears of\b|\bage\b|\bper\b|\bincomes?\b|\bprices?\b|\bwages?\b|\bcosts?\b|\brents?\b|\bpopulation\b|\btotals?\b|\bdensity\b|\bodds\b|\bcoefficients?\b|\bestimates?\b|\beffects?\b|\bprobabilit|\bcorrelation|\bdegrees?\b|\bin '?0{3}|\bhow many\b|\bhow much\b|\bhow often\b|\bvalues?\b|\bdistance|\bspending|\bexpenditure|\bsize\b|\bvotes?\b|\bturnout\b|\bdeaths?\b|\bbirths?\b|\bvolume|\bpoints?\b/i;
const UNIT = /%|\bper ?cents?\b|\bpercentages?\b|\bRs\b|\bINR\b|\bUSD\b|\bEUR\b|\bGBP\b|\bdollars?\b|\brupees?\b|\beuros?\b|\bpounds?\b|\bcrowns?\b|\bpesos?\b|\byen\b|\byuan\b|[$\u20ac\u00a3\u20b9\u00a5]|\btonnes?\b|\btons?\b|\bkg\b|\bkilos?\b|\bquintals?\b|\bkm\b|\bmetres?\b|\bmeters?\b|\bmm\b|\bcm\b|\blit(?:re|er)s?\b|\bhectares?\b|\bacres?\b|\bhours?\b|\bhrs?\b|\bminutes?\b|\bmins?\b|\bseconds?\b|\bdays?\b|\bweeks?\b|\bmonths?\b|\bkWh\b|\b[GMT]W?h?\b|\u00b0|\bcelsius\b|\bmillions?\b|\bbillions?\b|\bthousands?\b|\bcrores?\b|\blakhs?\b|\bindex|\bshares?\b|\brates?\b|\bratios?\b|\bscores?\b|\bnumbers?\b|\bcounts?\b|\blog\b|\b(?:19|20)\d\d\s*=\s*100|\([^)]{1,25}\)|\bper\b|\/\s?\p{Ll}/iu;
const MEASURE = /^(?:(?:total|average|mean|median|annual|monthly|weekly|daily|yearly|real|net|gross|household|personal|family|crop|wheat|rice|grain|milk|maize|fish|average monthly|mean monthly|mean annual)\s+)*(?:exports?|imports?|trade|incomes?|wages?|salar(?:y|ies)|earnings|rents?|prices?|costs?|expenditure|spending|revenues?|sales|turnover|takings|budget|loans?|debts?|remittances?|fees?|gdp|value|savings|investment|aid|yields?|production|output|rainfall|precipitation|temperature|distance|weight|height|area|land|harvest|catch|energy|emissions|speed|depth|value of [\p{L} ]{3,30}|(?:water|electricity|fuel|energy|land) use)$/iu;
const TINT = /\b(?:dark(?:er)?|light(?:er)?|solid|dashed|dotted|hatched|shaded|striped|gr[ae]y|black|white|blue|red|green|orange|yellow|purple|brown|pink|teal|left(?:-hand)?|right(?:-hand)?|upper|lower|top|bottom|circles?|squares?|triangles?)\b/i;
const W = b => b[2] - b[0], H = b => b[3] - b[1], near = (a, b, t) => Math.abs(a - b) <= t;
const pc = s => [...s.matchAll(/(?<![\d.,])(\d{1,3}(?:[.,]\d+)?)\s*(?:%|per ?cent\b)/gi)].map(m => ({ v: Number(m[1].replace(',', '.')), dec: (m[1].split(/[.,]/)[1] || '').length }));
const fmt = v => String(Math.round(v * 100) / 100);

const swatched = (w, marks) => marks.some(m => m.k !== 'image' && W(m.b) <= 34 && H(m.b) <= 24 && W(m.b) + H(m.b) > 2.5 && near((m.b[1] + m.b[3]) / 2, w.cy, 5) && w.b[0] - m.b[2] < 20 && w.b[0] - m.b[2] > -2);
const axisFor = (f, set) => f.axes.filter(a => a.dir === set.dir && a.fit && !a.years).map(a => ({ a, d: Math.min(Math.abs(a.lo - set.base), Math.abs(a.hi - set.base)) })).filter(x => set.base > x.a.lo - 25 && set.base < x.a.hi + 25).sort((p, q) => p.d - q.d)[0]?.a;
const read = (a, p) => a.fit.type === 'log' ? Math.exp(a.fit.k * p + a.fit.c) : a.fit.k * p + a.fit.c;
const axisWords = f => new Set(f.axes.flatMap(a => a.words));

// bars with the number printed on them, one number to one bar
function labelled(f, set) {
  const ax = axisWords(f), N = f.area.words.filter(w => w.n && !ax.has(w) && (w.r === 0 || w.r === 90)), out = [], used = new Set(), cand = [];
  for (const o of set.on) for (const w of N) { const [c, e0, e1] = set.dir === 'y' ? [w.cx, w.b[1], w.b[3]] : [w.cy, w.b[0], w.b[2]], off = Math.abs(c - o.c), lo = Math.min(set.base, o.end), hi = Math.max(set.base, o.end); if (off > Math.max(o.th * 0.55, 3)) continue; const mid = (e0 + e1) / 2, d = mid > lo && mid < hi ? 0 : Math.min(Math.abs(e0 - hi), Math.abs(e1 - lo), Math.abs(e1 - hi), Math.abs(e0 - lo)); if (d > 13) continue; cand.push({ o, w, s: off + d * 2 }); }
  cand.sort((a, b) => a.s - b.s); for (const x of cand) { if (used.has(x.o) || used.has(x.w)) continue; used.add(x.o); used.add(x.w); out.push(x); } return out;
}
// bars laid end to end
function chains(f) {
  const R = f.area.marks.filter(m => m.k === 'rect' && m.fill && !/^#(?:f[a-f]){3}$/i.test(m.fill) && W(m.b) > 2 && H(m.b) > 2), out = [], ax = axisWords(f), N = f.area.words.filter(w => !ax.has(w) && (w.n || pc(w.s).length === 1));
  for (const d of [0, 1]) { const q = 1 - d, done = new Set(); for (const r of R) { if (done.has(r)) continue; const row = R.filter(x => near(x.b[q], r.b[q], 0.8) && near(x.b[q + 2], r.b[q + 2], 0.8)).sort((a, b) => a.b[d] - b.b[d]); const ch = []; for (const x of row) { const l = ch[ch.length - 1]; if (!l || near(x.b[d], l.b[d + 2], 1)) ch.push(x); else if (near(x.b[d], l.b[d], 0.6)) continue; else if (ch.length >= 3) break; else { ch.length = 0; ch.push(x); } } row.forEach(x => done.add(x)); if (ch.length < 3 || new Set(ch.map(x => x.fill)).size < 3) continue;
    const lab = ch.map(x => N.filter(w => w.cx > x.b[0] - 1 && w.cx < x.b[2] + 1 && w.cy > x.b[1] - 1 && w.cy < x.b[3] + 1)); out.push({ parts: ch, labels: lab, full: lab.every(l => l.length === 1), dir: d }); } }
  return out;
}

// in a picture, print beside a scale that could not be read may be its title, so nothing is claimed
const blot = (f, a) => a.dir === 'y' ? f.area.ink(0, a.lo, Math.min(...a.words.map(w => w.b[0])) - 3, a.hi) > 0.004 : f.area.ink(a.lo, 0, a.hi, Math.min(...a.words.map(w => w.b[1])) - 3) > 0.004;
// the faults of one figure. Each: { code, text, ...}
export function checkFigure(f) {
  const out = [], add = (code, text, x = {}) => out.push({ code, text, ...x }); if (!['chart', 'pie'].includes(f.kind)) return out;
  const { words, marks, b: fb } = f.area, ax = axisWords(f), notes = (f.notes || []).filter(t => t.length < 260).join(' '), src = /^(?:sources?|notes? on source|data)\s*:/i, said = `${f.caption} | ${words.filter(w => !w.n && !src.test(w.s)).map(w => w.s).join(' | ')} | ${(f.notes || []).filter(t => t.length < 260 && !src.test(t)).join(' ')}`;
  const ticks = f.axes.some(a => a.words.some(w => w.n.unit)), pct = /%|\bper ?cents?\b|\bpercentages?\b/i.test(said) || words.some(w => w.n?.unit === '%');
  const plot = (() => { const ys = f.axes.filter(a => a.dir === 'y'), xs = f.axes.filter(a => a.dir === 'x'); let [x0, y0, x1, y1] = fb; if (ys.length) { y0 = Math.min(...ys.map(a => a.lo)); y1 = Math.max(...ys.map(a => a.hi)); } const at = ys.map(a => a.at).filter(v => v < (fb[0] + fb[2]) / 2); if (at.length) x0 = Math.min(...at); if (xs.length) { const below = xs.map(a => a.at).filter(v => v < (fb[1] + fb[3]) / 2); if (!ys.length && below.length) y0 = Math.min(...below) + 6; } return [x0, y0, x1, y1]; })();

  // ---- 1. a number axis that says nothing about its numbers
  const touch = b => { const c = b.on.map(o => o.c).sort((p, q) => p - q); return b.on.length >= 5 && !b.stack.length && c.every((v, i) => !i || v - c[i - 1] < b.on[0].th * 1.06); }, cat = d => f.bars.some(b => b.dir !== d && !touch(b)); // the axis along the bars holds their names
  const words0 = words.filter(w => !w.n && /\p{L}{2}|%/u.test(w.s));
  const scale = f.axes.filter(a => a.fit && !a.years && a.words.length >= 4 && !cat(a.dir) && a.words.every(w => !w.n.unit) && (a.dir === 'y' ? a.hi - a.lo > H(fb) * 0.3 : a.hi - a.lo > W(fb) * 0.2));
  const titleOf = a => a.dir === 'y'
    ? words0.filter(w => (w.r === 90 || w.r === 270) ? w.cy > a.lo - 30 && w.cy < a.hi + 30 : ((w.b[1] > a.hi - 2 && w.b[1] < a.hi + 42 && Math.abs(w.cx - a.at) < 62 && w.s.split(' ').length <= 5) || (w.b[2] < Math.min(...a.words.map(u => u.b[0])) + 1 && w.cy > a.lo - 8 && w.cy < a.hi + 8)))
    : words0.filter(w => w.r === 0 && w.b[3] < a.at + 1 && !swatched(w, marks) && w.cx > a.lo - 40 && w.cx < a.hi + 40);
  const low = plot[1], names = new Set(f.bars.flatMap(b => words.filter(w => !w.n && w.r !== 90 && (b.dir === 'x' ? w.b[2] < b.base + 3 : w.b[3] < b.base + 3)))), saidQ = d => `${f.caption} | ${words.filter(w => !w.n && !names.has(w) && !src.test(w.s) && (d === 'x' ? w.r !== 90 && w.r !== 270 : w.r !== 0 || w.cy > low - 4)).map(w => w.s).join(' | ')} | ${(f.notes || []).filter(t => /^notes?\b/i.test(t)).join(' ')}`;
  if (f.kind === 'chart') for (const d of ['y', 'x']) { if (QTY.test(saidQ(d))) continue; const s = scale.filter(a => a.dir === d); if (s.length && s.every(a => !titleOf(a).length && !(f.area.ink && blot(f, a)))) add(d === 'y' ? 'NOTITLE-Y' : 'NOTITLE-X', `the ${d === 'y' ? 'upright' : 'bottom'} scale runs from ${s[0].words[0].s} to ${s[0].words.at(-1).s} and nothing says what the numbers are`, { axis: d }); }

  // ---- 2. a title that names a measure but no unit
  if (f.kind === 'chart' && !ticks) { const t = scale.flatMap(a => titleOf(a).filter(w => a.dir === 'x' || w.r !== 0)).map(w => w.s).filter(s => MEASURE.test(s)); if (t.length && !UNIT.test(said)) add('NOUNIT', `the scale is called "${t[0]}", with no unit`, { title: t[0] }); }

  // ---- 3. bars that start above zero
  for (const s of f.bars) { const a = axisFor(f, s); if (!a || a.fit.type !== 'linear' || a.words.length < 3 || s.on.some(o => o.sign < 0)) continue; const v = read(a, s.base), top = Math.max(...a.words.map(w => w.n.v)), low = Math.min(...a.words.map(w => w.n.v)); if (low > 0 && v > 0.05 * top && a.words.every(w => w.n.v > 0) && Math.abs((a.fit.k > 0 ? a.lo : a.hi) - s.base) < 40 && s.on.every(o => read(a, o.end) >= v - 0.01 * top)) { const ends = s.on.map(o => read(a, o.end)), hi = Math.max(...ends), lo2 = Math.min(...ends); add('CUTAXIS', `the bars start at ${fmt(Math.abs(v - low) < 0.03 * top ? low : Math.round(v))}, not at zero`, { start: v, seen: (hi - v) / Math.max(1e-9, lo2 - v), real: hi / lo2 }); break; } }

  // ---- 4. parts that should make 100%
  const sum = L => { const s = L.reduce((t, x) => t + x.v, 0), dec = Math.min(...L.map(x => x.dec)), slack = Math.max(0.6, Math.min(2.5, L.length * 0.5 * 10 ** -dec)) + 0.05; return Math.abs(s - 100) > slack ? Math.round(s * 10) / 10 : null; };
  for (const p of f.pies) { const L = words.filter(w => w.r === 0 && Math.hypot(w.cx - p.c[0], w.cy - p.c[1]) < p.r * 1.75 + 10).flatMap(w => pc(w.s)); if (L.length === p.slices.length && L.length >= 2) { const s = sum(L); if (s != null && s > 60 && s < 160) { add('PIE100', `the slices are marked ${L.map(x => fmt(x.v) + '%').join(', ')}, which add up to ${s}%`, { sum: s }); break; } } }
  const ch = f.kind === 'chart' ? chains(f) : []; if (pct) { const L = ch.filter(c => c.full && !(f.bars.length && f.bars.every(b => b.dir === (c.dir ? 'x' : 'y')))).map(c => c.labels.map(l => l[0].n ? { v: l[0].n.v, dec: l[0].n.dec } : pc(l[0].s)[0])), long = ch.map(c => c.parts.at(-1).b[c.dir + 2] - c.parts[0].b[c.dir]), same = long.length && Math.max(...long) - Math.min(...long) < 3, badS = same ? L.map(sum).filter(s => s != null && s > 60 && s < 160) : []; if (badS.length && (badS.length <= L.length / 3 || L.length === 1)) add('PIE100', `the parts of ${L.length === 1 ? 'the bar' : 'one bar'} add up to ${badS[0]}%`, { sum: badS[0] }); }

  // ---- 5. the printed number and the drawn length disagree
  for (const s of f.bars) { if (s.stack.length) continue; const L = labelled(f, s); if (L.length < 3) continue; const a = axisFor(f, s), top = Math.max(...L.map(x => Math.abs(x.w.n.v))) || 1; let g = null;
    if (a && a.fit.type === 'linear' && a.words.length >= 4) g = o => Math.abs(read(a, o.end)); else if (!a) { const k = L.map(x => Math.abs(x.w.n.v) / x.o.len).sort((p, q) => p - q)[Math.floor(L.length / 2)]; g = o => o.len * k; }
    if (!g) continue; const d = L.map(x => ({ ...x, r: g(x.o), e: Math.abs(Math.abs(x.w.n.v) - g(x.o)) })), ok = d.filter(x => x.e < 0.03 * top), off = d.filter(x => x.e > 0.1 * top); if (off.length && ok.length >= 2 && ok.length >= 0.6 * d.length && off.length <= Math.max(1, d.length * 0.25)) { const x = off[0], nm = nameOf(f, s, x.o); add('BARLABEL', `${nm ? `the bar for "${nm}"` : 'one bar'} is marked ${x.w.s}, but it is drawn as long as a bar of about ${fmt(x.r >= 10 ? Math.round(x.r) : Math.round(x.r * 10) / 10)}`, { printed: x.w.n.v, drawn: x.r }); break; } }

  // bars with their numbers and no scale: the lengths must share one starting point, and that point must be zero
  if (!out.some(i => ['BARLABEL', 'CUTAXIS'].includes(i.code))) for (const s of f.bars) { if (s.stack.length || axisFor(f, s)) continue; const L = labelled(f, s).filter(x => x.w.n.v > 0); if (L.length < 3 || L.length < s.on.length * 0.8) continue; const X = L.map(x => x.o.len), Y = L.map(x => x.w.n.v), n = L.length, mx = X.reduce((a, b) => a + b) / n, my = Y.reduce((a, b) => a + b) / n, sxx = X.reduce((t, x) => t + (x - mx) ** 2, 0), k = X.reduce((t, x, i) => t + (x - mx) * (Y[i] - my), 0) / (sxx || 1), c = my - k * mx, top = Math.max(...Y); if (Math.max(...Y) - Math.min(...Y) < 0.06 * top) continue; if (k > 0 && c > 0.15 * top && Y.every((y, i) => Math.abs(y - c - k * X[i]) < 0.02 * top)) { add('CUTAXIS', `the lengths of the bars only fit their printed numbers if they start at about ${fmt(Math.round(c))}, not at zero, and no scale is shown`, { start: c, seen: Math.max(...X) / Math.min(...X), real: top / Math.min(...Y) }); break; } }
  if (!f.area.ink) for (const c of ch.filter(c => c.full && pct)) { const V = c.labels.map(l => l[0].n ? l[0].n.v : pc(l[0].s)[0].v), t = V.reduce((a, b) => a + b, 0), len = c.parts.map(p => p.b[c.dir + 2] - p.b[c.dir]), T = len.reduce((a, b) => a + b, 0), i = V.map((v, j) => Math.abs(v / t - len[j] / T)).reduce((b, e, j, A) => e > A[b] ? j : b, 0); if (t > 85 && t < 115 && Math.abs(V[i] / t - len[i] / T) > 0.12) { add('BARLABEL', `a part marked ${fmt(V[i])}% is drawn as ${Math.round(len[i] / T * 100)}% of its bar`, { printed: V[i], drawn: len[i] / T * 100 }); break; } }

  // ---- 6. uneven steps at even distances
  const drawn = f.lines.length || f.bars.length || marks.filter(m => m.k === 'curve').length > 5;
  if (f.kind === 'chart' && drawn && !f.area.ink) for (const a of f.axes) { if (a.fit || !a.even || a.words.length < 4 || cat(a.dir)) continue; const v = a.words.map(w => w.n.v), st = v.slice(1).map((x, i) => Math.abs(x - v[i])), r = v.slice(2).map((x, i) => x / v[i + 1]); if (Math.max(...st) < 1.5 * Math.min(...st)) continue; if (v[0] === 0 && r.length > 1 && r.every(x => near(x, r[0], 0.05 * r[0]))) continue; const span = a.hi - a.lo; if (span < (a.dir === 'y' ? H(fb) : W(fb)) * 0.4) continue; add('UNEVEN', `the scale reads ${a.words.map(w => w.s).slice(0, 7).join(', ')} at equal distances`, { axis: a.dir }); break; }

  // ---- 7. several colours and no key
  if (f.kind === 'chart' && !f.area.ink && !TINT.test(f.caption + ' ' + notes)) {
    const leg = words.filter(w => w.r === 0 && swatched(w, marks.filter(m => !f.bars.some(b => b.on.some(o => o.r === m) || b.stack.some(o => o.r === m))))).length >= 2, inside = words0.filter(w => w.r === 0 && w.cy > plot[1] + 3 && w.cy < plot[3] + 2 && w.cx > plot[0] + 4).length;
    let many = 0; for (const s of f.bars) { const all = [...s.on.map(o => ({ c: o.c, th: o.th, fill: o.fill })), ...s.stack.map(o => ({ c: o.c, th: o.th, fill: o.fill }))].sort((p, q) => p.c - q.c), groups = []; for (const o of all) { const g = groups[groups.length - 1]; if (g && o.c - g[g.length - 1].c < o.th * 1.25) g.push(o); else groups.push([o]); } const key = g => [...new Set(g.map(o => o.fill))].sort().join(), k = groups.map(key).filter(x => x.includes(',')); const best = k.filter(x => x === k[0]).length; if (k.length >= 2 && best >= 2 && groups.length >= 2) many = Math.max(many, k[0].split(',').length); }
    const LN = f.lines.filter(m => W(m.b) > W(fb) * 0.35), kinds = new Set(LN.map(m => m.stroke + m.dash)); if (!f.bars.length && kinds.size >= 2 && f.axes.filter(a => a.dir === 'y').length < 2) many = Math.max(many, kinds.size);
    if (many >= 2 && !leg && !inside && f.axes.length) add('NOLEGEND', `it uses ${many} colours or line styles, and no key was found`, { series: many });
  }
  return out;
}

// the name printed beside a bar
function nameOf(f, s, o) { const th = Math.max(o.th * 0.9, 8), ws = f.area.words.filter(w => !w.n && w.r === 0 && (s.dir === 'y' ? w.b[3] < s.base + 2 && w.b[3] > s.base - 30 && Math.abs(w.cx - o.c) < th : w.b[2] < s.base + 2 && Math.abs(w.cy - o.c) < Math.max(6, o.th * 0.6))); return ws.sort((a, b) => b.cy - a.cy || a.cx - b.cx).map(w => w.s).join(' ').trim(); }

// names and the numbers printed for them, for comparing with the text
export function pairs(f) {
  const P = new Map(), put = (k, v) => { k = k.replace(/[:,(]\s*$/, '').trim(); if (k.length < 2 || k.length > 50) return; if (!P.has(k)) P.set(k, []); P.get(k).push(v); }; if (!f.area) return P; const ax = axisWords(f), words = f.area.words;
  for (const w of words) { const m = /^(\p{L}.{1,45}?)[\s:,(]+(\d{1,3}(?:[.,]\d+)?)\s*%\)?$/u.exec(w.s); if (m) put(m[1], Number(m[2].replace(',', '.'))); }
  for (const p of f.pies) for (const w of words.filter(w => w.n && w.r === 0 && Math.hypot(w.cx - p.c[0], w.cy - p.c[1]) < p.r * 1.75)) { const t = words.filter(u => !u.n && u.r === 0 && /\p{L}{2}/u.test(u.s) && Math.abs(u.cx - w.cx) < Math.max(30, W(u.b) / 2) && u.cy > w.cy && u.cy - w.cy < u.size * 1.7); if (t.length === 1) put(t[0].s, w.n.v); }
  for (const s of f.bars) { const L = labelled(f, s); if (L.length < 2 || s.stack.length) continue; const cs = s.on.map(o => o.c).sort((a, b) => a - b), th = s.on[0].th; if (cs.some((c, i) => i && c - cs[i - 1] < th * 1.15)) { // groups of bars: the name stands under the whole group
      const G = []; for (const x of [...L].sort((a, b) => a.o.c - b.o.c)) { const g = G[G.length - 1]; if (g && x.o.c - g[g.length - 1].o.c < th * 1.3) g.push(x); else G.push([x]); } for (const g of G) { if (g.length > 1) continue; const c = (g[0].o.c + g.at(-1).o.c) / 2, k = nameOf(f, s, { c, th: th * 1.2 }); if (k) g.forEach(x => put(k, x.w.n.v)); }
    } else for (const x of L) { const k = nameOf(f, s, x.o); if (k) put(k, x.w.n.v); else { const y = words.find(w => w.n && ax.has(w) && /^\d{4}$/.test(w.s) && Math.abs((s.dir === 'y' ? w.cx : w.cy) - x.o.c) < th * 0.6); if (y) put(y.s, x.w.n.v); } } }
  if (!f.bars.length && f.lines.length === 1) { const base = Math.min(...f.axes.filter(a => a.dir === 'y').map(a => a.lo), f.area.b[3]), names = words.filter(w => w.r === 0 && w.b[3] < base + 1 && w.b[3] > base - 22), N = words.filter(w => w.n && !ax.has(w) && w.r === 0 && w.cy > base); for (const k of names) { const v = N.filter(w => Math.abs(w.cx - k.cx) < 9); if (v.length === 1) put(k.s, v[0].n.v); } }
  return P;
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// a sentence that names the figure and gives another number for one of its bars or slices
export function disagree({ pairs: P, pct: isPct }, sents) {
  if (!P?.length) return null; const all = P.flatMap(([, v]) => v);
  for (const s of sents) {
    const t = s.t; if (/\b(?:points?|times|differ\w*|gap|by \d[\d.]* ?(?:%|per|points)|twice|half|double|combined|together|total|sum|altogether|fewer|between|from \d)\b/i.test(t)) continue;
    const nums = [...t.matchAll(/(?<![\p{L}\d.,])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?![\d]|[.,]\d)(\s*(?:%|per ?cent\b|percent\b))?/giu)].filter(m => !/(?:fig(?:ure|s|ures)?|chart|graph|table|exhibit|section|n\s*=|p\.)\.?\s*$/i.test(t.slice(0, m.index)) && !(/^(?:1[6-9]|20)\d\d$/.test(m[1]) && !m[2])).map(m => ({ i: m.index, e: m.index + m[0].length, v: Number(m[1].replace(/,/g, '')), pc: !!m[2] }));
    const names = []; for (const [k, v] of P) for (const m of t.matchAll(new RegExp(`(?<![\\p{L}\\d])${esc(k).replace(/y$/, '(?:y|ies)')}(?:e?s)?(?![\\p{L}\\d])`, 'giu'))) names.push({ k, v, i: m.index, e: m.index + m[0].length });
    for (const c of names) for (let j = nums.length - 1; j >= 0; j--) if (nums[j].i >= c.i && nums[j].e <= c.e + 1) nums.splice(j, 1);
    const top = names.filter(a => !names.some(b => b !== a && b.i <= a.i && b.e >= a.e && b.e - b.i > a.e - a.i)), dist = (a, b) => { const [p, q] = a.e <= b.i ? [a.e, b.i] : b.e <= a.i ? [b.e, a.i] : [0, 0]; return q - p + (/[,;:]|\b(?:and|but|while|whereas|against|compared)\b/i.test(t.slice(p, q)) ? 14 : 0); };
    for (const c of top) { if (c.v.length > 1) continue; const sameK = nums.filter(x => dist(x, c) < 70 && !top.some(o => o !== c && ((o.i > Math.min(x.e, c.e) - 1 && o.e < Math.max(x.i, c.i) + 1)))).sort((a, b) => dist(a, c) - dist(b, c)); const x = sameK[0]; if (!x || (sameK[1] && dist(sameK[1], c) - dist(x, c) < 5) || (isPct !== x.pc && isPct) || (x.pc && !isPct)) continue; if (top.length > 1 && nums.length !== top.length) continue; if (top.some(o => o !== c && dist(o, x) < dist(c, x))) continue;
      const loose = /\b(?:about|around|nearly|almost|roughly|some|over|more than|less than|under|approximately|close to|just)\s*$/i.test(t.slice(0, x.i)) ? 0.06 : 0, ok = v => Math.abs(v - x.v) <= Math.max(0.51, loose * Math.abs(v)); if (c.v.some(ok) || all.some(v => Math.abs(v - x.v) < 0.051)) continue; if (all.some((a, i) => all.some((b, j) => i < j && (near(a + b, x.v, 0.15))))) continue;
      return { name: c.k, text: x.v, chart: c.v, sent: s }; }
  }
  return null;
}

const WORD = '(?:supplementary |online )?(?:fig(?:ure|s|ures)?|charts?|graphs?|exhibits?|maps?|diagrams?|plates?|illustrations?|images?|infographics?)';
const NO = '(?:[A-Z]{1,2}[-.]?)?\\d{1,3}(?:[.-]\\d{1,2})?|[IVX]{1,5}';
const LIST = new RegExp(`^(?:\\d{1,3}\\s+)?${WORD}\\.?\\s*(?:${NO})\\s*[:.|]\\s*[\\p{Lu}"'\u201c]`, 'iu');
// which figures the running text names
export function mentions(lines, caps, inFig = () => false) {
  const skip = new Set(caps.flat().map(l => l.join(':'))), L = lines.filter(l => !skip.has(l.page + ':' + Math.round(l.y) + ':' + Math.round(l.x)) && !/\.{4,}|\u2026{2,}/.test(l.t) && !inFig(l) && !LIST.test(l.t)), got = new Map(), near2 = [];
  let t = ''; const at = [], start = new RegExp(`^(?:\\d{1,3}\\s+)?${WORD}\\.?\\s*(?:${NO})(?![\\p{L}\\d])`, 'iu'), perPage = new Map(); for (const l of L) if (start.test(l.t)) perPage.set(l.page, (perPage.get(l.page) || 0) + 1); for (const l of L) { if (perPage.get(l.page) >= 5 && start.test(l.t)) continue; at.push([t.length, l.page]); if (l.head && t) t = t.replace(/\s*$/, t.trim().endsWith('.') ? ' ' : '. '); t += l.t.replace(/\[\^[^\]]*\]/g, '') + (/\p{L}-$/u.test(l.t) ? '' : l.head ? '. ' : ' '); } const page = i => { let p = at[0]?.[1]; for (const [s, n] of at) { if (s <= i) p = n; else break; } return p; };
  const re = new RegExp(`\\b${WORD}\\.?\\s*((?:${NO})[a-z]?(?:\\s*\\([a-z]\\))?(?:\\s*(?:,|;|and|&|to|or|\\u2013|-|through)\\s*(?:and\\s+)?(?:${WORD}\\.?\\s*)?(?:${NO})[a-z]?(?![\\p{L}\\d]))*)`, 'giu');
  for (const m of t.matchAll(re)) { const ns = [...m[1].matchAll(/([A-Z]{1,2}[-.]?)?(\d{1,3}(?:\.\d{1,2})?)|\b[IVX]{1,5}\b/g)].map(x => x[0]); const r = /(\d+)[a-z]?\s*(?:to|\u2013|-|through)\s*(?:\p{L}+\.?\s*)?(\d+)/iu.exec(m[1]); if (r && Number(r[2]) - Number(r[1]) < 30) for (let k = Number(r[1]); k <= Number(r[2]); k++) ns.push(String(k)); for (const n of ns) { const k = n.toLowerCase(); if (!got.has(k)) got.set(k, []); got.get(k).push(m.index); } }
  for (const m of t.matchAll(new RegExp(`\\b(?:(?:the |this |above |below |following |next |preceding |accompanying |see ){1,3}${WORD}\\b(?! ?\\d)|${WORD} (?:below|above|overleaf|opposite))`, 'giu'))) near2.push([page(m.index), /below|following|next|overleaf/i.test(m[0]), /above|preceding/i.test(m[0])]);
  const sents = sentences(t).map(([a, b]) => ({ a, b, t: t.slice(a, b), page: page(a) })); return { got, near: near2, sents, of: no => { const k = no.toLowerCase(), i = got.get(k) || got.get(k.replace(/[a-z]$/, '')) || []; return sents.filter(s => i.some(x => x >= s.a && x < s.b)); }, has: no => got.has(no.toLowerCase()) || got.has(no.toLowerCase().replace(/[a-z]$/, '')) };
}
// What is kept of each figure once it has been measured: plain data, small enough to store and the same on every device.
const r1 = v => Math.round(v * 10) / 10;
export const slim = f => {
  const ok = f.area && f.kind !== 'picture', at = f.place || f.at || f.area?.b, seen = ok && ['chart', 'pie'].includes(f.kind);
  return { page: f.page, label: f.label, no: f.no, appendix: !!f.appendix, caption: f.caption, lines: f.lines0 || f.cap.lines.map(l => [l.page, Math.round(l.y), Math.round(l.x)]), at: at ? at.map(r1) : null, form: f.form || null, kind: f.kind,
    ...(f.kind === 'picture' || f.read ? { images: f.images.map(m => ({ b: m.b.map(r1) })), notes: f.notes || [] } : {}), ...(f.read ? { read: true } : {}),
    ...(seen ? { issues: checkFigure(f).map(({ code, text }) => ({ code, text })), pairs: [...pairs(f)], pct: /%|\bper ?cents?\b|\bpercentages?\b/i.test(f.caption + ' ' + f.area.words.map(w => w.s).join(' ') + ' ' + (f.notes || []).join(' ')) } : {}) };
};
// figures after slim(), and the lines of the paper
export function checkAll(figs, lines) {
  const own2 = l => figs.some(({ at, page }) => at && page === l.page && l.y > at[1] - 26 && l.y < at[3] + 16 && (l.y > at[1] - 1 && l.y < at[3] - 2 || !/(?:\p{L}+[,.]? ){5}/u.test(l.t)) && (l.x + l.x2) / 2 > at[0] - 60 && (l.x + l.x2) / 2 < at[2] + 60);
  const M = mentions(lines, figs.map(f => f.lines), own2), seen = new Map(); for (const f of figs) seen.set(f.no, (seen.get(f.no) || 0) + 1);
  return figs.map(f => {
    const issues = [...(f.issues || [])];
    if (!M.has(f.no) && !f.appendix && !/^[A-Z]/.test(f.no) && seen.get(f.no) === 1 && f.kind !== 'none' && !M.near.some(([p, dn, up]) => p === f.page || (dn && p === f.page - 1) || (up && p === f.page + 1))) issues.push({ code: 'UNMENTIONED', text: 'the text never refers to it' });
    const d = disagree(f, M.of(f.no)); if (d) issues.push({ code: 'TEXTMISMATCH', text: `the text gives ${fmt(d.text)} for "${d.name}", and the figure prints ${d.chart.map(fmt).join(' and ')}`, sent: d.sent });
    return { ...f, issues };
  });
}
