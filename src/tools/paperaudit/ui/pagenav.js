// "On this page": the strip that stays in view, shows where the reader is, and jumps between sections.
// Entries come from each section's h2, so a new section appears here by itself. Wide screens get a centred strip at the top;
// phones, and pages with too many sections to fit, get one button that opens the list. Back returns to where the reader was.
import { h, fill, icon, short } from './dom.js';

const ROOT = document.getElementById('paperaudit'), DE = document.documentElement, PHONE = matchMedia('(max-width: 820px)');
// short names for long headings; the full heading is in the tooltip. Without one, the heading itself is used
const HOME = { 'ph-try-h': 'Add a paper', 'ph-how-h': 'How it works', 'ph-checks-h': 'Twelve checks', 'ph-jn-h': 'The journal', 'ph-tiers-h': 'How sure it is', 'ph-who-h': 'Who it helps', 'ph-open-h': 'Limits' };
const NAMES = [[/^What the paper says, and/, 'Side by side'], [/^Findings in this/, 'Findings'], [/^Twelve checks/, 'Twelve checks'], [/^Questions to ask/, 'Questions to ask'], [/^Do the groups/, 'Group totals'], [/^Do the statistics/, 'Statistics'], [/^Was the promised/, 'Promised data'], [/^Do the charts/, 'Charts'], [/^Laws and official/, 'Laws and surveys'], [/^What another scholar/, 'What is needed'], [/^Who paid/, 'Who paid'], [/^Interests and/, 'Interests'], [/^Text and list/, 'Text and list'], [/^Check DOIs/, 'DOI check'], [/^The reference list/, 'Reference list'], [/^What the .*reference/, 'Kinds of source'], [/^How citations/, 'Most cited'], [/^Sources outside/, 'Outside academia'], [/^Loaded or/, 'Loaded words'], [/^Do the keywords/, 'Keywords'], [/^Limits the paper/, 'Limits it sets'], [/^Results that go/, 'Contrary results'], [/^How far does/, 'Reach'], [/^Who is the paper/, 'Who it covers'], [/^Phrases that/, 'Phrases'], [/^Small groups/, 'Small groups'], [/^What is locked/, 'What is locked'], [/^How the result/, 'Protection'], [/^Country packs/, 'Country packs'], [/^Ask an AI/, 'Ask an AI tool']];
const words = el => { const c = el.cloneNode(true); c.querySelectorAll('button').forEach(b => b.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
const still = () => DE.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;

let cur = null, place = null, moved = true, flying = 0, aim = null, raf = 0, go = null;
const stick = () => parseFloat(getComputedStyle(ROOT).getPropertyValue('--pa-stick')) || 0;
const above = () => { const side = ROOT.querySelector('.pa-side'), tabs = cur?.page !== 'home' && side && PHONE.matches ? side.offsetHeight : 0; return stick() + (PHONE.matches ? tabs : cur?.nav.offsetHeight || 0) + 14; };
const topOf = el => el.getBoundingClientRect().top + scrollY;

// ---------- the sections of the page that is open ----------
function read() {
  const seen = new Set(), L = [];
  for (const t of cur.box.querySelectorAll('h2')) {
    if (!t.getClientRects().length || t.closest('.ph-end, dialog')) continue;
    const el = t.closest('section') || t; if (seen.has(el)) continue; seen.add(el); const full = words(t); if (!full) continue;
    const batch = el.id === 'pa-batch', past = el.id === 'pa-history', name = HOME[t.id] || (batch ? 'Your papers' : past ? 'Earlier reports' : NAMES.find(([re]) => re.test(full))?.[1]) || short(full, 26);
    L.push({ el, t, name, full, key: batch || past ? el.id : t.id || full.replace(/\d[\d,]*/g, '#') });
  }
  return L;
}
// the section under the strip. Sections side by side share a row, so the one that was asked for wins
function here() {
  const S = cur.secs, line = above() + 30; let n = -1;
  S.forEach((s, i) => { const r = s.el.getBoundingClientRect(); if (r.top <= line && (n < 0 || r.top > S[n].el.getBoundingClientRect().top + 8)) n = i; });
  if (aim != null) { const a = S.findIndex(s => s.key === aim); if (aim === 'top' ? flying : a >= 0) { if (flying) return a; const r = S[a].el.getBoundingClientRect(), end = innerHeight + scrollY >= DE.scrollHeight - 4; if ((n >= 0 && Math.abs(r.top - S[n].el.getBoundingClientRect().top) < 8) || (end && r.top < innerHeight - 80)) return a; } aim = null; }
  if (S.length && !flying && scrollY > 4 && innerHeight + scrollY >= DE.scrollHeight - 4) { const k = S.length - 1, r = S[k].el.getBoundingClientRect(); if (r.top < innerHeight - 80) return k; } // the last section may be too short to reach the strip
  return n;
}

// ---------- moving, and coming back ----------
const spot = () => { const line = above(), n = here(), s = cur.secs[n]; return { page: cur.page, key: s?.key, off: s ? scrollY + line - topOf(s.el) : 0, y: scrollY }; };
const find = p => { const s = p.key && cur.secs.find(x => x.key === p.key); return s ? topOf(s.el) + p.off - above() : p.y; };
function fly(y, smooth = true) { clearTimeout(flying); const max = DE.scrollHeight - innerHeight, far = Math.abs(Math.min(y, max) - scrollY) > 2; flying = setTimeout(land, far && smooth && !still() ? 1500 : 60); scrollTo({ top: Math.max(0, y), behavior: smooth && !still() ? 'smooth' : 'instant' }); }
function land() { clearTimeout(flying); flying = 0; spy(); }
function keep(p) { if (moved || !place) place = p; moved = false; drawBack(); }
function jump(s, e) {
  const from = spot(), y = s ? topOf(s.el) - above() : 0; close();
  if (Math.abs(y - scrollY) > innerHeight * .5) keep(from);
  aim = s ? s.key : 'top'; fly(y); spy();
  const t = s ? s.t : cur.box.querySelector('h1');
  if (!e.detail && t) { if (!t.hasAttribute('tabindex')) t.tabIndex = -1; t.focus({ preventScroll: true }); } // by keyboard: carry on reading from there
  cur.secs.forEach(x => x.el.classList.remove('pn-hit')); if (s) { s.el.classList.add('pn-hit'); setTimeout(() => s.el.classList.remove('pn-hit'), 1800); }
}
function back(e) {
  const p = place; if (!p) return; place = null; moved = true; aim = null; close();
  if (p.page !== cur.page) { go?.(p.page); if (cur.page !== p.page) return; const set = () => { if (moved) fly(find(p), false); }; moved = true; let hands = false; const off = () => { hands = true; }; for (const k of ['wheel', 'touchmove', 'keydown']) addEventListener(k, off, { once: true, passive: true }); set(); for (const ms of [120, 500]) setTimeout(() => { if (!hands && cur?.page === p.page && !place) set(); }, ms); }
  else fly(find(p));
  drawBack(); const s = cur.secs.find(x => x.key === p.key); if (!e.detail) { const t = s?.t || cur.box.querySelector('h1'); if (t) { if (!t.hasAttribute('tabindex')) t.tabIndex = -1; t.focus({ preventScroll: true }); } }
}
// call before another report section is opened
export function leaving(page) { if (cur && cur.page !== page && cur.page !== 'home') { moved = true; keep(spot()); } }
export function forgetPlace() { place = null; }

// ---------- drawing ----------
const UP = { title: 'Top', meaning: 'Go to the top of this page.' };
function drawBack() {
  if (!cur) return; const b = cur.back, had = b.contains(document.activeElement); b.hidden = !place; if (!place) { if (had) cur.nav.querySelector('button')?.focus({ preventScroll: true }); return; }
  const other = place.page !== cur.page, name = other ? 'Back to ' + cur.label(place.page) : 'Back to where you were';
  fill(b, h('button', { type: 'button', 'aria-label': name, tip: { title: name, meaning: other ? 'Opens that section again, at the place you left it.' : 'Returns to the place you were reading before the jump.' }, on: { click: back } }, icon('back'), 'Back'));
}
function draw() {
  const S = cur.secs, B = (name, s, full) => h('button', { type: 'button', tip: full && full !== name ? { title: full, meaning: 'Go to this part of the page.' } : null, on: { click: e => jump(s, e) } }, name);
  cur.strip.hidden = false; cur.pick.hidden = true;
  fill(cur.strip, h('li', null, h('button', { type: 'button', tip: UP, on: { click: e => jump(null, e) } }, h('span', { 'aria-hidden': 'true' }, '↑ '), 'Top')), S.map(s => h('li', null, B(s.name, s, s.full))));
  fill(cur.list, h('button', { type: 'button', on: { click: e => jump(null, e) } }, 'Top of the page'), S.map(s => h('button', { type: 'button', on: { click: e => jump(s, e) } }, s.full.length > 44 || s.key === 'pa-batch' || HOME[s.t.id] ? s.name : s.full)));
  cur.at = null; fit();
}
function fit() {
  if (!cur) return; const n = cur.nav, phone = PHONE.matches;
  if (phone !== cur.phone) { cur.phone = phone; if (phone) cur.box.append(n); else cur.first(n); }
  cur.strip.hidden = false; const box = getComputedStyle(n.firstChild), room = n.firstChild.clientWidth - parseFloat(box.paddingLeft) * 2 - 100, small = phone || cur.strip.scrollWidth > room; cur.strip.hidden = small; cur.pick.hidden = !small; if (!small) close();
  n.classList.toggle('small', small); ROOT.style.setProperty('--pa-off', above() + 'px'); ROOT.style.setProperty('--pa-below', (phone ? n.offsetHeight + 12 : 12) + 'px'); cur.at = null; spy();
}
function spy() {
  raf = 0; if (!cur || !cur.nav.isConnected) return; const i = here(); if (i === cur.at) return; cur.at = i;
  [...cur.strip.children].forEach((li, k) => { const b = li.firstChild, on = k === i + 1; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'location') : b.removeAttribute('aria-current'); });
  [...cur.list.children].forEach((b, k) => { const on = k === i + 1; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'location') : b.removeAttribute('aria-current'); });
  const s = cur.secs[i]; fill(cur.now, h('span', { class: 'pn-name' }, s ? s.name : 'Top of the page'), h('span', { class: 'mono pn-of' }, s ? `${i + 1} of ${cur.secs.length}` : `${cur.secs.length} sections`), h('span', { 'aria-hidden': 'true' }, cur.phone ? '▴' : '▾'));
  cur.now.setAttribute('aria-label', `On this page: ${s ? `${s.name}, ${i + 1} of ${cur.secs.length}` : 'top'}. Choose a section`);
}
const later = () => { raf ||= requestAnimationFrame(spy); };
function close(focus) { if (!cur || cur.list.hidden) return; cur.list.hidden = true; cur.now.setAttribute('aria-expanded', 'false'); if (focus) cur.now.focus({ preventScroll: true }); }
function toggle() { const open = cur.list.hidden; if (!open) { close(); return; } cur.list.hidden = false; cur.now.setAttribute('aria-expanded', 'true'); const b = cur.list.querySelector('.on') || cur.list.firstChild; b.focus({ preventScroll: true }); cur.list.scrollTop = b.offsetTop - 80; }

