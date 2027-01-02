// Shared pieces: tiers, findings list, bars, ruler, matrix.
import { reportButton, feedbackLink } from './feedback.js';
import { h, s, info, num, big, plural, pageList, ext, short } from './dom.js';
import { RULES } from '../engine/audit.js';
import { bothPages, notShown } from './extras.js';
export const TIER_NAME = { A: 'Clear mismatch', B: 'Missing detail', C: 'Question to consider' };
export const tier = t => h('span', { class: `pa-tier t${t}`, tip: 'tier' + t }, 'Tier ' + t);
export const BASIS = { deterministic: 'Exact', schema_match: 'Pack match', review_prompt: 'Wording', needs_check: 'Needs a check', parser_degraded: 'Held back', live_record: 'DOI record' };
export const ruleTip = (id, verify) => { const r = RULES[id]; return { title: `${id}: ${r.title}`, meaning: r.meaning, calc: r.calculation, sure: r.accuracy_and_limits, verify }; };
export const panel = (title, tip, ...kids) => h('section', { class: 'pa-panel' }, h('div', { class: 'pa-ph' }, h('h2', { class: 'serif' }, title), tip && info(tip, title.toLowerCase())), ...kids);
export const heads = list => list.map(([x, tip]) => h('span', null, h('span', { class: 'pa-ht', tip }, x)));
export const none = t => h('p', { class: 'pa-none' }, t);
export const fkey = f => `${f.rule_id}|${(f.snippet_verbatim || f.observed_gap).slice(0, 70)}`;
export const pageBtn = (app, page, quote, label) => page == null ? h('span', { class: 'pa-loc' }, '') : h('button', { type: 'button', class: 'pa-link mono', on: { click: () => app.openPage(page, quote) }, tip: label ? 'seePage' : null, 'aria-label': label ? `${label}, page ${app.lab(page)}` : `p. ${app.lab(page)}, open this page` }, label || 'p. ' + app.lab(page));

