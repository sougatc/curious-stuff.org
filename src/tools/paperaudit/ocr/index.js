// Reads scanned PDFs and photographs of pages. Everything happens on the reader's own device; the reading files come from this site and only when a scan needs them.
import { pageLines } from '../engine/layout.js';
import { make, whole, gothic } from './grade.js';
export { grade, ERRORS } from './grade.js';
import { FILES, SIZE, HASH } from './pack.js';
export const OCR = { engine: 'PP-OCRv6 small', version: '1.0.0', runtime: 'onnxruntime-web 1.31.1', files: HASH };
const SIDE = 2600, MAX_PAGES = 400, IMG = /\.(?:jpe?g|png|webp|gif|bmp|avif|tiff?|hei[cf])$/i;
const bad = (code, msg) => Object.assign(new Error(msg || code), { code });
export const isImage = f => IMG.test(f.name || '') || /^image\//.test(f.type || '');

let files = null;
async function load(base, tell, signal) {
  if (files) return files; let got = 0; const out = {};
  await Promise.all(FILES.map(async ([name, size]) => {
    const r = await fetch(base + name, { signal }); if (!r.ok) throw bad('load'); let n = 0; const parts = [], rd = r.body.getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; tell(Math.min(got, SIZE), SIZE); }
    const b = new Uint8Array(n); let p = 0; for (const x of parts) { b.set(x, p); p += x.length; } if (size && Math.abs(n - size) > size * .5) throw bad('load'); out[name] = b;
  }));
  return files = { wasm: out[FILES[0][0]], det: out['det.onnx'], rec: out['rec.onnx'], chars: JSON.parse(new TextDecoder().decode(out['chars.json'])) };
}
// how many pages are read side by side: kept low on phones and small machines
const crew = () => { const m = navigator.deviceMemory || 4, c = navigator.hardwareConcurrency || 2, phone = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)); return phone || m < 4 ? 1 : Math.max(1, Math.min(3, c - 1)); };

class Worker1 {
  constructor(base) { this.w = new Worker(base + 'worker.js', { type: 'module' }); this.wait = null; this.w.onmessage = ({ data: m }) => { if (m.type === 'look' || m.type === 'line') return this.on?.(m); const w = this.wait; this.wait = null; if (m.type === 'error') w?.no(bad(w.start ? 'ocr_start' : 'ocr', m.message)); else w?.yes(m); }; this.w.onerror = e => { const w = this.wait; this.wait = null; w?.no(bad('ocr_start', e.message)); }; }
  ask(m, move, on) { this.on = on; return new Promise((yes, no) => { this.wait = { yes, no, start: m.type === 'start' }; this.w.postMessage(m, move || []); }); }
  stop() { this.w.terminate(); this.wait?.no(bad('abort')); this.wait = null; }
}
function toGray(ctx, w, h) { const d = ctx.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29 + 128) >> 8; return g; }
function sheet(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return [c, x]; }

