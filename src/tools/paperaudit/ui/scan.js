// Joins the scan reader in ocr/ to the upload screen. The reader itself is large, so it is fetched only when a scan, a picture or a second reading needs it.
import { ERRORS as E } from '../ocr/grade.js';
// "load" already means the rules could not be fetched, so the reader's own "load" gets another name
const { load, ...rest } = E; export const ERRORS = { ...rest, ocr_load: load || ['The reading tool could not be fetched', 'Check your connection and try again. Nothing was checked.'] };
const renamed = e => { throw e?.code === 'load' || !e?.code ? Object.assign(new Error(e?.message), { code: e?.code ? 'ocr_load' : 'ocr' }) : e; };
export const isImage = f => !!f && (/\.(?:jpe?g|png|webp)$/i.test(f.name) || /^image\/(?:jpeg|png|webp)$/.test(f.type));
export const scanReader = vendor => async (file, o) => {
  const m = await import('../ocr/index.js').catch(() => { throw Object.assign(new Error(), { code: 'ocr_load' }); }), r = await m.readScan(file, { vendor, ...o }).catch(renamed), { pdf, ...input } = r;
  return { input, pdf: pdf || null, grade: r.grade || null };
};
// the window that shows each page beside what was read, so that the reader can put mistakes right
export const correctText = o => import('../ocr/panel.js').then(m => m.openPanel(o)).catch(e => console.error(e));
export const canCorrect = a => !!a.res.parser.scan && !!(a.pdf || isImage(a.file));
