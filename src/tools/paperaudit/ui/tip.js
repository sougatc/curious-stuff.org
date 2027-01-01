// One tooltip for the whole tool. Opens on hover, on keyboard focus and on tap. On small touch screens it becomes a sheet at the bottom.
import { h, fill, getTip } from './dom.js';
const ROWS = [['meaning', 'What it is'], ['calc', 'How it is worked out'], ['sure', 'How sure we are'], ['verify', 'Check it yourself']];
export function startTips(root) {
  const box = h('div', { class: 'pa-tip', role: 'tooltip', id: 'pa-tip', hidden: true }); root.append(box);
  let cur = null, timer = 0, pinned = false;
  const sheet = () => matchMedia('(max-width: 620px)').matches;
  const show = (el, pin) => {
    const t = getTip(el.dataset.tip); if (!t) return; clearTimeout(timer); if (cur && cur !== el) cur.removeAttribute('aria-describedby');
    cur = el; pinned = !!pin; el.setAttribute('aria-describedby', 'pa-tip');
    fill(box, h('strong', null, t.title), t.text && h('p', null, t.text), ROWS.filter(([k]) => t[k]).map(([k, l]) => h('div', { class: 'pa-tr' }, h('b', null, l), h('span', null, t[k]))));
    const dlg = el.closest('dialog'); (dlg || root).append(box); box.hidden = false; box.classList.toggle('sheet', sheet()); box.style.cssText = '';
    if (sheet()) return;
    const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = innerHeight;
    const below = r.bottom + 10 + b.height <= vh || r.top < b.height + 12;
    box.style.left = Math.max(10, Math.min(vw - b.width - 10, r.left + Math.min(r.width, 240) / 2 - b.width / 2)) + 'px';
    box.style.top = Math.max(8, below ? Math.min(r.bottom + 8, vh - b.height - 8) : r.top - b.height - 8) + 'px';
  };
  const hide = () => { clearTimeout(timer); if (!cur) return; cur.removeAttribute('aria-describedby'); cur = null; pinned = false; box.hidden = true; };
  const later = ms => { clearTimeout(timer); timer = setTimeout(() => { if (!pinned) hide(); }, ms); };
  const of = e => e.target.closest?.('[data-tip]');
  root.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; if (box.contains(e.target)) { clearTimeout(timer); return; } const el = of(e); if (el && el !== cur) { clearTimeout(timer); timer = setTimeout(() => show(el), cur ? 60 : 260); } else if (el) clearTimeout(timer); });
  root.addEventListener('pointerout', e => { if (e.pointerType === 'touch') return; if (!e.relatedTarget || !(box.contains(e.relatedTarget) || cur?.contains(e.relatedTarget))) later(180); });
  root.addEventListener('focusin', e => { const el = of(e); if (el && el === e.target && el.matches(':focus-visible')) show(el); });
  root.addEventListener('focusout', () => later(80));
  root.addEventListener('click', e => { const el = e.target.closest?.('.pa-i,[data-tip][tabindex]'), act = e.target.closest?.('button:not(.pa-i),a,input,select,textarea'); if (el && !(act && el.contains(act))) { if (el.closest('summary,a')) e.preventDefault(); e.stopPropagation(); if (cur === el && pinned) hide(); else show(el, true); } else if (!box.contains(e.target)) hide(); }, true);
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && cur) { e.stopPropagation(); e.preventDefault(); hide(); } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-tip][tabindex]')) { e.preventDefault(); show(e.target, true); } }, true);
  addEventListener('scroll', () => { if (cur && !sheet()) hide(); }, { passive: true });
  addEventListener('resize', hide);
  return hide;
}