// source: a File (PDF or picture). o: { vendor, signal, onProgress(page, total, info), all } ; all: read every page again even where the PDF has text.
// Returns { kind: 'pdf', pages, ocr } for the audit, plus pdf (the opened file, or null for a picture) so pages can be shown.
export async function readScan(source, o = {}) {
  const base = new URL((o.vendor || document.getElementById('paperaudit')?.dataset.vendor || 'vendor/').replace(/\/?$/, '/'), document.baseURI).href, signal = o.signal, team = []; let pdf = null, grade = null, done = 0, total = 1;
  const stop = () => { team.forEach(w => w.stop()); }, check = () => { if (signal?.aborted) throw bad('abort'); };
  const say = (stage, text, more) => o.onProgress?.(done, total, { stage, text, grade, ...more });
  signal?.addEventListener('abort', stop); check();
  try {
    say('open', 'Opening the file'); const pages = []; let paint, sizes = [];
    if (isImage(source)) {
      const files = [source]; const f = files[0]; let bmp; try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { throw bad(/\.(?:tiff?|hei[cf])$/i.test(f.name || '') ? 'image_type' : 'corrupt'); }
      total = 1; const k = Math.min(1, 3400 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k)); if (w < 300 || h < 200) throw bad('image_small');
      paint = async () => { const [c, x] = sheet(w, h); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h); const g = toGray(x, w, h); c.width = 0; bmp.close(); return { g, w, h, width: w <= h ? 595 : 842, height: (w <= h ? 595 : 842) * h / w }; };
      pages.push(null);
    } else {
      const lib = await import(base + 'pdfjs/pdf.min.mjs'); if (!lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = base + 'pdfjs/pdf.worker.min.mjs';
      const bytes = new Uint8Array(await source.arrayBuffer());
      try { pdf = await lib.getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: false, cMapUrl: base + 'pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: base + 'pdfjs/standard_fonts/', wasmUrl: base + 'pdfjs/wasm/', verbosity: 0 }).promise; } catch (e) { throw bad(e?.name === 'PasswordException' ? 'password' : 'corrupt'); }
      total = pdf.numPages; if (total > MAX_PAGES) throw bad('too_many_pages');
      for (let n = 1; n <= total; n++) { // a page that has sound text of its own keeps it
        check(); const p = await pdf.getPage(n), v = p.getViewport({ scale: 1 }); let keep = null;
        if (!o.all) { const tc = await p.getTextContent({ includeMarkedContent: false }), r = pageLines(tc.items, v.viewBox[2] - v.viewBox[0], v.viewBox[3] - v.viewBox[1], n); if (r.lines.reduce((a, l) => a + l.t.length, 0) >= 200) keep = { n, lines: r.lines, columns: r.columns, width: v.width, height: v.height }; }
        pages.push(keep);
      }
      paint = async i => { const p = await pdf.getPage(i + 1), v1 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: SIDE / Math.max(v1.width, v1.height) }), w = Math.round(v.width), h = Math.round(v.height), [c, x] = sheet(w, h); await p.render({ canvasContext: x, canvas: c, viewport: v, background: '#fff' }).promise; const g = toGray(x, w, h); c.width = 0; p.cleanup(); const u = v1.width < 200 ? 595 / v1.width : 1; return { g, w, h, width: v1.width * u, height: v1.height * u }; };
    }
    const todo = pages.map((p, i) => p ? -1 : i).filter(i => i >= 0), stats = []; done = total - todo.length;
    if (todo.length) {
      const first = !files; if (first) say('engine', 'This is a scan. Fetching the reading tool, about 10 MB, once', { loaded: 0, size: SIZE });
      let f; try { f = await load(base + 'ocr/', (a, b) => say('engine', `This is a scan. Fetching the reading tool, about 10 MB, once: ${Math.round(a / b * 100)}%`, { loaded: a, size: b }), signal); } catch (e) { check(); throw e.code ? e : bad('load'); }
      check(); say('look', 'Judging how clear the scan is'); let next = 0;
      const run = async () => {
        const w = new Worker1(base + 'ocr/'); team.push(w); await w.ask({ type: 'start', wasm: f.wasm, det: f.det, rec: f.rec, chars: f.chars });
        while (next < todo.length) {
          check(); const i = todo[next++], pic = await paint(i); check();
          const r = await w.ask({ type: 'page', id: i, gray: pic.g.buffer, w: pic.w, h: pic.h, width: pic.width, height: pic.height, turnable: true }, [pic.g.buffer], m => { if (m.type === 'look' && !grade && m.look.probe) grade = make(Math.min(1, (1 - m.look.probe) * 5), m.look, { early: true }); say('read', total > 1 ? `${done} of ${total} pages read` : m.type === 'line' && m.n ? `Reading line ${m.i + 1} of ${m.n}` : 'Reading the page'); });
          const q = pageLines(r.items, r.width, r.height, i + 1); pages[i] = { n: i + 1, lines: q.lines, columns: q.columns, width: r.width, height: r.height, ocr: { turned: r.turned, words: r.words, unsure: r.low, grade: r.words ? make(r.low / r.words, r.stat, {}, gothic(r.items)) : null } };
          stats.push({ n: i + 1, words: r.words, low: r.low, stat: r.stat, gothic: gothic(r.items) }); done++; grade = whole(stats); say('read', `${done} of ${total} ${total > 1 ? 'pages' : 'page'} read`);
        }
      };
      await Promise.all(Array.from({ length: Math.min(crew(), todo.length) }, run));
    }
    check(); grade = stats.length ? whole(stats.sort((a, b) => a.n - b.n)) : null; done = total; say('done', 'The scan has been read');
    const input = { kind: 'pdf', pages, pdf, grade };
    if (stats.length) input.ocr = { ...OCR, grade, pages: pages.map(p => p.ocr ? { n: p.n, ...p.ocr } : null).filter(Boolean) };
    if (!pages.some(p => p.lines.length)) throw bad('no_text'); return input;
  } catch (e) { if (pdf) pdf.destroy?.(); if (signal?.aborted) throw bad('abort'); throw e.code && typeof e.code === 'string' ? e : bad('ocr', String(e?.message || e)); }
  finally { signal?.removeEventListener('abort', stop); stop(); }
}

// Reads single pictures, such as a chart cut from a page. const r = await openReader(vendor); await r.read(canvas) gives { items, grade }; r.close() gives the memory back.
// Words lying on their side in an upright picture are not found: read a turned copy for those.
export async function openReader(vendor, o = {}) {
  const base = new URL(vendor.replace(/\/?$/, '/'), document.baseURI).href, f = await load(base + 'ocr/', o.onLoad || (() => {}), o.signal), w = new Worker1(base + 'ocr/'); await w.ask({ type: 'start', wasm: f.wasm, det: f.det, rec: f.rec, chars: f.chars }); let line = Promise.resolve();
  const one = async c => { const g = toGray(c.getContext('2d'), c.width, c.height), r = await w.ask({ type: 'page', id: 0, gray: g.buffer, w: c.width, h: c.height, width: c.width, height: c.height }, [g.buffer]); return { items: r.items, width: r.width, height: r.height, turned: r.turned, grade: r.words ? make(r.low / r.words, r.stat) : null }; };
  return { read: c => line = line.catch(() => {}).then(() => one(c)), close: () => w.stop() };
}
