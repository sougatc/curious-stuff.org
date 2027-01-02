// Reads one page picture into words with places and confidence. Pure functions on plain arrays: the same code runs in the browser's worker and in tests.
// Models: PP-OCRv6 small (PaddleOCR, Apache 2.0), last layer cut to Latin and Greek letters, digits and signs, weights stored as 8-bit numbers.
export const OCR_VERSION = '1.0.0';
const DET_SIDE = 1536, LINE_H = 48;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- image clean-up ----------
export function shrink(g, w, h, W, H) { // area average, so fine print keeps its strokes
  const out = new Float32Array(W * H), tmp = new Float32Array(W * h), fx = w / W, fy = h / H;
  const pass = (n, f, max, get, put) => { for (let i = 0; i < n; i++) { const a = i * f, b = Math.min(max, a + Math.max(1, f)), s = []; for (let k = Math.floor(a); k < Math.ceil(b) && k < max; k++) s.push([k, Math.min(k + 1, b) - Math.max(k, a)]); const t = s.reduce((p, q) => p + q[1], 0); put(i, s.map(([k, c]) => [k, c / t])); } };
  pass(W, fx, w, 0, (i, s) => { for (let y = 0; y < h; y++) { let v = 0; for (const [k, c] of s) v += g[y * w + k] * c; tmp[y * W + i] = v; } });
  pass(H, fy, h, 0, (j, s) => { for (const [k, c] of s) for (let x = 0; x < W; x++) out[j * W + x] += tmp[k * W + x] * c; });
  return out;
}
function bilinear(g, w, h, x, y) { x = clamp(x, 0, w - 1.001); y = clamp(y, 0, h - 1.001); const i = x | 0, j = y | 0, a = x - i, b = y - j, p = j * w + i, q = p + (w > 1 ? 1 : 0), r = h > 1 ? w : 0; return (g[p] * (1 - a) + g[q] * a) * (1 - b) + (g[p + r] * (1 - a) + g[q + r] * a) * b; }
function blur(t, W, H, n) { for (let k = 0; k < n; k++) { const o = t.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, c = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H) { s += o[Y * W + X]; c++; } } t[y * W + x] = s / c; } } return t; }
// Evens out shadows and stains, then brings faded ink back to black. Returns the new picture and what was measured on the old one.
export function clean(g, w, h, on = true) {
  const c = Math.max(8, Math.round(Math.max(w, h) / 64)), W = Math.ceil(w / c), H = Math.ceil(h / c), bg = new Float32Array(W * H), ink = new Float32Array(W * H), noise = [];
  const hist = new Uint32Array(256);
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    hist.fill(0); let n = 0; for (let y = Y * c; y < Math.min(h, Y * c + c); y += 1) for (let x = X * c; x < Math.min(w, X * c + c); x += 1) { hist[g[y * w + x] | 0]++; n++; }
    const at = q => { let s = 0; for (let v = 0; v < 256; v++) { s += hist[v]; if (s >= q * n) return v; } return 255; };
    const hi = at(.8), lo = at(.03); bg[Y * W + X] = Math.max(hi, 1); ink[Y * W + X] = hi - lo; noise.push(at(.9) - at(.7));
  }
  const med = a => { const s = Float32Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };
  const paper = med(bg), t = [...ink].filter(v => v > 12).sort((a, b) => a - b), contrast = t.length ? t[Math.floor(t.length * .8)] / Math.max(1, paper) : 0;
  const stat = { paper, contrast: Math.min(1, contrast), noise: med(noise) / Math.max(1, paper), shade: (() => { const s = [...bg].sort((a, b) => a - b); return (s[Math.floor(s.length * .9)] - s[Math.floor(s.length * .1)]) / Math.max(1, paper); })() };
  if (!on) return { img: g, stat };
  blur(bg, W, H, 2); const rel = new Float32Array(W * H), cap = Math.max(.12, stat.contrast * .7); for (let i = 0; i < rel.length; i++) rel[i] = Math.max(cap, ink[i] / bg[i]); blur(rel, W, H, 3);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = (x + .5) / c - .5, Y = (y + .5) / c - .5, b = bilinear(bg, W, H, X, Y), r = bilinear(rel, W, H, X, Y); out[y * w + x] = clamp(255 * (1 - (1 - g[y * w + x] / b) / r * .92), 0, 255); }
  return { img: out, stat };
}
export function turn(g, w, h, q) { // quarter turns clockwise
  if (!q) return { g, w, h }; const W = q % 2 ? h : w, H = q % 2 ? w : h, o = new g.constructor(g.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [X, Y] = q === 1 ? [h - 1 - y, x] : q === 2 ? [w - 1 - x, h - 1 - y] : [y, w - 1 - x]; o[Y * W + X] = g[y * w + x]; }
  return { g: o, w: W, h: H };
}

