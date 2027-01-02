// Turns positioned text items from a PDF page into lines in reading order. Handles one and two columns.

export function pageLines(items, width, height, pageNo) {
  const its = [], turned = [];
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const [a, b, c, d, x, y] = it.transform;
    if (Math.abs(b) > Math.abs(a) * 0.2 && Math.abs(b) > 0.5) { turned.push(it.str); continue; } // rotated stamps and margin text, kept apart for the caption check
    const size = Math.hypot(c, d) || it.height || 10;
    its.push({ s: it.str, x, y, w: it.width, size, f: it.fontName });
  }
  if (!its.length) return { lines: [], med: 0, columns: 1, turned: turned.join(' ') };
  const bySize = new Map();
  for (const i of its) { const k = i.size.toFixed(1); bySize.set(k, (bySize.get(k) || 0) + i.s.length); }
  const med = Number([...bySize].sort((p, q) => q[1] - p[1] || q[0] - p[0])[0][0]);

  // 1. rows by baseline; small raised marks join the row they sit on
  its.sort((p, q) => q.y - p.y || p.x - q.x);
  const rows = [];
  for (const i of its) {
    let best = null;
    for (let r = rows.length - 1; r >= 0 && r > rows.length - 6; r--) {
      const R = rows[r], dy = Math.abs(R.y - i.y), tol = Math.abs(R.size - i.size) < 0.15 * R.size ? 0.32 * Math.min(R.size, i.size) : 0.55 * Math.max(R.size, i.size);
      if (dy <= tol && (!best || dy < Math.abs(best.y - i.y))) best = R;
    }
    if (best) { best.items.push(i); if (i.size > best.size * 1.1 && i.s.trim().length > 2) { best.size = i.size; best.y = i.y; } }
    else rows.push({ y: i.y, size: i.size, items: [i] });
  }

  // 2. cut each row into segments at wide gaps
  const segs = [];
  for (const R of rows) {
    R.items.sort((p, q) => p.x - q.x);
    let cur = null;
    for (const i of R.items) {
      const gap = cur ? i.x - cur.x2 : 0;
      if (!cur || gap > Math.max(0.95 * R.size, 7)) { cur = { x: i.x, x2: i.x + i.w, y: R.y, items: [i] }; segs.push(cur); }
      else { cur.items.push(i); cur.x2 = Math.max(cur.x2, i.x + i.w); }
    }
  }

  // a narrow strip of smaller print beside the text on a first page (dates, licence, editors) is kept apart from the text
  const sideItems = new Set(), strip = segs.filter(s => s.x2 < width * 0.345 && s.items.every(i => i.size < med * 0.93));
  if (pageNo <= 2 && strip.length >= 5) { const main = segs.filter(s => !strip.includes(s) && s.x2 - s.x > width * 0.25); if (main.length >= 8 && main.filter(s => s.x > width * 0.25).length >= main.length * 0.75) for (const s of strip) sideItems.add(s); }
  const side = [...sideItems]; if (side.length) for (const s of side) segs.splice(segs.indexOf(s), 1);

  // 3. look for a gutter
  let gutter = null, bestScore = 0;
  const wide = segs.filter(s => s.x2 - s.x > width * 0.12);
  for (let gx = width * 0.36; gx <= width * 0.64; gx += 2) {
    let L = 0, Rr = 0, X = 0;
    for (const s of wide) { if (s.x2 <= gx + 1) L++; else if (s.x >= gx - 1) Rr++; else X++; }
    const n = L + Rr + X;
    if (L >= 6 && Rr >= 6 && X <= 0.34 * n && Math.min(L, Rr) >= 0.18 * n) {
      const score = Math.min(L, Rr) * 3 - X * 2 - Math.abs(gx - width / 2) / width;
      if (score > bestScore) { bestScore = score; gutter = gx; }
    }
  }
  const mk = (ss) => {
    const items = ss.flatMap(s => s.items).sort((p, q) => p.x - q.x);
    const size = (() => { const m = new Map(); for (const i of items) { const k = i.size.toFixed(2); m.set(k, (m.get(k) || 0) + i.s.trim().length); } return Number([...m].sort((p, q) => q[1] - p[1] || q[0] - p[0])[0][0]); })();
    const fm = new Map(); for (const i of items) fm.set(i.f, (fm.get(i.f) || 0) + i.s.trim().length);
    const [font, fn] = [...fm].sort((p, q) => q[1] - p[1])[0], total = [...fm.values()].reduce((p, q) => p + q, 0);
    let t = '', end = null; const base = ss[0].y;
    for (const i of items) {
      const small = i.size < size * 0.82 && i.y > base + 0.12 * size && /^[\d,\s*\u2020\u2021\u00a7\u2013-]{1,12}$/.test(i.s) && /\d|[*\u2020\u2021]/.test(i.s);
      const sp = end !== null && i.x - end > 0.16 * size && !/\s$/.test(t) && !/^\s/.test(i.s);
      if (small && end !== null) t = t.replace(/\s+$/, '') + `[^${i.s.trim().replace(/\s+/g, '')}]`;
      else t += (sp ? ' ' : '') + i.s;
      end = i.x + i.w;
    }
    t = t.replace(/\]\[\^/g, '').replace(/\s+/g, ' ').trim();
    const x = Math.min(...ss.map(s => s.x)), x2 = Math.max(...ss.map(s => s.x2));
    const cells = ss.length > 1 ? ss.length : 1;
    return { t, x, x2, y: base, size, font, pure: fn / total > 0.9, page: pageNo, cells, segs: ss.map(s => [s.x, s.x2]) };
  };
  const groupRow = (ss) => { // segments of one column back into lines
    const m = new Map();
    for (const s of ss) { if (!m.has(s.y)) m.set(s.y, []); m.get(s.y).push(s); }
    return [...m.entries()].sort((p, q) => q[0] - p[0]).map(([, v]) => mk(v));
  };
  let out = [];
  if (gutter === null) out = groupRow(segs).map(l => ({ ...l, col: 0 }));
  else {
    const ys = [...new Set(segs.map(s => s.y))].sort((p, q) => q - p);
    let L = [], R = [];
    const flush = () => { out.push(...groupRow(L).map(l => ({ ...l, col: 1 })), ...groupRow(R).map(l => ({ ...l, col: 2 }))); L = []; R = []; };
    for (const y of ys) {
      const row = segs.filter(s => s.y === y);
      if (row.some(s => s.x < gutter - 4 && s.x2 > gutter + 4)) { flush(); out.push({ ...mk(row), col: 0 }); }
      else for (const s of row) (s.x2 <= gutter + 4 ? L : R).push(s);
    }
    flush();
  }
  for (const l of groupRow(side)) out.push({ ...l, col: 9, side: true });
  for (const l of out) { l.pw = width; l.ph = height; }
  return { lines: out.filter(l => l.t), med, columns: gutter === null ? 1 : 2, turned: turned.join(' ') };
}
