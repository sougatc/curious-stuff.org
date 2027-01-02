// Reads page pictures away from the page, so the page stays responsive. One worker reads one page at a time.
import * as ort from './ort.wasm.min.mjs';
import { readPage, toItems } from './core.js';
ort.env.wasm.numThreads = 1; ort.env.wasm.simd = 'fixed'; // one thread and fixed-width arithmetic: the same picture gives the same text on every computer
ort.env.wasm.wasmPaths = { mjs: new URL('ort-wasm-simd-threaded.mjs', import.meta.url).href, wasm: new URL('ort-wasm-simd-threaded.wasm', import.meta.url).href };
let S = null;
self.onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'start') { ort.env.wasm.wasmBinary = m.wasm; const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }; S = { ort, chars: m.chars, det: await ort.InferenceSession.create(new Uint8Array(m.det), o), rec: await ort.InferenceSession.create(new Uint8Array(m.rec), o) }; self.postMessage({ type: 'ready' }); return; }
    const r = await readPage(S, new Uint8Array(m.gray), m.w, m.h, { onLook: look => self.postMessage({ type: 'look', id: m.id, look }), onLine: (i, n) => self.postMessage({ type: 'line', id: m.id, i, n }) });
    const H = m.turnable && r.turned % 2 ? m.width * m.width / m.height : m.width * r.h / r.w, ws = r.lines.flatMap(l => l.words);
    self.postMessage({ type: 'page', id: m.id, items: toItems(r, m.width, H), width: m.width, height: H, turned: r.turned, stat: r.stat, words: ws.length, chars: ws.reduce((a, x) => a + x.t.length, 0), sure: ws.reduce((a, x) => a + x.conf * x.t.length, 0), low: ws.filter(x => x.low < .8).length });
  } catch (e) { self.postMessage({ type: 'error', id: m.id, message: String(e?.message || e) }); }
};
