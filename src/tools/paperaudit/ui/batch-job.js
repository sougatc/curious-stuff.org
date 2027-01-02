// Reads and checks one paper for a batch. Uses the same reader and the same rules as a single paper, so the result and its ID are the same.
// Runs inside a background worker; in a browser without module workers it runs on the page, one paper at a time.
import { audit, textToPages, sha256Bytes } from '../engine/audit.js';
import { readPdf } from '../engine/pdf.js';
import { words } from './live.js';
import { languageNote, languageLine } from './langtext.js';
import { grade } from '../ocr/grade.js';
const bad = code => Object.assign(new Error(code), { code });

export function reader({ base, vendor, worker }) {
  let data = null, lib = null;
  const loadData = () => data ||= fetch(base + 'bundle.json').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { data = null; throw bad('load'); });
  const loadPdf = () => lib ||= (async () => {
    if (!worker) { const m = await import(vendor + 'pdfjs/pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc ||= vendor + 'pdfjs/pdf.worker.min.mjs'; return m; }
    // pdf.js normally starts a worker of its own. Here its reading half is loaded into this worker instead:
    // the short-lived "window" stops it from taking over this worker's messages.
    self.window = self;
    try { self.pdfjsWorker = await import(vendor + 'pdfjs/pdf.worker.min.mjs'); } finally { delete self.window; }
    const m = await import(vendor + 'pdfjs/pdf.min.mjs');
    return { OPS: m.OPS, getDocument: o => m.getDocument({ ...o, useWorkerFetch: true }) };
  })().catch(() => { lib = null; throw bad('load'); });

  return async function read(file, packs, say) {
    const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf', isTxt = /\.(?:txt|md)$/i.test(file.name) || /^text\/plain/.test(file.type);
    if (file.size > 8e7) throw bad('too_big'); if (!file.size) throw bad('empty');
    let bytes; try { bytes = new Uint8Array(await file.arrayBuffer()); } catch { throw bad('gone'); }
    const sig = String.fromCharCode(...bytes.slice(0, 1024)).includes('%PDF-');
    if (!isPdf && !isTxt && !sig) throw bad('type'); if (isPdf && !sig) throw bad('corrupt');
    const fileHash = sha256Bytes(bytes), size = bytes.length, d = await loadData(); let input, mark = null;
    if (sig) {
      const r = await readPdf(await loadPdf(), bytes, { cMapUrl: vendor + 'pdfjs/cmaps/', fontUrl: vendor + 'pdfjs/standard_fonts/', onProgress: (a, b) => say('page', a, b) });
      input = r.input; mark = grade(input); await r.pdf.loadingTask.destroy(); // give the memory back before the next paper
    } else input = textToPages(new TextDecoder('utf-8').decode(bytes));
    bytes = null; say('check');
    const r = audit(input, d, { ...(packs ? { packs } : {}), onStep: x => say('check', x.n, x.of, x.label) });
    return { row: summary(r), fileHash, bytes: size, grade: mark, text: await pack(input) };
  };
}
export const summary = r => ({ result_id: r.result_id, lang: languageLine(r), langNote: languageNote(r), title: r.paper.title || '', pages: r.paper.pages || null, counts: { ...r.counts }, text: r.paper.canonical_text_sha256, findings: r.findings_sha256, rules: [...new Set(r.findings.map(f => f.rule_id))], words: words(r), parser: { confidence_pct: r.parser.confidence_pct, tier_a_allowed: r.parser.tier_a_allowed, notes: r.parser.notes } });

// ---------- the text that was read, packed small, so that a report can be opened again without the file ----------
const through = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
export async function pack(input) { const b = new TextEncoder().encode(JSON.stringify(input)); return typeof CompressionStream === 'undefined' ? b : through(b, new CompressionStream('gzip')); }
export async function unpack(b) { return JSON.parse(new TextDecoder().decode(b[0] === 0x1f && b[1] === 0x8b ? await through(b, new DecompressionStream('gzip')) : b)); }