// ---------- finding lines ----------
async function detect(s, g, w, h) {
  const k = Math.min(DET_SIDE / Math.max(w, h), 2.5), W = Math.max(32, Math.round(w * k / 32) * 32), H = Math.max(32, Math.round(h * k / 32) * 32);
  const small = W < w ? shrink(g, w, h, W, H) : Float32Array.from({ length: W * H }, (_, i) => bilinear(g, w, h, ((i % W) + .5) * w / W - .5, (((i / W) | 0) + .5) * h / H - .5));
  const inp = new Float32Array(3 * W * H); for (let i = 0; i < W * H; i++) { const v = small[i] / 127.5 - 1; inp[i] = inp[i + W * H] = inp[i + 2 * W * H] = v; }
  const r = await s.det.run({ [s.det.inputNames[0]]: new s.ort.Tensor('float32', inp, [1, 3, H, W]) }), p = r[s.det.outputNames[0]].data;
  // joined patches of "this is text" become lines; each keeps its own gentle curve, so bent pages need no flattening
  const lab = new Int32Array(W * H), st = [], out = [];
  for (let i0 = 0; i0 < W * H; i0++) {
    if (lab[i0] || p[i0] < .25) continue; lab[i0] = 1; st.push(i0); const px = []; let sum = 0;
    while (st.length) { const i = st.pop(), x = i % W; px.push(i); sum += p[i]; for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < W - 1], [i - W, i >= W], [i + W, i < W * H - W]]) if (ok && !lab[j] && p[j] >= .25) { lab[j] = 1; st.push(j); } }
    if (px.length < 12 || sum / px.length < .5) continue;
    let x0 = W, x1 = 0, y0 = H, y1 = 0; for (const i of px) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const n = x1 - x0 + 1, cy = new Float64Array(n), cn = new Float64Array(n); for (const i of px) { cy[i % W - x0] += (i / W) | 0; cn[i % W - x0]++; }
    const th = Float64Array.from(cn).sort()[n >> 1]; out.push({ x0, x1: x1 + 1, y0, y1: y1 + 1, n, cy, cn, th, score: sum / px.length });
  }
  return { lines: out, W, H, kx: w / W, ky: h / H };
}
function fit(l, slope) { // centre line y = a + b u + c u^2, u from -1 to 1 across the line
  const pts = []; for (let i = 0; i < l.n; i++) if (l.cn[i] >= l.th * .5) pts.push([l.n > 1 ? 2 * i / (l.n - 1) - 1 : 0, l.cy[i] / l.cn[i] + .5]);
  const long = l.n > l.th * 9, half = l.n / 2; if (!long) { const m = pts.reduce((a, p) => a + p[1] - slope * half * p[0], 0) / Math.max(1, pts.length); return [m, slope * half, 0]; }
  let A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [0, 0, 0]; for (const [u, y] of pts) { const v = [1, u, u * u]; for (let i = 0; i < 3; i++) { B[i] += v[i] * y; for (let j = 0; j < 3; j++) A[i][j] += v[i] * v[j]; } }
  for (let i = 0; i < 3; i++) { const d = A[i][i] || 1e-9; for (let j = i + 1; j < 3; j++) { const f = A[j][i] / d; for (let k = i; k < 3; k++) A[j][k] -= f * A[i][k]; B[j] -= f * B[i]; } }
  const c = B[2] / (A[2][2] || 1e-9), b = (B[1] - A[1][2] * c) / (A[1][1] || 1e-9), a = (B[0] - A[0][1] * b - A[0][2] * c) / (A[0][0] || 1e-9); return [a, b, c];
}
const median = a => { const s = [...a].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : 0; };

