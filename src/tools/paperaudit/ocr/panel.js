// A window that shows each page beside the words read from it, so the reader can put mistakes right and check the paper again.
import { h, fill, icon } from '../ui/dom.js';
import { isImage } from './index.js';
// o: { input, pdf, file, page, label(n), onSave(newInput) }. pdf is the opened file; for a picture give the file instead.
export function openPanel(o) {
  const back = document.activeElement, pages = o.input.pages, scanned = pages.filter(p => p.ocr).map(p => p.n), edits = new Map(); let at = Math.max(0, scanned.indexOf(o.page)), job = 0, url = null;
  const title = h('h2', { class: 'serif' }), note = h('p', { class: 'pa-muted pa-small', role: 'status' }), pic = h('div', { class: 'pa-ocr-pic' }), area = h('textarea', { spellcheck: 'true', 'aria-label': 'Words read from this page' });
  const save = h('button', { type: 'button', class: 'btn-primary', disabled: true }, 'Check again with my corrections'), b = (label, ic, go) => h('button', { type: 'button', class: 'pa-sq', 'aria-label': label, on: { click: go } }, icon(ic));
  const d = h('dialog', { class: 'pa-view pa-ocr', 'aria-label': 'Compare the page with what was read' }, h('div', { class: 'pa-vh' }, title, h('div', { class: 'pa-vb' }, b('Previous page', 'back', () => move(-1)), b('Next page', 'next', () => move(1)), b('Close', 'close', () => d.close()))), h('div', { class: 'pa-ocr-two' }, pic, h('div', { class: 'pa-ocr-text' }, note, area)), h('div', { class: 'pa-ocr-foot' }, h('p', { class: 'pa-small pa-muted' }, 'Keep one printed line on each line. Your corrections stay on this device.'), save));
  const page = () => pages[scanned[at] - 1], read = p => p.lines.map(l => l.t).join('\n');
  const keep = () => { const p = page(); if (area.value !== read(p)) edits.set(p.n, area.value); else edits.delete(p.n); save.disabled = !edits.size; };
  const move = k => { keep(); at = Math.min(scanned.length - 1, Math.max(0, at + k)); draw(); };
  async function draw() {
    const me = ++job, p = page(), g = p.ocr.grade; title.textContent = `Page ${o.label ? o.label(p.n) : p.n}`; note.textContent = g ? `${g.label}: ${p.ocr.unsure} of ${p.ocr.words} words were read without full confidence.` : 'No words were read on this page.'; area.value = edits.get(p.n) ?? read(p); area.scrollTop = 0;
    try {
      if (!o.pdf && o.file && isImage(o.file)) { url ||= URL.createObjectURL(o.file); fill(pic, h('img', { src: url, alt: 'The page as you added it' })); return; }
      const pg = await o.pdf.getPage(p.n), v1 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 1400 / v1.width }), c = h('canvas', { width: Math.floor(v.width), height: Math.floor(v.height), role: 'img', 'aria-label': 'The page as you added it' }); await pg.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise; if (me === job) fill(pic, c);
    } catch { fill(pic, h('p', { class: 'pa-none' }, 'The page picture could not be shown.')); }
  }
  area.addEventListener('input', () => { save.disabled = false; });
  save.addEventListener('click', () => { keep(); if (!edits.size) { d.close(); return; } const next = correct(o.input, edits); d.close(); o.onSave?.(next); });
  d.addEventListener('close', () => { d.remove(); if (url) URL.revokeObjectURL(url); back?.focus?.(); });
  (document.getElementById('paperaudit') || document.body).append(d); d.showModal(); draw(); return d;
}
// Puts corrected lines back in their places on the page. A new line takes the place of the line before it, a little lower.
export function correct(input, edits) {
  const pages = input.pages.map(p => {
    if (!edits.has(p.n)) return p; const now = edits.get(p.n).split('\n').map(t => t.replace(/\s+$/, '')), was = p.lines.map(l => l.t); let a = 0, z = 0; while (a < now.length && a < was.length && now[a] === was[a]) a++; while (z < now.length - a && z < was.length - a && now[now.length - 1 - z] === was[was.length - 1 - z]) z++;
    const mid = now.slice(a, now.length - z), old = p.lines.slice(a, p.lines.length - z), ref = old[0] || p.lines[Math.max(0, a - 1)] || { x: 50, x2: p.width - 50, y: p.height / 2, size: 10, font: 'scan', pure: true, page: p.n, cells: 1, segs: [[50, p.width - 50]], col: 0, pw: p.width, ph: p.height };
    const lines = mid.map((t, i) => ({ ...(old[i] || { ...(old[old.length - 1] || ref), y: (old[old.length - 1] || ref).y - .5 * (i - old.length + 1) }), t })).filter(l => l.t.trim());
    return { ...p, lines: [...p.lines.slice(0, a), ...lines, ...p.lines.slice(p.lines.length - z)], ocr: { ...p.ocr, corrected: true } };
  });
  const { pdf, ...rest } = input; return { ...rest, pages, ocr: { ...input.ocr, corrected: true } };
}