// page: 'home' or a report section. box: what holds its sections. first: puts the strip in its place on wide screens
export function pageNav({ page, box, first, label = x => x, open }) {
  cur?.watch.disconnect(); cur?.size.disconnect(); cur?.nav.remove(); clearTimeout(flying); flying = 0; if (cur?.page !== page) aim = null; if (open) go = open;
  const c = cur = { page, box, first, label, secs: [], phone: null, at: null };
  c.strip = h('ul', { class: 'pn-strip' }); c.list = h('div', { class: 'pn-list', hidden: true }); c.now = h('button', { type: 'button', class: 'pn-now', 'aria-expanded': 'false', on: { click: toggle } }); c.back = h('div', { class: 'pn-back', hidden: true });
  c.pick = h('div', { class: 'pn-pick' }, h('button', { type: 'button', class: 'pn-up', 'aria-label': 'Top of the page', on: { click: e => jump(null, e) } }, '↑'), c.now, c.list);
  c.nav = h('nav', { class: 'pn' + (page === 'home' ? ' pn-home' : ''), 'aria-label': 'On this page' }, h('div', { class: 'pn-in' }, c.strip, c.pick, c.back));
  c.list.addEventListener('keydown', e => { const b = [...c.list.children], i = b.indexOf(document.activeElement), to = { ArrowDown: (i + 1) % b.length, ArrowUp: (i + b.length - 1) % b.length, Home: 0, End: b.length - 1 }[e.key]; if (e.key === 'Escape') { e.stopPropagation(); close(true); } else if (to != null) { e.preventDefault(); b[to].focus(); } });
  c.pick.addEventListener('focusout', e => { if (e.relatedTarget && !c.pick.contains(e.relatedTarget)) close(); });
  c.phone = PHONE.matches; if (c.phone) box.append(c.nav); else first(c.nav);
  c.secs = read(); c.nav.hidden = c.secs.length < 2; draw(); drawBack();
  // sections that arrive later, such as the journal card or a list of papers
  let due = 0; const sig = L => L.map(s => s.key + s.name).join('|'), again = () => { due = 0; if (cur !== c) return; const L = read(), same = sig(L) === sig(c.secs); c.secs = L; if (same) { later(); return; } const had = c.nav.contains(document.activeElement); c.nav.hidden = L.length < 2; draw(); if (had && !c.nav.contains(document.activeElement)) (c.nav.querySelector('.on') || c.now).focus({ preventScroll: true }); };
  c.watch = new MutationObserver(m => { if (!due && m.some(x => !c.nav.contains(x.target))) due = setTimeout(again, 120); }); c.watch.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  let w = 0; c.size = new ResizeObserver(() => { const now = c.nav.clientWidth; if (now !== w) { w = now; if (cur === c) fit(); } }); c.size.observe(c.nav);
}
PHONE.addEventListener('change', () => fit()); document.fonts?.ready.then(() => fit());
addEventListener('scroll', later, { passive: true }); addEventListener('scrollend', () => { if (flying) land(); });
for (const k of ['wheel', 'touchmove']) addEventListener(k, () => { moved = true; if (flying) land(); }, { passive: true });
addEventListener('keydown', e => { if (/^(?:Page|Arrow|Home|End| $)/.test(e.key)) moved = true; });
document.addEventListener('click', e => { // any other button that carries the reader a long way also leaves a way back
  if (!cur) return; if (!cur.pick.contains(e.target)) close(); if (cur.nav.contains(e.target) || !e.target.closest?.('#paperaudit button, #paperaudit a')) return;
  const c = cur, from = spot(); let own = false; const hand = () => { own = true; }; for (const k of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(k, hand, { once: true, passive: true });
  setTimeout(() => { for (const k of ['wheel', 'touchmove', 'pointerdown', 'keydown']) removeEventListener(k, hand); if (!own && cur === c && c.nav.isConnected && Math.abs(scrollY - from.y) > innerHeight * .8) keep(from); }, 900);
}, true);
