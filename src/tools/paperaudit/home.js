// PaperAudit landing page: the page you can check by dragging, the four-step walkthrough and the two buttons. The tool itself is in paperaudit.js.
import { feedbackLink } from './ui/feedback.js';
const $ = id => document.getElementById(id), home = $('pa-home'), root = $('paperaudit');
const still = () => document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- drag to check the page ----------
const NOTES = [
  ['Tier A, clear mismatch.', 'The three groups make 95.8%, not 100%. Two of the 48 people are missing.'],
  ['Tier A, clear mismatch.', 'The six cities add up to 43 students. The sample is 48.'],
  ['Tier A, clear mismatch.', 'These figures give p = 0.162, not .03. Most studies ask for less than 0.05, so this could easily be chance.'],
  ['Tier A, clear mismatch.', '31 out of 48 is 64.6%, not 72%.'],
  ['Tier C, a question for you.', 'A survey can show a link. Can this one show a cause?'],
  ['Tier A, clear mismatch.', 'No Lindqvist appears in the reference list.']
];
const range = $('ph-range'), page = $('ph-page');
if (range && page) {
  const marks = [...page.querySelectorAll('.ph-m')], scan = $('ph-scan'), count = $('ph-count'), note = $('ph-note');
  let shown = -1, raf = 0, touched = false;
  const draw = () => {
    if (!page.offsetHeight) return; // the home page is hidden while an audit is open
    const H = page.offsetHeight, y = (H + 9) * range.value / 100 - 9, top = page.getBoundingClientRect().top; let n = 0, due = 0;
    scan.style.transform = `translateY(${y}px)`;
    for (const m of marks) { const r = m.getClientRects(), last = r[r.length - 1]; if (!last) continue; const on = y >= (due = Math.min(H * .97, Math.max(last.bottom - top - 6, due + H * .05))); m.classList.toggle('on', on); if (on) n++; }
    const key = Number(range.value) >= 99 && n === marks.length ? 99 : n; if (key === shown) return; shown = key; count.textContent = `${n} found`; range.setAttribute('aria-valuetext', `${n} of ${marks.length} found`);
    if (!n) { note.textContent = 'It reads well. Now drag the line down the page.'; return; }
    if (key === 99) { note.textContent = 'Six findings in four paragraphs. The whole sample paper has 23. Open the sample report to see them all.'; return; }
    const b = document.createElement('b'); b.textContent = `${n}. ${NOTES[n - 1][0]} `; note.replaceChildren(b, NOTES[n - 1][1]);
  };
  const stop = () => { touched = true; cancelAnimationFrame(raf); };
  for (const e of ['pointerdown', 'keydown', 'focus']) range.addEventListener(e, stop);
  range.addEventListener('input', () => { stop(); draw(); });
  addEventListener('resize', draw); document.fonts?.ready.then(draw);
  // One slow pass when the page is first seen, never again, and never with reduced motion.
  const play = () => { let at = 0, last = 0; const step = t => { if (touched) return; if (still()) { draw(); return; } if (last) at += Math.min(t - last, 60) / 110; last = t; range.value = Math.min(100, at); draw(); if (at < 100) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
  if (still()) { range.value = 50; draw(); } else { draw(); const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); setTimeout(() => { if (!touched) play(); }, 900); } }, { threshold: .5 }); io.observe(page); }
}

// ---------- four steps ----------
const track = $('ph-track');
if (track) {
  const tabs = [...home.querySelectorAll('.ph-tabs button')], prev = $('ph-prev'), next = $('ph-next'); let cur = 0;
  const set = i => { cur = i; tabs.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); prev.disabled = i === 0; next.disabled = i === tabs.length - 1; };
  const go = i => { i = Math.max(0, Math.min(tabs.length - 1, i)); track.scrollTo({ left: i * track.clientWidth, behavior: still() ? 'auto' : 'smooth' }); };
  tabs.forEach((b, i) => b.addEventListener('click', () => go(i))); prev.addEventListener('click', () => go(cur - 1)); next.addEventListener('click', () => go(cur + 1));
  track.addEventListener('scroll', () => { const i = Math.round(track.scrollLeft / track.clientWidth); if (i !== cur) set(i); }, { passive: true });
  track.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && e.target === track) { e.preventDefault(); go(cur + d); } });
  addEventListener('resize', () => track.scrollTo({ left: cur * track.clientWidth, behavior: 'auto' })); set(0);
  // the sample's ID changes with every version of the rules, so it is read from the build
  const io = new IntersectionObserver(e => { if (!e.some(x => x.isIntersecting)) return; io.disconnect(); fetch(new URL((root.dataset.base || 'data/').replace(/\/?$/, '/') + 'sample-id.json', document.baseURI)).then(r => r.json()).then(j => { if (j.result_id) $('ph-id').textContent = j.result_id; }).catch(() => {}); }, { rootMargin: '300px' }); io.observe(track);
}

// ---------- buttons ----------
for (const b of home.querySelectorAll('[data-ph-try]')) b.addEventListener('click', () => { $('ph-try').scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' }); $('pa-choose').focus({ preventScroll: true }); });
for (const b of home.querySelectorAll('[data-ph-sample]')) b.addEventListener('click', () => {
  const was = b.innerHTML; b.textContent = 'Opening the sample…'; $('pa-sample').click();
  const back = () => { b.innerHTML = was; ob.disconnect(); clearTimeout(t); }, ob = new MutationObserver(() => { if (home.hidden || !$('pa-error').hidden) { if (!home.hidden) $('ph-try').scrollIntoView({ block: 'start' }); back(); } });
  ob.observe(home, { attributes: true, attributeFilter: ['hidden'] }); ob.observe($('pa-error'), { attributes: true, attributeFilter: ['hidden'] }); const t = setTimeout(back, 20000);
});
$('ph-fb')?.append(' ', feedbackLink());
