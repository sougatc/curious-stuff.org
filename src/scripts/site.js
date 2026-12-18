// Site-wide behaviour (loaded on every page by BaseLayout). Small and dependency-free.
// 1. Reader comfort: text size, read mode, dark mode and motion are remembered between pages.
// 2. Scroll reveal and count-up numbers for elements marked [data-reveal] / .count[data-to].
// 3. "Back to top" / "Jump to bottom" buttons on long pages.
// The early part (applying saved settings before first paint) is inline in BaseLayout's <head>.

const html = document.documentElement;
const store = {
  get: (k) => { try { return localStorage.getItem('cs-' + k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem('cs-' + k, v); } catch { /* storage blocked */ } },
};
const motionOff = () => html.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- 1. Reader comfort ----------
function syncComfort() {
  document.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-pressed', String(html.dataset.textSize === b.dataset.size)));
  const easy = document.getElementById('toggle-easy-read');
  if (easy) easy.setAttribute('aria-pressed', String(html.dataset.easyRead === 'true'));
  const theme = document.getElementById('toggle-theme');
  if (theme) { const dark = html.dataset.theme === 'dark'; theme.setAttribute('aria-pressed', String(dark)); theme.textContent = dark ? 'Light mode' : 'Dark mode'; }
  const motion = document.getElementById('toggle-motion');
  if (motion) { const off = html.dataset.motion === 'off'; motion.setAttribute('aria-pressed', String(!off)); motion.textContent = off ? 'Motion: off' : 'Motion: on'; }
}
document.querySelectorAll('[data-size]').forEach((btn) => btn.addEventListener('click', () => { html.dataset.textSize = btn.dataset.size; store.set('size', btn.dataset.size); syncComfort(); }));
document.getElementById('toggle-easy-read')?.addEventListener('click', () => { const v = String(html.dataset.easyRead !== 'true'); html.dataset.easyRead = v; store.set('easy', v); syncComfort(); });
document.getElementById('toggle-theme')?.addEventListener('click', () => { const v = html.dataset.theme === 'dark' ? 'light' : 'dark'; html.dataset.theme = v; store.set('theme', v); syncComfort(); });
document.getElementById('toggle-motion')?.addEventListener('click', () => { const v = html.dataset.motion === 'off' ? 'on' : 'off'; html.dataset.motion = v; store.set('motion', v); syncComfort(); if (v === 'off') revealAll(); });
syncComfort();

// ---------- 2. Scroll reveal and count-up ----------
function countUp(el) {
  const to = Number(el.dataset.to);
  if (!Number.isFinite(to) || motionOff()) { el.textContent = el.dataset.to; return; }
  const start = performance.now(), dur = 900;
  const step = (t) => { const p = Math.min(1, (t - start) / dur); el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(step); };
  el.textContent = '0'; requestAnimationFrame(step);
}
function show(el) { el.classList.add('is-in'); el.querySelectorAll('.count[data-to]').forEach(countUp); }
function revealAll() { document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-in')); }
const items = [...document.querySelectorAll('[data-reveal]')];
if (!('IntersectionObserver' in window) || motionOff()) revealAll();
else {
  // Items already on screen show at once; only items further down wait to fade in.
  // Until this script has run, nothing is hidden, so a slow phone still sees the page straight away.
  items.forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('is-in'); });
  document.documentElement.classList.add('reveal-ready');
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach((el) => io.observe(el));
}

// ---------- 3. Back to top / jump to bottom ----------
const wrap = document.createElement('div');
wrap.className = 'scroll-jump'; wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', 'Page scroll');
wrap.innerHTML = '<button type="button" data-go="top" aria-label="Back to top" title="Back to top"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>'
  + '<button type="button" data-go="bottom" aria-label="Jump to bottom" title="Jump to bottom"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M19 12l-7 7-7-7"/></svg></button>';
document.body.appendChild(wrap);
const [upBtn, downBtn] = wrap.querySelectorAll('button');
wrap.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  window.scrollTo({ top: b.dataset.go === 'top' ? 0 : document.documentElement.scrollHeight, behavior: motionOff() ? 'auto' : 'smooth' });
});
let raf = 0;
function checkJump() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    const max = html.scrollHeight - innerHeight, y = scrollY, long = html.scrollHeight > innerHeight * 1.8;
    let up = long && y > 500, down = long && y < max - 500;
    if (innerWidth < 640) { const lower = y > max / 2; up = long && lower; down = long && !lower; } // phones: one button
    upBtn.hidden = !up; downBtn.hidden = !down;
  });
}
addEventListener('scroll', checkJump, { passive: true }); addEventListener('resize', checkJump); checkJump();

// ---------- 4. Pause looping animations while they are off screen ----------
if ('IntersectionObserver' in window) {
  const loops = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('is-offscreen', !e.isIntersecting)));
  document.querySelectorAll('.motif, .glyph, [data-loop]').forEach((el) => loops.observe(el));
}
