// Reads the charts that a PDF keeps as pictures: cuts each one out of its page, has the scan reader read its words, and finds its bars and slices.
// Runs only when the reader asks for it. Everything stays on the reader's device.
import { pixelMarks, readPicture } from '../engine/charts.js';
import { slim } from '../engine/chartrules.js';
const SIDE = 2400, SCALE = 4;
const pen = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return [c, x]; };
export const waiting = figs => (figs || []).filter(f => f.kind === 'picture' && !f.read);
// o: { vendor, signal, onProgress(done, total, label), onLoad(got, size) }. Gives back a new list of figures.
export async function readPictures(pdf, figs, o) {
  const todo = waiting(figs), done = new Map(); if (!todo.length) return figs; const { openReader } = await import('../ocr/index.js'), reader = await openReader(o.vendor, { signal: o.signal, onLoad: o.onLoad });
  try {
    for (const [i, f] of todo.entries()) {
      if (o.signal?.aborted) throw Object.assign(new Error('abort'), { code: 'abort' }); o.onProgress?.(i, todo.length, f.label);
      const b = f.images.reduce((a, m) => [Math.min(a[0], m.b[0]), Math.min(a[1], m.b[1]), Math.max(a[2], m.b[2]), Math.max(a[3], m.b[3])], [1e9, 1e9, -1e9, -1e9]), pw = b[2] - b[0], ph = b[3] - b[1], k = Math.min(SCALE, SIDE / Math.max(pw, ph)), w = Math.round(pw * k), h = Math.round(ph * k);
      const page = await pdf.getPage(f.page), vp = page.getViewport({ scale: k }), [x0, y0] = vp.convertToViewportPoint(b[0], b[3]), [c, x] = pen(w, h); await page.render({ canvasContext: x, canvas: c, viewport: page.getViewport({ scale: k, offsetX: -x0, offsetY: -y0 }), background: '#fff' }).promise;
      const up = await reader.read(c), [c2, x2] = pen(h, w); x2.translate(h, 0); x2.rotate(Math.PI / 2); x2.drawImage(c, 0, 0); const side = await reader.read(c2), s = 1 / k;
      const items = up.turned ? [] : up.items.map(t => ({ ...t, width: t.width * s, transform: t.transform.map(v => v * s) }));
      // words on their side: only long ones at the left or right edge, where the title of an upright scale stands
      if (!side.turned) for (const t of side.items) { const [a, , , , tx, ty] = t.transform, px = w - ty, edge = px < w * 0.17 || px > w * 0.9; if (edge && (/\p{L}{3}/u.test(t.str) || /^[(%)]/.test(t.str)) && !items.some(q => Math.abs(q.transform[4] + q.width / 2 - px * s) < q.width / 2 && Math.abs(q.transform[5] - (tx + t.width / 2) * s) < 6)) items.push({ ...t, width: t.width * s, transform: [0, a * s, -a * s, 0, px * s, tx * s] }); }
      const z = Math.min(1, 900 / Math.max(w, h)), sw = Math.round(w * z), sh = Math.round(h * z), [c3, x3] = pen(sw, sh); x3.drawImage(c, 0, 0, sw, sh); const px = x3.getImageData(0, 0, sw, sh).data, kk = pw / sw;
      const ink = (ax, ay, bx, by) => { let n = 0, d = 0; for (let y = Math.max(0, Math.round(sh - by / kk)); y < Math.min(sh, sh - ay / kk); y++) for (let q = Math.max(0, Math.round(ax / kk)); q < Math.min(sw, bx / kk); q++) { n++; const j = (y * sw + q) * 4; if (px[j] + px[j + 1] + px[j + 2] < 480) d++; } return n ? d / n : 0; };
      done.set(f, slim(readPicture({ ...f, lines0: f.lines }, { items, marks: pixelMarks(px, sw, sh, kk), width: pw, height: ph, ink, sure: up.grade?.unsure ?? null }))); page.cleanup(); for (const q of [c, c2, c3]) q.width = 0;
    }
  } finally { reader.close(); }
  o.onProgress?.(todo.length, todo.length); return figs.map(f => done.get(f) || f);
}
