// Reads a PDF into lines with the bundled pdf.js. Works in the browser and, for tests, in Node.
import { pageLines } from './layout.js';
import { PaperError } from './audit.js';
export async function readPdf(pdfjs, bytes, opts = {}) {
  let doc;
  try { doc = await pdfjs.getDocument({ data: bytes, isEvalSupported: false, disableFontFace: false, useSystemFonts: false, cMapUrl: opts.cMapUrl, cMapPacked: true, standardFontDataUrl: opts.fontUrl, wasmUrl: opts.wasmUrl || opts.cMapUrl?.replace(/cmaps\/$/, 'wasm/'), stopAtErrors: false, verbosity: 0 }).promise; }
  catch (e) { if (e?.name === 'PasswordException') throw new PaperError('password', 'This PDF is locked with a password.'); throw new PaperError('corrupt', 'This file could not be opened as a PDF.'); }
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent({ includeMarkedContent: false });
    const r = pageLines(tc.items, vp.viewBox[2] - vp.viewBox[0], vp.viewBox[3] - vp.viewBox[1], n);
    pages.push({ n, turned: r.turned, lines: r.lines, columns: r.columns, width: vp.width, height: vp.height }); page.cleanup?.();
    opts.onProgress?.(n, doc.numPages);
  }
  return { input: { kind: 'pdf', pages }, pdf: doc };
}
