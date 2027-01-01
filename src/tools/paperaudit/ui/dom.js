// Small DOM helpers. Text from a paper always enters the page as text, never as HTML.
const SVG = 'http://www.w3.org/2000/svg';
export function h(tag, props, ...kids) {
  const svg = tag.startsWith('svg:'), el = svg ? document.createElementNS(SVG, tag.slice(4)) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'on') for (const [e, f] of Object.entries(v)) el.addEventListener(e, f);
    else if (k === 'css') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k === 'tip') { el.dataset.tip = tipId(v); if (!/^(?:BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/i.test(el.tagName) && !svg) el.tabIndex = 0; }
    else if (k === 'class') el.setAttribute('class', v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  add(el, kids); return el;
}
const add = (el, kids) => { for (const k of kids.flat(9)) if (k != null && k !== false && k !== '') el.append(k.nodeType ? k : document.createTextNode(String(k))); };
export const s = (tag, props, ...kids) => h('svg:' + tag, props, ...kids);
export const fill = (el, ...kids) => { el.replaceChildren(); add(el, kids); return el; };

// ---------- tooltips: registered as plain data, shown by one shared box ----------
const reg = new Map(); let n = 0;
export const tipId = v => { if (typeof v === 'string') return v; const id = 't' + ++n; reg.set(id, v); return id; };
export const setTips = all => { for (const [k, v] of Object.entries(all)) reg.set(k, v); };
export const getTip = id => reg.get(id);
export const info = (tip, about) => h('button', { type: 'button', class: 'pa-i', tip, 'aria-label': 'About ' + about }, 'i');

const ICONS = { lock: 'M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3', search: 'M16 16l4 4M17 11a6 6 0 1 1-12 0a6 6 0 0 1 12 0z', down: 'M12 4v11M7 11l5 5 5-5M4 20h16', file: 'M6 3h8l4 4v14H6zM14 3v4h4', close: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7' };
export const icon = k => s('svg', { class: 'pa-ic', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: ICONS[k] }));

// ---------- numbers and dates ----------
export const num = v => Number(v).toLocaleString('en-US');
export const big = (v, iso) => v >= 1e7 && iso === 'IN' ? (v / 1e7).toFixed(2) + ' crore' : v >= 1e5 && iso === 'IN' ? (v / 1e5).toFixed(2) + ' lakh' : v >= 1e9 ? (v / 1e9).toFixed(2) + ' billion' : v >= 1e6 ? (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + ' million' : num(v);
export const plural = (c, one, many) => `${num(c)} ${c === 1 ? one : many || one + 's'}`;
export const ist = d => { const x = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(d)); return x.replace(/\u202f|\u00a0/g, ' ') + ' IST'; };
export const pageList = (ps, label = x => x) => !ps?.length ? 'whole paper' : ps.length === 1 ? 'p. ' + label(ps[0]) : 'pp. ' + ps.slice(0, 4).map(label).join(', ') + (ps.length > 4 ? '…' : '');
export const short = (t, k) => t.length > k ? t.slice(0, k).replace(/\s+\S*$/, '') + '…' : t;
export const ext = (href, ...kids) => /^https?:\/\//i.test(href || '') ? h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, ...kids, ' ↗') : h('span', null, ...kids);