// ---------- reading one line ----------
async function recognise(s, g, w, h, b, o = {}) {
  s.weight ||= Float32Array.from(s.chars, c => c > '\u00ff' && c < '\u0180' ? .4 : 1); // a rare accented letter must be clearly better than the plain one (specks of dirt look like accents)
  const hh = b.h * (o.tall || 1), len = b.x1 - b.x0, W = clamp(Math.ceil(len / hh * LINE_H / 8) * 8, 16, 3200), n = W * LINE_H, inp = new Float32Array(3 * n), ss = Math.max(1, Math.min(4, Math.round(hh / LINE_H)));
  for (let x = 0; x < W; x++) for (let y = 0; y < LINE_H; y++) { let v = 0; for (let i = 0; i < ss; i++) for (let j = 0; j < ss; j++) { const t = (x + (i + .5) / ss) / W, u = 2 * t - 1, X = b.x0 + t * len, Y = b.c[0] + b.c[1] * u + b.c[2] * u * u + ((y + (j + .5) / ss) / LINE_H - .5) * hh; v += bilinear(g, w, h, X - .5, Y - .5); } const p = y * W + x; inp[p] = v / (ss * ss); }
  if (o.level) { const t = inp.slice(0, n).sort(), lo = t[Math.floor(n * .02)], hi = t[Math.floor(n * .7)], k = 255 / Math.max(20, hi - lo); for (let p = 0; p < n; p++) inp[p] = clamp((inp[p] - lo) * k, 0, 255); }
  const blank = new Uint8Array(W); for (let x = 0; x < W; x++) { let a = 255, b2 = 255; for (let y = 5; y < LINE_H - 4; y++) { const v = inp[y * W + x]; if (v < a) { b2 = a; a = v; } else if (v < b2) b2 = v; } blank[x] = b2 > 165 ? 1 : 0; }
  for (let p = 0; p < n; p++) inp[p] = inp[p + n] = inp[p + 2 * n] = inp[p] / 127.5 - 1;
  const r = (await s.rec.run({ [s.rec.inputNames[0]]: new s.ort.Tensor('float32', inp, [1, 3, LINE_H, W]) }))[s.rec.outputNames[0]], [, T, C] = r.dims, d = r.data, chars = [];
  let last = 0; for (let t = 0; t < T; t++) { let m = 0, v = -1; for (let c = 0, o = t * C; c < C; c++) { const q = d[o + c] * s.weight[c]; if (q > v) { v = q; m = c; } } if (m) v /= s.weight[m]; if (m && m !== last) chars.push({ c: s.chars[m], t, e: t, p: v }); else if (m && m === last) { const k = chars[chars.length - 1]; k.e = t; if (v > k.p) k.p = v; } last = m; }
  // the reader sometimes runs two words together, so the white space in the picture itself has the last word
  const px = W / T, white = (p, q) => { let m = 0, r = 0; for (let x = Math.max(0, Math.round((p.t + .2) * px)), e = Math.min(W, Math.round((q.t + .9) * px)); x < e; x++) { r = blank[x] ? r + 1 : 0; if (r > m) m = r; } return m; };
  const real = chars.filter(k => k.c !== ' '), run = real.map((k, i) => i ? white(real[i - 1], k) : 0), sp = new Set(); for (let i = 1, j = 0; i < chars.length; i++) if (chars[i].c !== ' ') { j++; if (chars[i - 1].c === ' ') sp.add(j); } if (chars[0]?.c === ' ') { const t = [...sp]; sp.clear(); t.forEach(v => sp.add(v - 1)); }
  const wide = median([...sp].map(i => run[i])), tight = run.filter((_, i) => i && !sp.has(i)).sort((p, q) => p - q), usual = tight.length ? tight[Math.floor(tight.length * .9)] : 0;
  for (let i = 1; i < real.length; i++) {
    const p = real[i - 1].c, q = real[i].c, r = run[i], sure = (/[,;]/.test(p) && /\p{L}/u.test(q)) || (/[)\]%?!]/.test(p) && /\p{L}/u.test(q) && i > 3 && !/[(\[]/.test(real[i - 2].c)) || (p === ';' && /\d/.test(q));
    if (sp.has(i)) { if (wide > 5 && r < wide * .4 && /\d/.test(p) && /\d/.test(q)) sp.delete(i); } else if (sure || (!(/[\d.,(\-–]/.test(p) && /\d/.test(q)) && !/[.,;:)\]%]/.test(q)) && (sp.size > 1 ? r > wide * .62 && r > usual * 1.25 && r > 4 : r > 14)) sp.add(i);
  }
  // a double quotation mark with letters on both sides has lost its space: put it back on the wider side
  for (let i = 1; i < real.length - 1; i++) if (real[i].c === '"' && !sp.has(i) && !sp.has(i + 1) && /[\p{L}.,;:!?)']/u.test(real[i - 1].c) && /\p{L}/u.test(real[i + 1].c)) sp.add(run[i] > run[i + 1] ? i : i + 1);
  // the same for a closing single mark (human'is), but never inside don't, author's, O'Brien or l'homme
  const str = real.map(k => k.c).join(''); for (const m of str.matchAll(/(?<=\p{L}{2}|[.,?!)])'(?=\p{Ll}{2})/gu)) { const i = m.index, rest = str.slice(i + 1).split(/[^\p{L}]/u)[0]; if (sp.has(i) || sp.has(i + 1) || /^(?:ll|re|ve|en|er)$/.test(rest.slice(0, [...sp].filter(k => k > i).sort((p, q) => p - q)[0] - i - 1 || 99))) continue; if (run[i + 1] > usual * 1.1 && run[i + 1] > 3) sp.add(i + 1); }
  const words = []; let cur = null; real.forEach((k, i) => { if (!cur || sp.has(i)) words.push(cur = { t: '', a: k.t, b: k.e, p: 1, s: 0 }); cur.t += k.c; cur.b = k.e; cur.p = Math.min(cur.p, k.p); cur.s += k.p; });
  const X = t => b.x0 + clamp(t / T, 0, 1) * len; return words.map(o => ({ t: digits(o.t), x: X(o.a - .3), x2: X(o.b + 1.3), low: o.p, conf: o.s / o.t.length }));
}
const conf = ws => ws.length ? ws.reduce((a, x) => a + x.conf * x.t.length, 0) / ws.reduce((a, x) => a + x.t.length, 0) : 0;
// old typewriters had no key for 1 and typed a small l: inside a number it is a one, and a letter O is a nought
const digits = t => /^[(\[]*\d+o[)\].,;:]*$/.test(t) ? t.replace('o', '0') : /^\d[lI]{1,3}$/.test(t) ? t[0] + '1'.repeat(t.length - 1) : /\d/.test(t) && /^[(\[£$₹"']*[\dlIO|][\dlIO|.,:\-–/]*[)\].,;:%"']*$/.test(t) && (t.match(/\d/g).length >= (t.match(/[lIO|]/g) || []).length) ? t.replace(/[lI|]/g, '1').replace(/O/g, '0') : t;
// a line that reads badly is tried again from the untouched picture and with a looser crop; the surest reading wins
async function readLine(s, img, raw, w, h, b) {
  let ws = await recognise(s, img, w, h, b), c = conf(ws); if (c > .93) return ws;
  for (const [p, o] of [[raw, { level: 1 }], [img, { tall: 1.18 }], [img, { tall: .86 }], [raw, { level: 1, tall: 1.18 }]]) { const v = await recognise(s, p, w, h, b, o), k = conf(v); if (k > c + .005 && v.length) { ws = v; c = k; } if (c > .96) break; }
  return ws;
}

// ---------- one page ----------
// gray: one number per pixel, 0 black to 255 white. s: { ort, det, rec, chars }
export async function readPage(s, gray, w, h, o = {}) {
  let { img, stat } = clean(gray, w, h, o.clean !== false), raw = gray, q = 0, d = await detect(s, img, w, h);
  const tall = d.lines.filter(l => l.y1 - l.y0 > 2.5 * (l.x1 - l.x0)).length; // a page lying on its side
  if (tall > d.lines.length * .6 && d.lines.length > 4) { raw = turn(raw, w, h, 1).g; ({ g: img, w, h } = turn(img, w, h, q = 1)); d = await detect(s, img, w, h); }
  const lay = d => { const long = d.lines.filter(l => l.n > l.th * 9).map(l => [(f => f[1] / (l.n / 2))(fit(l, 0)), l.n]), slope = median(long.flatMap(([v, n]) => Array(Math.ceil(n / 40)).fill(v)));
    return { slope: slope * d.ky / d.kx, boxes: d.lines.map(l => { const n = l.n, grow = n * l.th * 1.55 / (2 * (n + l.th)), c = fit(l, slope), H = (l.th + 2 * grow) * d.ky; const x0 = Math.max(0, (l.x0 - grow) * d.kx), x1 = Math.min(w, (l.x1 + grow) * d.kx); return { x0, x1, c: c.map(v => v * d.ky), h: H }; }).filter(b => b.h > 5 && b.x1 - b.x0 > 4) }; };
  let L = lay(d); const some = b => [...b].sort((p, r) => r.x1 - r.x0 - p.x1 + p.x0).slice(0, 6), mean = ws => { const t = ws.flat(); return t.length ? t.reduce((a, x) => a + x.conf * x.t.length, 0) / t.reduce((a, x) => a + x.t.length, 0) : 0; };
  const probe = async b => { const r = []; for (const x of some(b)) r.push(await recognise(s, img, w, h, x)); return mean(r); };
  const first = await probe(L.boxes);
  if (first < .8 && L.boxes.length > 3) { const back = { img, raw, w, h, d, L }; raw = turn(raw, w, h, 2).g; ({ g: img, w, h } = turn(img, w, h, 2)); d = await detect(s, img, w, h); L = lay(d); if (await probe(L.boxes) < first + .08) ({ img, raw, w, h, d, L } = back); else q += 2; }
  const size = median(L.boxes.flatMap(b => Array(Math.ceil((b.x1 - b.x0) / b.h)).fill(b.h)));
  o.onLook?.({ ...stat, textHeight: size, lines: L.boxes.length, probe: first });
  const sn = Math.sin(Math.atan(L.slope)), cs = Math.cos(Math.atan(L.slope)), lines = [];
  for (const [i, b] of L.boxes.entries()) {
    if (i % 8 === 0) o.onLine?.(i, L.boxes.length);
    if (o.signal?.aborted) throw Object.assign(new Error('abort'), { code: 'abort' });
    const ws = o.once ? await recognise(s, img, w, h, b) : await readLine(s, img, raw, w, h, b); if (!ws.length) continue;
    const mid = (b.x0 + b.x1) / 2, Y = b.c[0], flat = Math.abs(b.h / size - 1) < .17 ? size : b.h, rx = x => (x - w / 2) * cs + (Y - h / 2) * sn + w / 2, ry = (Y - h / 2) * cs - (mid - w / 2) * sn + h / 2;
    lines.push({ y: ry, h: flat, words: ws.map(v => ({ ...v, x: rx(v.x), x2: rx(v.x2) })) });
  }
  return { w, h, turned: q, slope: L.slope, stat: { ...stat, textHeight: size }, lines };
}

// Words with places become the same kind of text items that the PDF reader gives, so columns and tables are handled by the same code.
export function toItems(r, width, height) {
  const k = width / r.w, items = [];
  for (const l of r.lines) { const size = l.h * k * .68, ws = l.words.filter(v => v.conf >= .3); ws.forEach((v, i) => {
    let x2 = v.x2 * k; const n = ws[i + 1]; if (n && n.x * k - x2 < size * 1.9) x2 = Math.max(x2, n.x * k - size * .3); // wide gaps in a justified line are not column breaks
    items.push({ str: v.t, transform: [size, 0, 0, size, v.x * k, height - (l.y + l.h * .2) * k], width: Math.max(.1, x2 - v.x * k), height: size, fontName: 'scan' }); }); }
  return items;
}
