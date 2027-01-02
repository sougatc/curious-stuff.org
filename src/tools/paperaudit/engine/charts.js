// Reads the figures of a PDF: where each one sits, the words and numbers printed in it, its axes, bars and slices.
// Works on positions and drawing commands only, so it runs the same in the page, in a worker and in tests. No pixels are drawn here.
import { cleanChars } from './text.js';

const LABEL = /^(?:(supplementary|online|appendix)\s+)?(figure|fig|chart|graph|exhibit|map|diagram|plate|illustration|image|infographic)s?\s*\.?\s*((?:[A-Z]{1,2}[-.]?)?\d{1,3}(?:[.-]\d{1,2})?[a-z]?|[IVX]{1,5})(?![\d\p{L}%])\s*([.:|\u2013\u2014-]|\)|$)?\s*(.*)$/iu;
const VERB = /^(?:(?:and|to|or|below|above|also|in|of|on|is|are|was|has|shows?|presents?|plots?|displays?|illustrates?|gives?|reports?|depicts?|summari[sz]es|compares?|provides?|indicates?|suggests?|reveals?|makes?|describes?|sets|tells|traces|maps|breaks|puts|that|which|we|the same)\b|[,;)\]])/;
const NUMERIC = /^[(]?\s*([-\u2212\u2013+]?)\s*(?:Rs\.?|INR|US\$|USD|EUR|GBP|[$\u20ac\u00a3\u20b9\u00a5])?\s*([-\u2212]?)(\d{1,3}(?:[ ,\u2009']\d{2,3})+(?:\.\d+)?|\d+(?:[.,]\d+)?|\.\d+)\s*(%|per cent|percent|k|K|m|M|mn|bn|B|lakh|crore|\u00b0C?)?\s*[)]?$/;
export function num(s) {
  const t = s.trim(), m = NUMERIC.exec(t); if (!m) return null;
  let d = m[3]; d = /^\d{1,3}(?:[ ,\u2009']\d{2,3})+(?:\.\d+)?$/.test(d) && !/^\d{1,3},\d{2}$/.test(d) ? d.replace(/[ ,\u2009']/g, '') : d.replace(',', '.');
  const neg = m[2] || (m[1] && m[1] !== '+') || /^\(.*\)$/.test(t) && !/%/.test(t) && false; return { v: (neg ? -1 : 1) * Number(d), unit: m[4] || (/[$\u20ac\u00a3\u20b9\u00a5]|Rs|INR|USD|EUR|GBP/.test(t) ? 'money' : ''), dec: (d.split('.')[1] || '').length };
}
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const box = pts => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of pts) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c, d]; };
const cut = (b, c) => [Math.max(b[0], c[0]), Math.max(b[1], c[1]), Math.min(b[2], c[2]), Math.min(b[3], c[3])];
const W = b => b[2] - b[0], H = b => b[3] - b[1];
const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// ---------- drawing commands ----------
export function readMarks(OPS, ops) {
  const marks = [], st = []; let g = { m: [1, 0, 0, 1, 0, 0], clip: [-1e6, -1e6, 1e6, 1e6], fill: '#000000', stroke: '#000000', lw: 1, ca: 1, CA: 1, dash: '' }, clipNext = false;
  const { fnArray: F, argsArray: A } = ops, col = a => typeof a?.[0] === 'string' ? a[0] : JSON.stringify(a).slice(0, 60);
  for (let i = 0; i < F.length && marks.length < 40000; i++) {
    const f = F[i], a = A[i];
    if (f === OPS.save) st.push({ ...g }); else if (f === OPS.restore) g = st.pop() || g;
    else if (f === OPS.transform) g.m = mul(g.m, a);
    else if (f === OPS.paintFormXObjectBegin) { st.push({ ...g }); if (a[0]) g.m = mul(g.m, a[0]); if (a[1]) { const b = a[1]; g.clip = cut(g.clip, box([ap(g.m, b[0], b[1]), ap(g.m, b[2], b[3]), ap(g.m, b[0], b[3]), ap(g.m, b[2], b[1])])); } }
    else if (f === OPS.paintFormXObjectEnd) g = st.pop() || g;
    else if (f === OPS.setFillRGBColor) g.fill = col(a); else if (f === OPS.setStrokeRGBColor) g.stroke = col(a);
    else if (f === OPS.setFillColorN) g.fill = 'pattern' + JSON.stringify([a?.[1], a?.[2]?.fnArray?.length, a?.[2]?.argsArray, a?.[4], a?.[5]], (k, v) => ArrayBuffer.isView(v) ? Array.from(v, x => Math.round(x * 100) / 100) : v)?.slice(0, 400); else if (f === OPS.shadingFill) marks.push({ k: 'shade', b: g.clip.slice(), i });
    else if (f === OPS.setLineWidth) g.lw = a[0]; else if (f === OPS.setDash) g.dash = (a[0] || []).join(' ');
    else if (f === OPS.setGState) { for (const [k, v] of a[0] || []) { if (k === 'ca') g.ca = v; else if (k === 'CA') g.CA = v; else if (k === 'LW') g.lw = v; else if (k === 'D') g.dash = (v?.[0] || []).join(' '); } }
    else if (f === OPS.clip || f === OPS.eoClip) clipNext = true;
    else if (f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject || f === OPS.paintImageXObjectRepeat) { const b = cut(box([ap(g.m, 0, 0), ap(g.m, 1, 0), ap(g.m, 0, 1), ap(g.m, 1, 1)]), g.clip); if (W(b) > 0 && H(b) > 0) marks.push({ k: 'image', b, i, id: typeof a?.[0] === 'string' ? a[0] : null, px: [a?.[1], a?.[2]], flip: g.m[3] < 0 }); }
    else if (f === OPS.constructPath) {
      const op = a[0], d = a[1]?.[0]; if (!d) { clipNext = false; continue; }
      const subs = []; let s = null, curves = 0;
      for (let j = 0; j < d.length;) {
        const o = d[j++];
        if (o === 0) { s = { p: [ap(g.m, d[j], d[j + 1])], c: 0, z: false }; subs.push(s); j += 2; }
        else if (o === 1) { s?.p.push(ap(g.m, d[j], d[j + 1])); j += 2; }
        else if (o === 2) { s?.p.push(ap(g.m, d[j + 4], d[j + 5])); if (s) s.c++; curves++; j += 6; }
        else if (o === 3) { s?.p.push(ap(g.m, d[j + 2], d[j + 3])); if (s) s.c++; curves++; j += 4; }
        else if (o === 4) { if (s) s.z = true; } else break;
      }
      if (clipNext) { const b = box(subs.flatMap(x => x.p)); if (b[0] <= b[2]) g.clip = cut(g.clip, b); clipNext = false; }
      if (op === OPS.endPath) continue;
      const fill = [OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke].includes(op) && g.ca > 0.02, stroke = [OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke].includes(op) && g.CA > 0.02;
      if (!fill && !stroke) continue;
      for (const s of subs) {
        if (s.p.length < 2) continue; const raw = box(s.p), b = cut(raw, g.clip); if (b[2] < b[0] - 0.01 || b[3] < b[1] - 0.01) continue;
        const pts = s.p, xs = new Set(pts.map(p => Math.round(p[0] * 2))), ys = new Set(pts.map(p => Math.round(p[1] * 2)));
        const rect = !s.c && pts.length >= 4 && pts.length <= 6 && xs.size <= 3 && ys.size <= 3 && pts.every(([x, y]) => (Math.abs(x - raw[0]) < 0.6 || Math.abs(x - raw[2]) < 0.6) && (Math.abs(y - raw[1]) < 0.6 || Math.abs(y - raw[3]) < 0.6));
        const rc = Math.min(6, 0.18 * Math.min(W(raw), H(raw))), K4 = [[0, 1], [0, 3], [2, 1], [2, 3]], soft = s.c && pts.length <= 40 && rc > 0.7 && pts.every(([x, y]) => Math.min(Math.abs(x - raw[0]), Math.abs(x - raw[2]), Math.abs(y - raw[1]), Math.abs(y - raw[3])) < 0.6 || K4.some(([p, q]) => Math.hypot(x - raw[p], y - raw[q]) < rc)) && K4.every(([p, q]) => pts.some(([x, y]) => Math.hypot(x - raw[p], y - raw[q]) < rc)); // a bar with rounded corners
        const k = (rect || soft) && W(raw) > 1.2 && H(raw) > 1.2 ? 'rect' : W(raw) < 1.3 && H(raw) > 1 ? 'v' : H(raw) < 1.3 && W(raw) > 1 ? 'h' : s.c ? 'curve' : 'poly';
        marks.push({ k, b, cut: raw[1] < b[1] - 0.5 || raw[0] < b[0] - 0.5, fill: fill ? g.fill : null, stroke: stroke ? g.stroke : null, lw: g.lw, dash: g.dash, n: pts.length, c: s.c, pts: pts.length <= 400 ? pts : null, i });
      }
    }
  }
  return marks;
}

// ---------- words with a place and a direction ----------
export function readWords(items) {
  const w = [];
  for (const it of items) {
    const s = cleanChars(it.str || ''); if (!s.trim()) continue; const [a, b, c, d, x, y] = it.transform, size = Math.hypot(c, d) || it.height || 8, r = Math.abs(a) >= Math.abs(b) * 3 ? 0 : Math.abs(b) >= Math.abs(a) * 3 ? (b > 0 ? 90 : 270) : 45, len = it.width;
    const q = r === 0 ? [x, y - size * 0.2, x + len, y + size * 0.75] : r === 90 ? [x - size * 0.75, y, x + size * 0.2, y + len] : r === 270 ? [x - size * 0.2, y - len, x + size * 0.75, y] : (() => { const k = Math.hypot(a, b) || 1, ex = x + len * a / k, ey = y + len * b / k; return [Math.min(x, ex), Math.min(y, ey), Math.max(x, ex), Math.max(y, ey)]; })();
    w.push({ s, b: q, size, r, f: it.fontName, up: r === 45 && b > 0 });
  }
  const out = [];
  for (const r of [0, 90, 270, 45]) {
    const g = w.filter(x => x.r === r); if (r === 45) { out.push(...g); continue; }
    const base = x => r === 0 ? x.b[1] + x.size * 0.2 : r === 90 ? x.b[2] - x.size * 0.2 : x.b[0] + x.size * 0.2, s0 = x => r === 0 ? x.b[0] : r === 90 ? x.b[1] : -x.b[3], s1 = x => r === 0 ? x.b[2] : r === 90 ? x.b[3] : -x.b[1];
    g.sort((p, q) => base(q) - base(p) || s0(p) - s0(q)); const rows = [];
    for (const x of g) { const R = rows.findLast(R => Math.abs(R.y - base(x)) < 0.25 * x.size && Math.abs(R.size - x.size) < 0.3 * x.size); if (R) R.w.push(x); else rows.push({ y: base(x), size: x.size, w: [x] }); }
    for (const R of rows) { R.w.sort((p, q) => s0(p) - s0(q)); let cur = null; for (const x of R.w) { const gap = cur ? s0(x) - s1(cur) : 0; if (cur && gap < 0.42 * x.size && gap > -0.6 * x.size) { cur.s += (gap > 0.14 * x.size && !/\s$/.test(cur.s) && !/^\s/.test(x.s) ? ' ' : '') + x.s; cur.b = [Math.min(cur.b[0], x.b[0]), Math.min(cur.b[1], x.b[1]), Math.max(cur.b[2], x.b[2]), Math.max(cur.b[3], x.b[3])]; } else { cur = { ...x, b: x.b.slice() }; out.push(cur); } } }
  }
  for (const x of out) { x.s = x.s.replace(/\s+/g, ' ').trim(); x.n = num(x.s); x.cx = (x.b[0] + x.b[2]) / 2; x.cy = (x.b[1] + x.b[3]) / 2; }
  return out.filter(x => x.s);
}

// ---------- captions and the area each figure covers ----------
export function captions(lines) {
  const out = [];
  lines.forEach((l, i) => {
    const t = cleanChars(l.t).replace(/\s+/g, ' ').trim(), m = LABEL.exec(t); if (!m) return; const rest = m[5] || '', sep = m[4];
    if (/\.{4,}|\u2026{2,}/.test(t) || (/\s\d{1,3}$/.test(t) && (lines.filter(x => LABEL.test(x.t) && /\s\d{1,3}$/.test(x.t)).length > 3))) return; // list of figures
    if (VERB.test(rest) || (!sep && rest && !/^["'(\[]?[\p{Lu}\d]/u.test(rest))) return;
    const p = lines[i - 1], same = p && p.col === l.col && Math.abs(p.size - l.size) < 0.4 && Math.abs(p.x - l.x) < 14 && p.y - l.y < l.size * 1.75 && p.y > l.y;
    if (same && !/[.!?:)"\u201d]$/.test(p.t.trim()) && p.t.length > 45 && p.font === l.font) return; // a sentence that happens to break before "Figure 2."
    const cap = { kind: m[2].toLowerCase(), no: m[3], app: !!m[1], label: `${/^fig$/i.test(m[2]) ? 'Figure' : m[2][0].toUpperCase() + m[2].slice(1).toLowerCase()} ${m[3]}`, text: rest, b: [l.x, l.y - l.size * 0.25, l.x2, l.y + l.size * 0.8], lines: [l], size: l.size };
    for (let k = i + 1; k < lines.length && k < i + 9; k++) { const q = lines[k], u = cap.lines[cap.lines.length - 1]; if ((q.col !== l.col && Math.abs(q.x - l.x) > 3) || Math.abs(q.size - l.size) > 0.5 || u.y - q.y > l.size * 1.7 || u.y - q.y <= 0 || LABEL.test(q.t) || (q.font !== u.font && u.font === l.font && /[.?!]$/.test(u.t) && cap.lines.length > 1)) break; if (/[.!?]$/.test(u.t) && u.x2 < q.x2 - 60 && cap.lines.length > 1) break; cap.lines.push(q); cap.text += ' ' + q.t; cap.b = [Math.min(cap.b[0], q.x), q.y - q.size * 0.25, Math.max(cap.b[2], q.x2), cap.b[3]]; }
    cap.text = cap.text.trim(); out.push(cap);
  });
  return out;
}
const PROSE = l => { const w = l.t.split(/\s+/); return w.length >= 8 && l.t.length > 45 && (l.t.match(/\p{Ll}/gu) || []).length > l.t.length * 0.6 && l.cells < 3 && !(l.cells > 1 && (/^\(?[a-d1-4][).]/i.test(l.t) || l.segs.some((s, i) => i && s[0] - l.segs[i - 1][1] > l.size * 1.7))) && !/^(?:sources?|notes?|data|n\s*=)\b/i.test(l.t); };

function regions(page, marks, caps, bodySize) {
  const PW = page.width, PH = page.height, big = b => W(b) > PW * 0.93 && H(b) > PH * 0.9;
  const m = marks.filter(x => !big(x.b) && !(x.k !== 'image' && x.fill && /^#(?:f[c-f]){3}$/i.test(x.fill) && !x.stroke)); // the sheet itself and white patches
  const all = page.lines, capLines = new Set(caps.flatMap(c => c.lines));
  // body text that stands clear of any drawing marks the end of a figure
  const solid = m.filter(x => (x.k === 'image' && W(x.b) > 60 && H(x.b) > 40));
  const edge = (() => { const a = all.filter(l => l.col === 1).map(l => l.x2).sort((p, q) => p - q), b = all.filter(l => l.col === 2).map(l => l.x).sort((p, q) => p - q); return a.length && b.length ? (a[Math.floor(a.length * 0.95)] + b[Math.floor(b.length * 0.05)]) / 2 : PW * 0.53; })();
  const wall = all.filter(l => !capLines.has(l) && PROSE(l) && Math.abs(l.size - bodySize) < 1.3 && !solid.some(x => l.x > x.b[0] - 2 && l.x2 < x.b[2] + 2 && l.y > x.b[1] && l.y < x.b[3]));
  return caps.map(c => {
    let colW = c.lines[0].col, x0 = colW === 1 ? 0 : colW === 2 ? edge : 0, x1 = colW === 1 ? edge : PW;
    const over = b => Math.min(b[2], x1) - Math.max(b[0], x0) > Math.min(W(b), 20) * 0.5, side = caps.filter(o => o !== c && Math.abs(o.b[3] - c.b[3]) < 30 && (o.b[0] > c.b[2] || o.b[2] < c.b[0]));
    let lx = x0, rx = x1; for (const o of side) { if (o.b[0] > c.b[2]) rx = Math.min(rx, (o.b[0] + c.b[2]) / 2 + 2); else lx = Math.max(lx, (o.b[2] + c.b[0]) / 2 - 2); }
    const stops = wall.filter(l => l.x2 > lx + 20 && l.x < rx - 20).map(l => [l.y - l.size * 0.3, l.y + l.size * 0.8]).concat(caps.filter(o => o !== c && !side.includes(o) && o.b[2] > lx + 10 && o.b[0] < rx - 10).map(o => [o.b[1], o.b[3]]));
    const top = Math.min(PH, ...stops.filter(s => s[0] >= c.b[3] - 2).map(s => s[0])), low = Math.max(0, ...stops.filter(s => s[1] <= c.b[1] + 2).map(s => s[1]));
    const take = (y0, y1) => { const inn = m.filter(x => over(x.b) && (x.b[0] + x.b[2]) / 2 > lx && (x.b[0] + x.b[2]) / 2 < rx && x.b[1] > y0 - 3 && x.b[3] < y1 + 3 && !(x.k === 'h' && W(x.b) > PW * 0.55 && (x.b[1] > PH - 75 || x.b[1] < 60))); if (!inn.length) return null; const b = box(inn.flatMap(x => [[x.b[0], x.b[1]], [x.b[2], x.b[3]]])); return W(b) > 50 && H(b) > 35 ? { b, marks: inn, y0, y1, lx, rx } : null; };
    // a figure may run across both columns when the other column is empty beside it
    const go = (y0, y1) => { const a = take(y0, y1); if (!colW || colW > 2 || !a || side.length) return a; const beside = all.some(l => l.col === 3 - colW && PROSE(l) && l.y > a.b[1] && l.y < a.b[3]); if (beside || !m.some(x => x.b[0] < edge - 15 && x.b[2] > edge + 15 && x.b[1] > y0 - 3 && x.b[3] < y1 + 3 && x.k !== 'h')) return a; const k = [x0, x1, lx, rx]; x0 = lx = 0; x1 = rx = PW; const b = take(y0, y1); [x0, x1, lx, rx] = k; return b || a; };
    return { cap: c, up: go(c.b[3], top), down: go(low, c.b[1]) };
  });
}

// ---------- axes ----------
function fit(t) { // value against place, straight or on a log scale
  const go = f => { const n = t.length, X = t.map(p => p.p), Y = t.map(p => f(p.v)), mx = X.reduce((a, b) => a + b) / n, my = Y.reduce((a, b) => a + b) / n; let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (X[i] - mx) * (Y[i] - my); sxx += (X[i] - mx) ** 2; } const k = sxy / sxx, c = my - k * mx, range = Math.max(...Y) - Math.min(...Y) || 1; return { k, c, err: Math.max(...t.map((p, i) => Math.abs(Y[i] - (k * X[i] + c)))) / range }; };
  const lin = go(v => v); if (lin.err < 0.035) return { type: 'linear', ...lin }; if (t.every(p => p.v > 0)) { const lg = go(Math.log); if (lg.err < 0.05) return { type: 'log', ...lg }; } return null;
}
const mono = a => a.every((v, i) => !i || v > a[i - 1]) || a.every((v, i) => !i || v < a[i - 1]);
function axes(words, fb) {
  const N = words.filter(w => w.n && (w.r === 0 || w.r === 45 || w.r === 90)), out = [];
  const even = p => { const d = p.slice(1).map((v, i) => Math.abs(v - p[i])), m = med(d); return d.every(x => Math.abs(x - m) < Math.max(1.6, m * 0.07)); };
  const scan = (dir) => {
    const al = dir === 'y' ? [w => w.b[2], w => w.b[0], w => w.cx] : [w => w.cy, w => w.b[3], w => w.b[1]], pos = dir === 'y' ? w => w.cy : w => w.r === 45 ? (w.up ? w.b[2] : w.b[0]) : w.cx, seen = new Set(), got = [];
    for (const f of al) for (const w of N) { if (w.r === 90 && dir === 'y') continue;
      const g = N.filter(u => u.r === w.r && Math.abs(f(u) - f(w)) < 2.2 && Math.abs(u.size - w.size) < 0.8).sort((p, q) => pos(p) - pos(q)); if (g.length < 3) continue; const key = g.map(u => pos(u).toFixed(0)).join(); if (seen.has(key)) continue; seen.add(key);
      // a scale that counts outwards from zero on both sides
      const z = g.findIndex(u => u.n.v === 0); if (z > 0 && z < g.length - 1 && g.slice(0, z).every((u, i) => u.n.v > g[i + 1].n.v) && g.slice(z + 1).every((u, i) => u.n.v > g[z + i].n.v) && even(g.map(pos))) { const t = g.map((u, i) => ({ p: pos(u), v: i < z ? -u.n.v : u.n.v })), ft = fit(t); if (ft) { got.push({ dir, words: g, fit: ft, even: true, years: false, both: true, at: med(g.map(f)), lo: t[0].p, hi: t[t.length - 1].p, size: w.size }); continue; } }
      // one row can serve several panels: cut where the numbers start again
      const parts = []; let cur = []; for (const u of g) { const a = cur[cur.length - 1], b = cur[cur.length - 2]; if (a && ((b && Math.sign(u.n.v - a.n.v) !== Math.sign(a.n.v - b.n.v)) || (pos(u) - pos(a)) > 2.6 * (b ? pos(a) - pos(b) : 1e9))) { parts.push(cur); cur = []; } cur.push(u); } parts.push(cur);
      for (const p of parts) { if (p.length < 3) continue; const v = p.map(u => u.n.v); if (!mono(v)) continue; const t = p.map(u => ({ p: pos(u), v: u.n.v })), ft = fit(t), ev = even(t.map(q => q.p));
        const years = p.every(u => Number.isInteger(u.n.v) && u.n.v >= 1700 && u.n.v <= 2100 && /^\d{4}$/.test(u.s)); got.push({ dir, words: p, fit: ft, even: ev, years, at: med(p.map(f)), lo: t[0].p, hi: t[t.length - 1].p, size: w.size }); } }
    got.sort((a, b) => b.words.length - a.words.length); const used = new Set(); for (const g of got) { if (g.words.filter(w => used.has(w)).length > 0) continue; if (!g.fit && !g.even) continue; g.words.forEach(w => used.add(w)); out.push(g); }
  };
  scan('y'); scan('x'); return out;
}

const pale = c => /^#[0-9a-f]{6}$/i.test(c || '') && [1, 3, 5].every(i => parseInt(c.slice(i, i + 2), 16) > 200);
// ---------- bars and slices ----------
const gap = (a, b) => Math.max(0, a - b);
function bars(marks, words) {
  const R = marks.filter(m => m.fill && m.k === 'rect' && !/^#(?:f[a-f]){3}$/i.test(m.fill)).map(m => ({ ...m, w: W(m.b), h: H(m.b) })), sets = [];
  const uniq = []; for (const r of R) if (!uniq.some(u => Math.abs(u.b[0] - r.b[0]) < 0.3 && Math.abs(u.b[1] - r.b[1]) < 0.3 && Math.abs(u.b[2] - r.b[2]) < 0.3 && Math.abs(u.b[3] - r.b[3]) < 0.3)) uniq.push(r);
  for (const dir of ['y', 'x']) {
    const th = r => dir === 'y' ? r.w : r.h, len = r => dir === 'y' ? r.h : r.w, a0 = r => dir === 'y' ? r.b[1] : r.b[0], a1 = r => dir === 'y' ? r.b[3] : r.b[2], c = r => dir === 'y' ? (r.b[0] + r.b[2]) / 2 : (r.b[1] + r.b[3]) / 2, done = new Set();
    for (const s of uniq) { if (done.has(s)) continue; const near = uniq.filter(r => !done.has(r) && Math.abs(th(r) - th(s)) < Math.max(0.8, th(s) * 0.06)); if (near.length < 3) continue;
      const cand = [...new Set(near.flatMap(r => [a0(r), a1(r)]).map(v => Math.round(v)))].map(v => [v, near.filter(r => Math.abs(a0(r) - v) < 1.1 || Math.abs(a1(r) - v) < 1.1)]).sort((p, q) => q[1].length - p[1].length);
      const [base, on] = cand[0]; const places = new Set(on.map(r => Math.round(c(r)))); if (on.length < 3 || places.size < 3) continue; const L = on.map(len); if (Math.max(...L) < 14 || (Math.max(...L) - Math.min(...L) < 1.5 && Math.max(...L) < 40)) continue; if (Math.max(...L) < med(on.map(th)) * 0.5) continue;
      const exact = med(on.map(r => Math.abs(a0(r) - base) < 1.1 ? a0(r) : a1(r)));
      const stack = near.filter(r => !on.includes(r) && on.some(o => Math.abs(c(o) - c(r)) < 1)), members = [...on, ...stack]; members.forEach(r => done.add(r));
      sets.push({ dir, base: exact, on: on.map(r => ({ r, c: c(r), th: th(r), len: len(r), sign: Math.abs(a0(r) - exact) < 1.2 ? 1 : -1, end: Math.abs(a0(r) - exact) < 1.2 ? a1(r) : a0(r), fill: r.fill, cut: r.cut })), stack: stack.map(r => ({ r, c: c(r), th: th(r), len: len(r), a0: a0(r), a1: a1(r), fill: r.fill })) });
    }
  }
  // the reading that explains more bars wins when the same bars were read both ways
  sets.sort((a, b) => b.on.length + b.stack.length - a.on.length - a.stack.length); const keep = []; for (const s of sets) if (!keep.some(k => k.on.some(o => s.on.some(q => q.r === o.r)))) keep.push(s); return keep;
}
function pies(marks) {
  const C = marks.filter(m => m.k === 'curve' && m.fill && m.pts && m.pts.length >= 3 && W(m.b) > 6 && H(m.b) > 6), out = [];
  const seen = new Set(); for (const m of C) for (const p of m.pts) { const k = `${Math.round(p[0])},${Math.round(p[1])}`; if (seen.has(k)) continue; seen.add(k); const s = C.filter(q => q.pts.some(u => Math.abs(u[0] - p[0]) < 1.3 && Math.abs(u[1] - p[1]) < 1.3)); const arc = s.filter(q => { const d = q.pts.map(u => Math.hypot(u[0] - p[0], u[1] - p[1])), R = Math.max(...d); return R > 18 && d.filter(x => x > R * 0.97).length >= 2 && d.every(x => x < 2 || x > R * 0.97); }); if (new Set(arc.map(q => q.fill + q.b.map(v => v.toFixed(0)))).size >= 2) out.push({ c: p, r: Math.max(...arc[0].pts.map(u => Math.hypot(u[0] - p[0], u[1] - p[1]))), slices: arc }); }
  // rings: slices whose outer and inner corners lie on two circles round one centre
  if (!out.length && C.length >= 2) { const fitc = q => { const P = q.pts; for (let i = 0; i < 1; i++) { let [a, b, c] = [P[0], P[Math.floor((P.length) / 4)], P[Math.max(2, Math.floor(P.length / 2) - 1)]]; const D = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); if (Math.abs(D) < 1) return null; const s = v => v[0] ** 2 + v[1] ** 2; return [(s(a) * (b[1] - c[1]) + s(b) * (c[1] - a[1]) + s(c) * (a[1] - b[1])) / D, (s(a) * (c[0] - b[0]) + s(b) * (a[0] - c[0]) + s(c) * (b[0] - a[0])) / D]; } };
    for (const p of C.filter(q => q.pts.length >= 6).map(fitc).filter(Boolean)) { const s = C.filter(q => { const d = q.pts.map(u => Math.hypot(u[0] - p[0], u[1] - p[1])), R = Math.max(...d), r = Math.min(...d); return R > 18 && r > R * 0.2 && r < R * 0.9 && d.every(x => x > R * 0.96 || x < r * 1.05); }); if (s.length >= 2) { out.push({ c: p, r: Math.max(...s[0].pts.map(u => Math.hypot(u[0] - p[0], u[1] - p[1]))), slices: s, ring: true }); break; } } }
  const keep = []; for (const o of out.sort((a, b) => b.slices.length - a.slices.length)) if (!keep.some(k => Math.hypot(k.c[0] - o.c[0], k.c[1] - o.c[1]) < k.r)) keep.push(o); return keep;
}

// Everything that can be measured in one figure. area: { b, marks, words }.
export function readFigure(area) {
  const ws = area.words, ax = axes(ws), bs = bars(area.marks, ws), ps = pies(area.marks);
  const line = area.marks.filter(m => m.stroke && !m.fill && m.pts && m.n >= 3 && m.k === 'poly' && !m.c && W(m.b) > 40 && !pale(m.stroke) && !(m.n <= 6 && m.pts.every((p, i) => !i || Math.abs(p[0] - m.pts[i - 1][0]) < 0.5 || Math.abs(p[1] - m.pts[i - 1][1]) < 0.5))), fb = area.b;
  // a figure counts as a chart only if it has a scale or slices; boxes and arrows with a few numbers do not
  const scale = ax.filter(a => a.fit && (a.words.length >= 4 || a.hi - a.lo > 40));
  // a scale has to run along most of the picture, and something has to be drawn beside it
  const real = scale.filter(a => (a.dir === 'y' ? (a.hi - a.lo) / H(fb) : (a.hi - a.lo) / W(fb)) > 0.14);
  const nums = ws.filter(w => w.n).length, grid = tableLike(ws, area);
  const kind = grid ? 'table' : ps.length ? 'pie' : real.length || ax.some(a => a.even && !a.fit && a.words.length >= 4 && (bs.length || line.length)) || (bs.length && bs.some(b => b.on.length >= 3)) ? 'chart' : 'other';
  return { kind, axes: ax, bars: bs, pies: ps, lines: line, nums };
}
// rows and columns of numbers with no scale: a table kept as a drawing
function tableLike(ws, area) { const n = ws.filter(w => w.n && w.r === 0); if (n.length < 9) return false; const rows = new Map(), cols = new Map(); for (const w of n) { const y = Math.round(w.cy / 3), x = Math.round(w.cx / 6); rows.set(y, (rows.get(y) || 0) + 1); cols.set(x, (cols.get(x) || 0) + 1); } const r = [...rows.values()].filter(v => v >= 3).length, c = [...cols.values()].filter(v => v >= 3).length; return r >= 3 && c >= 3 && r * 3 > n.length * 0.45 && !area.marks.some(m => m.k === 'rect' && m.fill && !/^#(?:[ef][0-9a-f]){3}$/i.test(m.fill) && (W(m.b) < 60) && H(m.b) > 20) && !area.marks.some(m => m.k === 'poly' && m.stroke && m.n > 4); }

// pages: the pages made by the PDF reader. lib: pdf.js. Returns one entry per captioned figure.
export async function readCharts(lib, pdf, pages, opts = {}) {
  const sizes = new Map(); for (const p of pages) for (const l of p.lines) { const k = l.size.toFixed(1); sizes.set(k, (sizes.get(k) || 0) + l.t.length); } const body = Number([...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] || 10), got = [];
  for (const p of pages) {
    if (p.ocr) continue; const caps = captions(p.lines); if (!caps.length) continue;
    const page = await pdf.getPage(p.n), [ops, tc] = await Promise.all([page.getOperatorList(), page.getTextContent({ includeMarkedContent: false })]);
    const marks = readMarks(lib.OPS, ops), words = readWords(tc.items); got.push({ p, caps, words, marks, regs: regions(p, marks, caps, body) }); opts.onPage?.(p.n); page.cleanup?.();
  }
  // captions sit on the same side of their figures all through a paper
  const textFonts = new Set(pages.flatMap(p => p.lines.filter(PROSE).map(l => l.font))); { const fp = new Map(); for (const p of pages) for (const l of p.lines) { if (!fp.has(l.font)) fp.set(l.font, new Set()); if (l.size >= body) fp.get(l.font).add(p.n); } for (const [f, s] of fp) if (s.size >= 3) textFonts.add(f); }
  let above = 0, below = 0; for (const g of got) for (const r of g.regs) { if (r.up && !r.down) below++; else if (r.down && !r.up) above++; else if (r.up && r.down) { const u = r.up.b[1] - r.cap.b[3], d = r.cap.b[1] - r.down.b[3]; if (u < d - 6) below += 0.5; else if (d < u - 6) above += 0.5; } } const capBelow = below >= above, out = [];
  for (const g of got) { const used = new Set(); for (const r of g.regs) {
    const a = capBelow ? r.up || r.down : r.down || r.up, c = r.cap, f = { page: g.p.n, label: c.label, no: c.no, appendix: c.app, caption: c.text, cap: c, pw: g.p.width };
    if (!a || used.has(a.marks[0])) { out.push({ ...f, kind: 'none' }); continue; } a.marks.forEach(m => used.add(m));
    const inCap = w => w.b[0] >= c.b[0] - 4 && w.b[2] <= c.b[2] + 4 && w.cy > c.b[1] - 1 && w.cy < c.b[3] + 1;
    const P = g.p.lines.filter((l, i) => (PROSE(l) && Math.abs(l.size - body) < 1.3) || (g.p.lines[i - 1] && PROSE(g.p.lines[i - 1]) && l.font === g.p.lines[i - 1].font && g.p.lines[i - 1].y - l.y < l.size * 1.7 && g.p.lines[i - 1].y > l.y)), out2 = y => Math.max(a.b[1] - y, y - a.b[3], 0);
    // words of the running text, headings and page heads beside the figure are not part of it
    const words = g.words.filter(w => !inCap(w) && w.cx > Math.max(a.lx, a.b[0] - 90) - 5 && w.cx < Math.min(a.rx, a.b[2] + 90) + 5 && w.cy > Math.max(a.y0 - 1, a.b[1] - 48) && w.cy < Math.min(a.y1 + 1, a.b[3] + 46) && !(out2(w.cy) > 0 && (w.cy > g.p.height - 62 || w.cy < 46 || P.some(l => Math.abs(l.y + l.size * 0.28 - w.cy) < l.size * 0.45 && w.b[0] > l.x - 2 && w.b[2] < l.x2 + 2))) ); // type of the running text below or above the drawing belongs to it only when it follows on closely
    { const doubt = w => out2(w.cy) > 16 && w.r === 0 && !w.n && textFonts.has(w.f) && w.size >= body * 0.93, kept = words.filter(w => !doubt(w)); let y0 = Math.min(a.b[1], ...kept.map(w => w.b[1])), y1 = Math.max(a.b[3], ...kept.map(w => w.b[3])); for (const w of words.filter(doubt).sort((p, q) => out2(p.cy) - out2(q.cy))) { if (w.cy < y0 && y0 - w.b[3] < w.size * 1.35) { kept.push(w); y0 = w.b[1]; } else if (w.cy > y1 && w.b[1] - y1 < w.size * 1.35) { kept.push(w); y1 = w.b[3]; } } words.length = 0; words.push(...kept); }
    const notes = g.p.lines.filter(l => !c.lines.includes(l) && !P.includes(l) && !(l.head || (l.size > body * 1.05 && l.y < a.b[1]) || (l.y > g.p.height - 62 && l.y > a.b[3]) || (l.y < 46 && l.y < a.b[1])) && l.x2 > a.lx && l.x < a.rx && ((l.y < Math.min(a.b[1], c.b[1]) + 2 && l.y > Math.min(a.b[1], c.b[1]) - 62) || (l.y > a.b[1] - 50 && l.y < a.b[3] + 46))).map(l => l.t);
    const imgs = a.marks.filter(m => m.k === 'image' && W(m.b) > 60 && H(m.b) > 40), area = { b: a.b, marks: a.marks, words };
    const pic = imgs.length && imgs.reduce((s, m) => s + W(m.b) * H(m.b), 0) > 0.45 * W(a.b) * H(a.b) && words.filter(w => w.cx > a.b[0] && w.cx < a.b[2] && w.cy > a.b[1] && w.cy < a.b[3]).length < 6;
    out.push({ ...f, notes, area, form: pic ? 'picture' : 'vector', images: pic ? imgs : [], ...(pic ? { kind: 'picture' } : readFigure(area)) });
  } }
  return out;
}

// ---------- charts kept as pictures ----------
// Finds blocks of one colour in a picture: bars and slices. px: RGBA values, k: page points for each dot. Places count up from the bottom, as on a PDF page.
export function pixelMarks(px, w, h, k) {
  const q = new Int32Array(w * h), seen = new Uint8Array(w * h), out = [], stack = new Int32Array(w * h); for (let i = 0, j = 0; i < q.length; i++, j += 4) q[i] = px[j] << 16 | px[j + 1] << 8 | px[j + 2];
  const far = (a, b) => Math.abs((a >> 16) - (b >> 16)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255)), least = Math.max(40, w * h * 0.0003);
  for (let s = 0; s < q.length; s += 3) {
    if (seen[s]) continue; const c = q[s], lo = Math.min(c >> 16, c >> 8 & 255, c & 255); if (lo > 236) { seen[s] = 1; continue; }
    let n = 0, top = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; stack[top++] = s; seen[s] = 1; const pts = [];
    while (top) { const i = stack[--top], x = i % w, y = (i - x) / w; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (n % 7 === 0) pts.push(i);
      if (x > 0 && !seen[i - 1] && far(q[i - 1], c) < 40) { seen[i - 1] = 1; stack[top++] = i - 1; } if (x < w - 1 && !seen[i + 1] && far(q[i + 1], c) < 40) { seen[i + 1] = 1; stack[top++] = i + 1; } if (y > 0 && !seen[i - w] && far(q[i - w], c) < 40) { seen[i - w] = 1; stack[top++] = i - w; } if (y < h - 1 && !seen[i + w] && far(q[i + w], c) < 40) { seen[i + w] = 1; stack[top++] = i + w; } }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1; if (n < least || bw < 4 || bh < 2) continue; const b = [x0 * k, (h - y1 - 1) * k, (x1 + 1) * k, (h - y0) * k], share = n / (bw * bh);
    if (bw > w * 0.6 && bh > h * 0.5) continue; // the plate the chart is drawn on
    const hex = '#' + [c >> 16, c >> 8 & 255, c & 255].map(v => Math.round(v / 24) * 24).map(v => Math.min(255, v).toString(16).padStart(2, '0')).join('');
    out.push({ k: share > 0.8 ? 'rect' : 'blob', b, fill: hex, stroke: null, n: 4, c: 0, pts: null, share, size: n });
  }
  return out;
}
const discOf = marks => { const S = marks.filter(m => m.k === 'blob' || m.share < 0.97).filter(m => W(m.b) > 14 && H(m.b) > 14); if (S.length < 2) return []; const b = box(S.flatMap(m => [[m.b[0], m.b[1]], [m.b[2], m.b[3]]])), r = (W(b) + H(b)) / 4, all = marks.filter(m => m.b[0] > b[0] - 3 && m.b[2] < b[2] + 3 && m.b[1] > b[1] - 3 && m.b[3] < b[3] + 3 && W(m.b) > 5 && H(m.b) > 5), cover = all.reduce((t, m) => t + m.share * W(m.b) * H(m.b), 0) / (W(b) * H(b)); return Math.abs(W(b) - H(b)) < 0.06 * W(b) && r > 25 && cover > 0.3 && cover < 0.82 && new Set(all.map(m => m.fill)).size >= 2 ? [{ c: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], r, slices: all }] : []; };
// pic: { items: words as pdf.js gives them, already in page points, marks, width, height, ink(x0, y0, x1, y1): share of dots that are not paper }
export function readPicture(f, pic) {
  const words = readWords(pic.items).filter(w => !/^[^\p{L}\d]+$/u.test(w.s)), b = [0, 0, pic.width, pic.height], area = { b, marks: pic.marks, words, ink: pic.ink };
  const fig = readFigure(area); fig.pies = fig.axes.some(a => a.fit && a.words.length > 3) ? [] : discOf(pic.marks); if (fig.pies.length) { fig.kind = 'pie'; fig.bars = []; } return { ...f, place: f.at || f.area.b, area, ...fig, form: 'picture', read: true, sure: pic.sure ?? null };
}