export function findings(app, list, { tabs = true, title = 'Findings', tip = 'findings', empty = 'The rules found nothing to raise here. That is not a certificate; it only means these checks did not fire.' } = {}) {
  let mode = 'all'; const wrap = h('section', { class: 'pa-ledger' });
  const count = { all: list.length, A: 0, B: 0, C: 0 }; for (const f of list) count[f.tier]++;
  const draw = () => {
    const rev = app.reviews(), pend = list.filter(f => !rev[fkey(f)]).length, show = list.filter(f => mode === 'all' || mode === f.tier || (mode === 'pending' && !rev[fkey(f)]));
    const tab = (k, l, n, t) => h('button', { type: 'button', class: mode === k ? 'on' : '', 'aria-pressed': String(mode === k), tip: t, on: { click: () => { mode = k; draw(); wrap.querySelector('.pa-tabs .on')?.focus(); } } }, `${l} ${n}`);
    wrap.replaceChildren(
      h('div', { class: 'pa-sh' }, h('h2', { class: 'serif' }, title, ' ', info(tip, title.toLowerCase())), tabs && list.length ? h('div', { class: 'pa-tabs', role: 'group', 'aria-label': 'Filter findings' }, tab('all', 'All', count.all, 'findings'), tab('A', 'Tier A', count.A, 'tierA'), tab('B', 'Tier B', count.B, 'tierB'), tab('C', 'Tier C', count.C, 'tierC'), tab('pending', 'Pending', pend, 'review')) : null),
      !list.length ? none(empty) : h('div', { class: 'pa-table' },
        h('div', { class: 'pa-row pa-th meta-label', role: 'group', 'aria-label': 'Column headings' }, ...heads([['Rule', 'colRule'], ['Tier', 'colTier'], ['Where', 'colWhere'], ['What we found', 'colFound'], ['Basis', 'basis'], ['Your review', 'review']])),
        show.length ? show.map(f => row(app, f, draw)) : none('Nothing in this group.')), h('p', { class: 'pa-missed' }, feedbackLink('Did it miss something? Tell us', { result_id: app.res.result_id }, 'missed')));
  };
  wrap.redraw = draw; draw(); return wrap;
}
// one specific line: the first sentence or two of the finding, unless its title already says more
const NAMED = new Set(['DATA-01', 'REP-01', 'EXTRAP-01', 'EXTRAP-02', 'DATA-SCOPE-01', 'CONST-01']);
export const headline = f => { if (NAMED.has(f.rule_id) || /: /.test(f.title)) return f.title; const g = f.observed_gap; if (g.length <= 150) return g; const a = g.split(/(?<=[.?!]) (?=[\p{Lu}"])/u)[0]; return a.length <= 170 ? a : f.title; };
function row(app, f, redraw) {
  const rev = app.reviews()[fkey(f)], open = app.open.has(f.id), id = 'f-' + f.id.replace(/\W/g, '-');
  const state = rev === 'ok' ? '✓ Confirmed' : rev === 'no' ? '✕ False alarm' : open ? 'Open' : 'Pending';
  const box = h('div', { class: 'pa-item' + (open ? ' open' : ''), id });
  const toggle = () => { open ? app.open.delete(f.id) : app.open.add(f.id); const n = row(app, f, redraw); box.replaceWith(n); n.querySelector('.pa-row').focus({ preventScroll: true }); };
  box.append(h('button', { type: 'button', class: 'pa-row', 'aria-expanded': String(open), 'aria-controls': id + '-d', on: { click: toggle } },
    h('span', { class: 'mono pa-rule', 'data-tip': undefined }, hover(f.rule_id, ruleTip(f.rule_id, f.verify_step))), h('span', null, hover('Tier ' + f.tier, 'tier' + f.tier, `pa-tier t${f.tier}`)), h('span', { class: 'mono pa-loc' }, pageList(f.pages, app.lab)),
    h('span', { class: 'pa-obs' }, headline(f)), h('span', { class: 'pa-conf' }, hover(BASIS[f.confidence] || 'Exact', 'basis')), h('span', { class: 'pa-rev' }, state, h('span', { 'aria-hidden': 'true' }, open ? ' ▴' : ' ▾'))));
  if (open) box.append(drawer(app, f, id, redraw));
  return box;
}
// inside a button a second tab stop is not allowed, so these only react to the pointer
import { tipId } from './dom.js';
const hover = (t, tip, cls) => { const e = h('span', { class: cls }, t); e.dataset.tip = tipId(tip); return e; };
function drawer(app, f, id, redraw) {
  const r = RULES[f.rule_id], rev = app.reviews()[fkey(f)], set = v => { app.setReview(fkey(f), rev === v ? null : v); redraw(); document.getElementById(id)?.querySelector('.pa-row')?.focus({ preventScroll: true }); };
  const ev = f.evidence.length ? f.evidence : [], more = ev.slice(1, 7), note = app.note(fkey(f));
  const say = h('span', { class: 'pa-say', role: 'status' });
  return h('div', { class: 'pa-drawer', id: id + '-d' }, h('div', { class: 'pa-pair' },
    h('div', null, h('div', { class: 'meta-label' }, ev[0]?.page != null ? `What the paper says · ${bothPages(ev[0].page, app.lab(ev[0].page))}` : 'What the paper says'),
      ev[0] ? h('blockquote', { class: 'serif' }, '“', ev[0].quote, '”') : h('p', null, 'Nothing. We searched the whole paper and did not find a statement.'),
      ev[0]?.page != null && app.canOpen && h('p', null, pageBtn(app, ev[0].page, ev[0].quote, 'See it on the page')),
      more.length ? h('details', { class: 'pa-more' }, h('summary', null, `${plural(f.evidence_total - 1, 'more place')}`), more.map(e => h('p', null, e.page != null ? pageBtn(app, e.page, e.quote) : null, ' “', e.quote, '”'))) : null),
    h('div', null, h('div', { class: 'meta-label' }, f.confidence === 'schema_match' ? 'What the record says' : f.confidence === 'live_record' ? 'What the DOI record says' : 'Why it was raised'), h('p', null, headline(f) !== f.observed_gap ? f.observed_gap : RULES[f.rule_id].meaning),
      f.held_from_tier_a && h('p', { class: 'pa-muted' }, 'This would be Tier A, but the text was read poorly or from a scan, so it is held back. Compare it with the page.'),
      h('p', { class: 'pa-muted' }, h('b', null, 'What would pass: '), f.schema_comparison), f.source?.url && h('p', null, ext(f.source.url, 'Open the official source')), f.source && h('p', { class: 'pa-muted pa-small' }, f.source.label.replace(/^([a-z-]+?)-v[\d.]+/, (m, k) => ({ in: 'India pack', us: 'United States pack', uk: 'United Kingdom pack', eu: 'European Union pack', 'global-base': 'Global pack' }[k] || m))))),
    h('div', { class: 'pa-acts' }, h('button', { type: 'button', class: rev === 'ok' ? 'btn-primary' : 'btn-secondary', 'aria-pressed': String(rev === 'ok'), tip: 'review', on: { click: () => set('ok') } }, rev === 'ok' ? '✓ Confirmed' : 'Confirm'), h('button', { type: 'button', class: rev === 'no' ? 'btn-primary' : 'btn-secondary', 'aria-pressed': String(rev === 'no'), tip: 'review', on: { click: () => set('no') } }, rev === 'no' ? '✕ False alarm' : 'Mark as false alarm'), reportButton({ result_id: app.res.result_id, rule_id: f.rule_id, tier: f.tier, page: f.page_labels.join(', '), gap: f.observed_gap, quote: f.snippet_verbatim }),
      h('button', { type: 'button', class: 'btn-secondary', on: { click: () => app.copy(app.link(f.id), say, 'Link copied. It opens this finding for anyone who has the same paper.') } }, 'Copy link to this finding'), info(ruleTip(f.rule_id, f.verify_step), 'rule ' + f.rule_id), say),
    h('p', { class: 'pa-check' }, h('b', null, 'Check it yourself: '), f.verify_step),
    h('p', { class: 'pa-check' }, h('b', null, 'Keep in mind: '), notShown(f)),
    h('details', { class: 'pa-more' }, h('summary', null, note ? 'Note or author\'s reply (saved)' : 'Add a note or the author\'s reply'), h('label', { class: 'pa-lab' }, h('span', { class: 'pa-small pa-muted' }, 'Kept in this browser and added to your downloads. It never changes the result.'), h('textarea', { rows: 3, on: { change: e => app.setNote(fkey(f), e.target.value) } }, note || ''))));
}

// ---------- charts ----------
export const bar = (label, sub, right, pct, hatch, tip) => h('div', { class: 'pa-bar', tip }, h('div', { class: 'pa-bl' }, h('span', null, h('b', null, label), sub && ' ', sub && h('span', { class: 'pa-muted' }, sub)), h('span', { class: 'mono' }, right)), h('div', { class: 'pa-track' }, h('i', { css: { width: Math.min(100, pct) + '%' } }), hatch > 0 && h('u', { css: { width: Math.min(100 - pct, hatch) + '%' } })));
export const key = (...ks) => h('p', { class: 'pa-key mono' }, ks.map(([c, l]) => [h('i', { class: c }), l, ' ']));
const AX = ['1', '10', '100', '1,000', '10,000'], IN_AX = ['1 lakh', '10 lakh', '1 crore', '10 crore', '100 crore', '1,000 crore'], W_AX = ['100,000', '1 million', '10 million', '100 million', '1 billion', '10 billion'];
export function ruler(points, iso, top) { // logarithmic: each step is ten times the one before
  const max = Math.max(3, Math.ceil(Math.log10(Math.max(...points.map(p => p.v), 1000)) + 0.15)), W = 704, x = v => 40 + Math.log10(Math.max(1, v)) / max * 600, lab = i => i < 5 ? AX[i] : (iso === 'IN' ? IN_AX : W_AX)[i - 5];
  const ps = [...points].sort((a, b) => a.v - b.v), a = ps.find(p => p.main) || ps[0], b = ps[ps.length - 1];
  const g = []; for (let i = 0; i <= max; i++) { g.push(s('line', { x1: x(10 ** i), x2: x(10 ** i), y1: 124, y2: 136 })); if (max < 9 || i % 2 === 0) g.push(s('text', { class: 'ax', x: x(10 ** i), y: 156, 'text-anchor': 'middle' }, lab(i))); if (i < max) for (let k = 2; k < 10; k++) g.push(s('line', { class: 'mk', x1: x(k * 10 ** i), x2: x(k * 10 ** i), y1: 127, y2: 133 })); }
  ps.forEach((p, i) => { const up = i % 2 === 1 || ps.length === 1 || p === b, X = x(p.v), an = X > 540 ? 'end' : X < 110 ? 'start' : 'middle', tx = an === 'end' ? Math.min(X + 26, 674) : an === 'start' ? X - 10 : X, y = up ? 58 : 186; g.push(s('line', { x1: X, x2: X, y1: 130, y2: up ? 84 : 168 }), s('circle', { cx: X, cy: 130, r: 6 }), s('text', { class: 'b', x: tx, y, 'text-anchor': an }, p.label), s('text', { x: tx, y: y + 17, 'text-anchor': an }, p.sub || '')); });
  if (top && a !== b) { const A = x(a.v), B = x(b.v), m = (A + B) / 2; g.push(s('path', { class: 'gap', d: `M${A} 226V234H${B}V226` }), s('text', { class: 'b', x: Math.max(190, Math.min(490, m)), y: 252, 'text-anchor': 'middle' }, top)); }
  // the same ruler standing upright, for narrow screens, so that both ends are always in view
  const up = 44, H = max * up + 56, yy = v => H - 26 - Math.log10(Math.max(1, v)) / max * (max * up), v = [], at = ps.map(p => yy(p.v)); for (let i = at.length - 2; i >= 0; i--) at[i] = Math.max(at[i], at[i + 1] + 42); const low = Math.max(H, (at[0] || 0) + 30);
  for (let i = 0; i <= max; i++) v.push(s('line', { x1: 84, x2: 96, y1: yy(10 ** i), y2: yy(10 ** i) }), s('text', { class: 'ax', x: 78, y: yy(10 ** i) + 4, 'text-anchor': 'end' }, lab(i)));
  ps.forEach((p, i) => v.push(s('circle', { cx: 90, cy: yy(p.v), r: 6 }), s('path', { class: 'gap', d: `M96 ${yy(p.v)}L112 ${at[i]}` }), s('text', { class: 'b', x: 118, y: at[i] + 1 }, String(p.label).length > 24 ? String(p.label).slice(0, 23) + '\u2026' : p.label), s('text', { x: 118, y: at[i] + 18 }, String(p.sub || '').length > 27 ? String(p.sub).slice(0, 26).replace(/[\s,]+$/, '') + '\u2026' : p.sub || '')));
  const tall = h('div', { class: 'pa-tall' }, s('svg', { class: 'pa-ruler', viewBox: `0 0 300 ${low}`, role: 'img', 'aria-label': 'Upright ruler with steps of ten: ' + ps.map(p => `${p.label} (${p.sub || ''})`).join(', ') }, s('line', { x1: 90, x2: 90, y1: yy(1), y2: yy(10 ** max) }), v), top && a !== b ? h('p', null, h('b', null, top)) : null);
  return h('div', null, tall, h('div', { class: 'pa-wide' }, s('svg', { class: 'pa-ruler', viewBox: '0 28 ' + W + ' ' + (top && a !== b ? 232 : 184), role: 'img', 'aria-label': 'Ruler with steps of ten: ' + ps.map(p => `${p.label} (${p.sub || ''})`).join(', ') }, s('line', { x1: 40, x2: 640, y1: 130, y2: 130 }), g)));
}
