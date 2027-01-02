// One tooltip for the whole tool. It waits until the pointer rests, shows a short card beside the item, and never covers the item itself.
// Hover shows what it is and how it is worked out. A click or tap keeps it open and adds how sure we are and how to check.
import { h, fill, getTip } from './dom.js';
const ROWS = [['meaning', 'What it is'], ['calc', 'How it is worked out'], ['sure', 'How sure we are'], ['verify', 'Check it yourself']];
const REST = 380, GAP = 12, EDGE = 10;
export function startTips(root) {
  const box = h('div', { class: 'pa-tip', role: 'tooltip', id: 'pa-tip', hidden: true }); root.append(box);
  let cur = null, timer = 0, pinned = false, muted = null, last = [0, 0];
  const sheet = () => matchMedia('(max-width: 620px)').matches;
  const isInfo = el => el.classList.contains('pa-i');
  // a button or a row already says what it does, so it only gets one line
  const brief = el => !isInfo(el) && /^(?:BUTTON|A|INPUT|SELECT|SUMMARY|LABEL)$/.test(el.tagName);
  const place = el => {
    const rs = [...el.getClientRects()], r = rs.find(q => last[0] >= q.left - 2 && last[0] <= q.right + 2 && last[1] >= q.top - 2 && last[1] <= q.bottom + 2) || rs[0] || el.getBoundingClientRect();
    // the "i" of a tile explains the figure in it, so the note goes past the whole tile; the "i" of a heading explains what is under it, so the note goes above
    const tile = el.closest('.pa-tile')?.getBoundingClientRect(), T = tile ? Math.min(tile.top, r.top) : r.top, B = tile ? Math.max(tile.bottom, r.bottom) : r.bottom;
    const b = box.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = innerHeight, bar = root.querySelector('.pa-toolbar')?.getBoundingClientRect(), top = bar && bar.bottom > 0 && !el.closest('.pa-toolbar') ? Math.max(EDGE, bar.bottom + 4) : EDGE;
    const cx = Math.max(EDGE, Math.min(vw - b.width - EDGE, r.left + r.width / 2 - b.width / 2)), cy = Math.max(top, Math.min(vh - b.height - EDGE, r.top + r.height / 2 - b.height / 2));
    const all = [['below', cx, B + GAP], ['above', cx, T - GAP - b.height], ['right', r.right + GAP, cy], ['left', r.left - GAP - b.width, cy]].filter(([, x, y]) => x >= EDGE - 1 && x + b.width <= vw - EDGE + 1 && y >= top - 1 && y + b.height <= vh - EDGE + 1);
    // always below, or above when there is no room; beside it only in the side menu or when neither fits
    const order = el.closest('.pa-side') ? ['right', 'below', 'above', 'left'] : isInfo(el) && !tile ? ['above', 'right', 'below', 'left'] : ['below', 'above', 'right', 'left'], best = order.map(k => all.find(a => a[0] === k)).find(Boolean);
    const [k, x, y] = best || ['below', cx, Math.max(top, Math.min(vh - b.height - EDGE, r.bottom + GAP))];
    box.style.left = Math.round(x) + 'px'; box.style.top = Math.round(y) + 'px'; box.dataset.side = k;
    const mid = k === 'below' || k === 'above' ? r.left + r.width / 2 - x : r.top + r.height / 2 - y, lim = k === 'below' || k === 'above' ? b.width : b.height;
    box.style.setProperty('--at', Math.max(16, Math.min(lim - 16, mid)) + 'px');
  };
  const show = (el, pin) => {
    const t = getTip(el.dataset.tip); if (!t || !el.isConnected || el.getAttribute('aria-expanded') === 'true' && brief(el)) return; clearTimeout(timer); if (cur && cur !== el) cur.removeAttribute('aria-describedby');
    cur = el; pinned = !!pin; el.setAttribute('aria-describedby', 'pa-tip'); const few = brief(el) && !pinned, rows = ROWS.filter(([k]) => t[k] && (few ? k === 'meaning' : pinned || k === 'meaning' || k === 'calc')), more = !pinned && !few && (t.sure || t.verify) && (isInfo(el) || el.tabIndex === 0) && !el.closest('button:not(.pa-i),a,summary');
    fill(box, h('strong', null, t.title), t.text && h('p', null, t.text), rows.map(([k, l]) => k === 'meaning' ? h('p', null, t[k]) : h('div', { class: 'pa-tr' }, h('b', null, l), h('span', null, t[k]))), more && h('p', { class: 'pa-tmore' }, 'Click for how sure we are and how to check'), pinned && h('button', { type: 'button', class: 'pa-tx', 'aria-label': 'Close this note', on: { click: () => { const c = cur; hide(); c?.focus?.({ preventScroll: true }); } } }, '×'));
    (el.closest('dialog') || root).append(box); box.style.cssText = ''; box.hidden = false; box.classList.toggle('sheet', sheet()); box.classList.toggle('pin', pinned); box.classList.toggle('few', few);
    if (!sheet()) place(el);
  };
  const hide = () => { clearTimeout(timer); if (!cur) return; cur.removeAttribute('aria-describedby'); cur = null; pinned = false; box.hidden = true; };
  const of = e => e.target.closest?.('[data-tip]');
  root.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return; last = [e.clientX, e.clientY]; if (pinned) { clearTimeout(timer); return; }
    const el = of(e); if (muted && el !== muted) muted = null;
    if (el === cur && cur) { clearTimeout(timer); return; }
    clearTimeout(timer); if (cur) { timer = setTimeout(() => { hide(); if (el && el !== muted) timer = setTimeout(() => show(el), REST); }, 140); return; }
    if (el && el !== muted && !e.buttons) timer = setTimeout(() => show(el), brief(el) ? 700 : REST); // starts again each time the pointer moves
  });
  root.addEventListener('pointerleave', () => { clearTimeout(timer); if (!pinned) timer = setTimeout(hide, 140); });
  root.addEventListener('focusin', e => { const el = of(e); if (el && el === e.target && !brief(el) && el.matches(':focus-visible')) show(el); });
  root.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) { clearTimeout(timer); timer = setTimeout(() => { if (!pinned) hide(); }, 80); } });
  addEventListener('click', e => { const t = e.target, el = t.closest?.('.pa-i,[data-tip][tabindex]'), act = t.closest?.('button:not(.pa-i),a,input,select,textarea'); if (box.contains(t)) return; if (el && root.contains(el) && !(act && el.contains(act))) { if (el.closest('summary,a')) e.preventDefault(); e.stopPropagation(); if (cur === el && pinned) { hide(); muted = el; } else show(el, true); } else { muted = of(e); hide(); } }, true);
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && cur) { e.stopPropagation(); e.preventDefault(); hide(); } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-tip][tabindex]')) { e.preventDefault(); show(e.target, true); } }, true);
  addEventListener('scroll', e => { if (cur && !sheet() && !box.contains(e.target)) hide(); }, { passive: true, capture: true });
  addEventListener('resize', hide);
  return hide;
}
