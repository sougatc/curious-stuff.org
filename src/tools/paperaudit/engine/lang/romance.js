// Number checks for languages that build sentences like Spanish does. All words come from the language's own file, so Italian can use this too.
// w: { U (plural nouns for people), NW (number words), toN, of, and, women, men, sampleCue, multi, rest, partial, change, quoted, weighted, excluded, abstractNouns }
const L = '(?<![\\p{L}\\p{N}])', R = '(?![\\p{L}\\p{N}])', NUM = '(?:\\d{1,3}(?:[,\\u202f ]\\d{3})+|\\d+)(?![.,]?\\d)', PC = '(\\d{1,3}(?:\\.\\d{1,2})?)\\s?(?:%|por ciento|per cento)';
const round = (x, d = 1) => Number(Number(x).toFixed(d)), re = (s, f = 'giu') => new RegExp(s, f);

// 1.234,5 becomes 1,234.5: same length, so positions stay right
export const norm = t => t.replace(/(?<![\d.,])\d{1,3}(?:\.\d{3})+(?![\d.])/g, x => x.replace(/\./g, ',')).replace(/(?<![\d.])(\d+(?:,\d{3})*),(\d{1,3})(?![\d,])/g, (x, a, b, i) => /,/.test(a) || b.length < 3 || a === '0' || a.length > 3 ? a + '.' + b : x);

// who paid for the work
export const fundingStatement = w => (doc, occ, fund, quoted) => {
  const at = ['funding', 'ack', 'front', 'notes', 'front2', 'coi', 'abstract'], all = doc.paras.filter(p => p.cat !== 'lit');
  for (const p of [...doc.by('funding'), ...doc.by('ack'), ...all.filter(p => !['funding', 'ack', 'results', 'discussion', 'intro'].includes(p.cat) || p.small || p.after), ...doc.by('intro')]) {
    for (const [a, b] of p.sents) {
      const t = p.text.slice(a, b), inF = p.cat === 'funding'; if (quoted.test(t) && !['funding', 'ack', 'front'].includes(p.cat)) continue;
      const no = w.NOF.exec(t) || (inF && w.none.exec(t)), m = no || w.FUN.exec(t) || (inF && t.length > 12 && fund.state === 'none_found' && !w.coi.test(t) && !w.contrib.test(t) ? { index: 0, 0: t.slice(0, 20) } : null); if (!m) continue;
      if (!at.includes(p.cat) && !p.small && !p.after && !w.ownWork.test(t)) continue;
      if (no) fund.state = fund.names.length ? 'named' : 'declared_none';
      else { fund.state = 'named'; for (const q of t.slice(Math.max(0, m.index - 1)).matchAll(w.funderNames)) { const nm = q[1].replace(/[.,]$/, ''); if (nm.length > 2 && !w.notFunder.test(nm)) fund.names.push(nm); } fund.grants.push(...[...t.matchAll(w.grantNo)].map(x => x[1]).filter(x => !/^(?:19|20)\d\d$/.test(x))); }
      fund.occ ||= occ(p, a + m.index, a + m.index + m[0].length, 30);
    }
    if (fund.occ && !['funding', 'ack'].includes(p.cat)) break;
  }
  if (!fund.occ) { const f = w.inFront('fund', doc); if (f) { fund.occ = f; fund.state = w.NOF.test(f.quote) ? 'declared_none' : 'named'; if (fund.state === 'named') for (const q of (' ' + f.quote.split(/[.;]/)[0]).matchAll(w.funderNames)) if (q[1].length > 2 && !w.notFunder.test(q[1])) fund.names.push(q[1]); } }
  return fund;
};

export function numberChecks(w) {
  const N = `(?:${NUM}|${w.NW})`, n = s => /^\d/.test(s) ? Number(s.replace(/[, \u202f]/g, '')) : w.toN(s), FILL = '(?:[\\p{L}-]+\\s+){0,3}?';
  const clean = s => s.replace(w.labelTrim, '').replace(/^[\s,;:.)\]]+|[\s,;:.(\[]+$/g, '').trim().split(/\s+/).slice(0, 6).join(' ');

  // figures in a paper with decimal commas are read from a copy with points, of the same length; quotes always come from the page itself
  const shadow = doc => doc.commaDecimal ? (doc._shadow ||= (() => { const m = new Map(doc.paras.map(p => [p, { ...p, text: norm(p.text), orig: p }])); const f = l => l.map(p => m.get(p) || p); return { ...doc, paras: f(doc.paras), prose: f(doc.prose), by: (...c) => f(doc.by(...c)), mainText: norm(doc.mainText), lines: doc.lines.map(l => ({ ...l, t: norm(l.t) })) }; })()) : doc;
  const back = x => x && x.p?.orig ? { ...x, p: x.p.orig } : x;

  function findSample(doc) {
    const cand = [], iv = [], weight = { methods: 6, abstract: 5, results: 3, intro: 2 };
    const P = [[re(`${L}N\\s*=\\s*(${NUM})`, 'gu'), 5], [re(`${L}n\\s*=\\s*(${NUM})`, 'gu'), 1], [re(`${L}${w.sampleOf}\\s+(${N})${R}(?!\\s*(?:%|por ciento|${w.timeWords}|${w.interviews}))`), 7], [re(`${L}${w.verbs}\\s+(?:(?:al|a la|el|la|en el|en la)\\s+\\p{L}+\\s+)?(?:${w.about}\\s+)?(${N})\\s+${FILL}(${w.U})${R}`), 4], [re(`${L}(${N})\\s+${FILL}(${w.U})\\s+(?:${w.took})`), 4], [re(`${L}(${N})\\s+${FILL}(${w.U})${R}`), 1]];
    const IV = re(`${L}(${N})\\s+${FILL}${w.interviews}${R}`);
    for (const p of doc.paras) {
      if (['notes', 'bio', 'appendix', 'front', 'lit'].includes(p.cat)) continue; const base = (weight[p.cat] || 1) * (p.small ? 0.4 : 1);
      for (const [s, e] of p.sents) {
        const t = p.text.slice(s, e), cited = w.quoted.test(t) && !/N\s*=/.test(t), own = w.own.test(t);
        P.forEach(([r, k], i) => { for (const m of t.matchAll(r)) { const v = n(m[1]), before = t.slice(0, m.index); if (!(v >= 3 && v < 2e7) || v >= 1900 && v <= 2099 && i > 2 && !/,/.test(m[1])) continue; if (i >= 3 && (w.partBefore.test(before) || w.each.test(before.slice(-45)))) continue; if (i === 5 && !own && p.cat !== 'methods' && p.cat !== 'abstract') continue;
          cand.push({ n: v, p, s: s + m.index, e: s + m.index + m[0].length, unit: m[2] ? w.unitEn(m[2]) : null, w: base * k * (cited ? 0.1 : 1) * (i === 5 && !/^\d/.test(m[1]) && v < 7 ? 0.2 : 1) }); } });
        for (const m of t.matchAll(IV)) { const v = n(m[1]); if (v >= 2 && v < 2000) iv.push({ n: v, p, s: s + m.index, e: s + m.index + m[0].length, w: base * (cited ? 0.1 : 1) }); }
      }
    }
    const top = l => { const m = new Map(); for (const c of l) m.set(c.n, (m.get(c.n) || 0) + c.w); return [...m].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]; };
    const a = top(cand), b = top(iv), best = (l, v) => l.filter(c => c.n === v).sort((x, y) => y.w - x.w || x.p.first - y.p.first)[0];
    const main = a && a[1] >= 4 ? { ...best(cand, a[0]), unit: cand.find(c => c.n === a[0] && c.unit)?.unit || null, score: round(a[1]), stated: cand.some(c => c.n === a[0] && c.w >= 8) } : null, interview = b && b[1] >= 1.5 ? { ...best(iv, b[0]) } : null;
    return { main, interview: interview && main && interview.n === main.n ? { ...interview, same: true } : interview };
  }

  function splits(doc, sample) {
    const out = [], n0 = sample.main?.n || null, andRe = re(`\\s+${w.and}\\s+`, 'iu');
    for (const p of doc.paras) {
      if (p.after && p.cat !== 'appendix' || ['front', 'notes', 'keywords', 'bio', 'ack', 'funding', 'lit', 'ethics', 'contrib', 'coi'].includes(p.cat)) continue;
      p.sents.forEach(([s, e], i) => {
        const t = p.text.slice(s, e), near = [i - 1, i, i + 1].map(k => p.sents[k] ? p.text.slice(...p.sents[k]) : '').join(' ');
        if (w.quoted.test(t) || w.partial.test(t)) return;
        const multi = w.multi.test(near) || w.multi.test(p.text), resid = w.rest.test(near);
        // "De los 1.248 estudiantes, 512 cursaban el primer año, 437 el segundo y 271 el tercero": every clause opens with a count
        const whole1 = re(`^\\W*${w.ofAll}(${N})\\s+[^.;%()\\d,]{3,50},\\s*(.+?)[.\\s]*$`).exec(t);
        if (whole1 && !multi && !/%/.test(t)) { const tot = n(whole1[1]), it = whole1[2].split(re(`\\s*[,;]\\s*(?:${w.and}\\s+)?|\\s+${w.and}\\s+(?=\\d)`)).map(c => re(`^(${N})\\s+(.+)$`, 'iu').exec(c)); if (it.length >= 3 && it.every(Boolean)) { const sum = it.reduce((a, m) => a + n(m[1]), 0); if (sum === tot || sum < tot && sum >= tot * 0.8) { out.push({ type: 'count', kind: sum === tot ? 'pass' : 'short', soft: true, p, s, e, sum, N: tot, parts: it.map(m => ({ v: n(m[1]), unit: '', label: clean(m[2]) })), counts: it.map(m => n(m[1])), resid, cue: true, own: true }); return; } } }
        // "24 entrevistas: 13 a socias, 6 a dirigentas y 7 a funcionarios"
        const colon = re(`${L}(${N})\\s+(?:[\\p{L}-]+\\s+){0,3}?(?:${w.U}|${w.interviews})(?:\\s+[\\p{L}-]+){0,4}\\s*(?:\\([^)]*\\)\\s*)?:\\s*([^:;]+?)[.\\s]*$`).exec(t);
        if (colon && !multi) { const tot = n(colon[1]), it = colon[2].replace(/\([^)]*\)/g, '').split(re(`\\s*,\\s*(?:${w.and}\\s+)?|\\s+${w.and}\\s+(?=\\d|${w.NW}${R})`)).map(c => re(`^(${N})\\s+(.+)$`, 'iu').exec(c.trim())); if (it.length >= 2 && it.every(Boolean)) { const sum = it.reduce((a, m) => a + n(m[1]), 0); if (sum === tot || sum >= tot * 0.8 && sum <= tot * 1.2) { out.push({ type: 'count', kind: sum === tot ? 'pass' : sum < tot ? 'short' : 'over', soft: true, p, s, e, sum, N: tot, parts: it.map(m => ({ v: n(m[1]), unit: '', label: clean(m[2]) })), counts: it.map(m => n(m[1])), resid, cue: true, own: true }); return; } } }
        if (w.subgroup.test(t)) return;
        const ps = [...t.matchAll(re(PC))].map(m => ({ v: Number(m[1]), d: (m[1].split('.')[1] || '').length, i: m.index, l: m[0].length }));
        if (ps.length >= 3 && ps.length <= 14 && ps.every(x => x.v > 0 && x.v <= 100) && !w.change.test(t)) {
          const sum = ps.reduce((a, b) => a + b.v, 0), d = Math.max(...ps.map(x => x.d)), tol = Math.max(0.5, ps.length * 0.5 * 10 ** -d), cue = w.sampleCue.test(t) || re(`${L}${w.U}${R}`).test(near);
          const whole = n0 && n0 <= 1000 ? ps.map(x => x.v * n0 / 100) : null, ints = whole && whole.every((x, k) => Math.abs(x - Math.round(x)) <= Math.max(0.02, 0.5 * 10 ** -ps[k].d * n0 / 100 + 1e-9));
          const kind = Math.abs(sum - 100) <= tol ? 'pass' : multi ? 'multi' : sum >= 88 && sum < 100 - tol && cue ? 'short' : sum > 100 + tol && sum <= 108 && cue ? 'over' : null;
          const label = k => { const before = t.slice(k ? ps[k - 1].i + ps[k - 1].l : 0, ps[k].i), after = t.slice(ps[k].i + ps[k].l, ps[k + 1]?.i ?? t.length); return clean(/\(\s*$/.test(before) ? before.split(/[,;:)]/).pop() : after.split(/[,;.]/)[0].replace(re(`\\s+${w.and}\\s+(?:${w.the}\\s*)?$`, 'iu'), '')) || String(ps[k].v); };
          if (kind) out.push({ type: 'pct', kind, p, s, e, sum: round(sum, 2), parts: ps.map((x, k) => ({ v: x.v, unit: '%', label: label(k) })), counts: ints ? whole.map(Math.round) : null, N: ints ? n0 : null, resid, cue });
        }
        if (!n0) return;
        // "52 women and 40 men"
        const g = re(`${L}(${N})\\s+(?:[\\p{L}-]+\\s+){0,1}?(${w.women}|${w.men})${R}[^.;%]{0,30}?${L}${w.and}\\s+(${N})\\s+(?:[\\p{L}-]+\\s+){0,1}?(${w.women}|${w.men})${R}`, 'iu').exec(t), isW = x => re(`^(?:${w.women})$`, 'iu').test(x);
        if (g && isW(g[2]) !== isW(g[4])) { const a = n(g[1]), b = n(g[3]), sum = a + b; if (sum === n0 || sum >= n0 * 0.7 && sum < n0 && w.wholeSample.test(t) && !resid && !w.third.test(near)) out.push({ type: 'count', kind: sum === n0 ? 'pass' : 'short', soft: sum !== n0, p, s, e, sum, N: n0, parts: [{ v: a, unit: '', label: g[2] }, { v: b, unit: '', label: g[4] }], counts: [a, b], resid: false, cue: true }); }
        // "Bogota (11), Cali (6) and Medellin (4)", or "11 from Bogota, 6 from Cali and 4 from Medellin"
        let cs = [...t.matchAll(/(\p{Lu}[\p{L}.'\- ]{1,38}?)\s*\(\s*(?:n\s*=\s*)?(\d{1,4})\s*\)/gu)].filter(m => !(m[2] >= 1500 && m[2] <= 2099)).map(m => ({ l: clean(m[1].split(andRe).pop()), v: Number(m[2]) }));
        if (cs.length < 3) cs = [...t.matchAll(re(`${L}(${N})\\s+(?:${w.U}\\s+)?${w.from}\\s+(?:${w.the}\\s*)?((?:\\p{Lu}[\\p{L}.'-]+)(?:\\s+(?:de\\s+|del\\s+|la\\s+)*\\p{Lu}[\\p{L}.'-]+){0,3})`, 'gu'))].map(m => ({ l: m[2], v: n(m[1]) }));
        if (cs.length < 3) cs = [...t.matchAll(re(`${L}(${N})\\s+((?:${w.groupWord})[^,;.()%\\d]{0,40}?)(?=\\s*(?:[,;.]|${L}${w.and}${R}|$))`))].map(m => ({ l: clean(m[2]), v: n(m[1]) }));
        if (cs.length >= 3) { const sum = cs.reduce((a, x) => a + x.v, 0); if (sum !== n0 && re(`(?<![\\d.,])${sum}(?![\\d.,]*\\d)`).test(near)) return; const kind = sum === n0 ? 'pass' : multi ? 'multi' : sum < n0 && sum >= n0 * 0.45 && n0 <= 5000 && w.sampleCue.test(near) ? 'short' : sum > n0 && sum <= n0 * 1.1 && w.sampleCue.test(near) ? 'over' : null; if (kind) out.push({ type: 'count', kind, p, s, e, sum, N: n0, parts: cs.map(x => ({ v: x.v, unit: '', label: x.l })), counts: cs.map(x => x.v), resid, cue: true }); }
      });
    }
    return out;
  }

  function countPercent(doc) {
    const out = []; let checked = 0; const weighted = doc.paras.some(p => w.weighted.test(p.text));
    const go = (p, a, b, q, s, len) => { a = n(a); b = n(b); const v = Number(q), d = (q.split('.')[1] || '').length; if (!(b > 1) || a > b || v > 100) return; checked++; const real = a / b * 100, u = 10 ** -d; if (Math.abs(real - v) <= 0.5 * u + 1e-6 || Math.abs(Math.floor(real / u) * u - v) < 1e-6) return; out.push({ p, s, e: s + len, a, b, v, real: round(real, Math.max(1, d)), big: Math.abs(real - v) > Math.max(1.01 * u, 0.15) }); };
    const A = re(`${L}(${N})\\s+${w.outOf}\\s+(?:${w.the}\\s*)?(${N})(?:\\s+[\\p{L}-]+){0,3}\\s*\\(\\s*${PC}\\s*\\)`), B = re(`${PC}\\s*\\(\\s*(${NUM})\\s*(?:\\/|${w.outOf})\\s*(?:${w.the}\\s*)?(${NUM})\\s*\\)`), C = re(`${L}(${NUM})\\s*\\/\\s*(${NUM})\\s*[,;(=]?\\s*\\(?${PC}`), D = re(`(?:^|[.;:]\\s+)${w.ofAll}(${N})\\s+[^.;%()\\d,]{3,50},\\s*(?:${w.only}\\s+)?(${N})\\s*(?:\\p{L}+\\s*){0,3}\\(\\s*${PC}\\s*\\)`);
    for (const p of doc.paras) { if (p.cat === 'notes') continue;
      for (const m of p.text.matchAll(A)) go(p, m[1], m[2], m[3], m.index, m[0].length); for (const m of p.text.matchAll(B)) go(p, m[2], m[3], m[1], m.index, m[0].length); for (const m of p.text.matchAll(C)) go(p, m[1], m[2], m[3], m.index, m[0].length);
      if (!weighted) for (const m of p.text.matchAll(D)) go(p, m[2], m[1], m[3], m.index, m[0].length); }
    return { out, checked };
  }

  function abstractFigures(doc) {
    const abs = doc.by('abstract'); if (!abs.length) return [];
    // an English abstract beside the Spanish one repeats the same figures, so neither counts as the body of the paper
    const end = Math.max(...abs.map(p => p.map.at(-1)?.[1] ?? 0)), body = doc.paras.filter(p => !['abstract', 'keywords', 'front'].includes(p.cat)).map(p => p.text).join(' ') + ' ' + doc.lines.filter(l => l.i > end).map(l => l.t).join(' ');
    if (body.length < 4000) return [];
    const have = new Set([...body.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map(m => Number(m[0].replace(/,/g, ''))).concat([...body.matchAll(re(`${L}${w.NW}${R}`))].map(m => w.toN(m[0])))), out = [];
    for (const p of abs) for (const m of p.text.matchAll(re(`${L}${PC}|${L}(${N})\\s+${FILL}(?:${w.U}|${w.interviewsOnly})${R}|${L}n\\s*=\\s*(${NUM})`))) { const pct = m[1] != null, v = pct ? Number(m[1]) : n(m[2] || m[3]); if (!pct && (v < 10 || v >= 1900 && v <= 2099) || have.has(v) || pct && v % 1 === 0 && [...have].some(h => Math.abs(h - v) < 0.51)) continue; out.push({ p, s: m.index, e: m.index + m[0].length, text: (p.orig || p).text.slice(m.index, m.index + m[0].length).trim(), pct }); }
    return out;
  }

  function sampleTwice(doc, sample) {
    const n0 = sample.main?.n; if (!n0 || n0 < 10 || w.excluded.test(doc.mainText)) return null;
    const P = [re(`(?<!\\p{L})N\\s*=\\s*(${NUM})`, 'gu'), re(`${L}${w.sampleOf}\\s+(${NUM})(?!\\s*(?:%|por ciento|${w.timeWords}))`), re(`${L}${w.verbs}\\s+(?:(?:al|a la|el|la|en el|en la)\\s+\\p{L}+\\s+)?(?:${w.about}\\s+)?(${NUM})\\s+${FILL}(${w.U})${R}`)], seen = [];
    for (const p of doc.prose) if (['abstract', 'methods', 'results', 'conclusion', 'discussion', 'intro'].includes(p.cat)) for (const [s, e] of p.sents) { const t = p.text.slice(s, e); if (w.quoted.test(t) || w.partSample.test(t)) continue; for (const r of P) for (const m of t.matchAll(r)) { const v = n(m[1]); if (v >= 10 && v < 1e6) seen.push({ n: v, p, s: s + m.index, e: s + m.index + m[0].length, cat: p.cat }); } }
    const a = seen.find(x => x.cat === 'abstract' && x.n !== n0) || (seen.find(x => x.cat === 'abstract' && x.n === n0) && null), b = seen.find(x => x.n === n0 && x.cat !== 'abstract');
    if (a && b && a.n / n0 >= 0.5 && a.n / n0 <= 2) return { a, b };
    // the abstract's number won the vote, and the methods give another one
    const c = seen.find(x => x.cat === 'abstract' && x.n === n0), d = seen.find(x => x.cat === 'methods' && x.n !== n0); return c && d && !b && d.n / n0 >= 0.5 && d.n / n0 <= 2 ? { a: c, b: d } : null;
  }
  return {
    findSample: d => { const r = findSample(shadow(d)); return { main: back(r.main), interview: back(r.interview) }; }, splits: (d, s) => splits(shadow(d), s).map(back),
    countPercent: d => { const r = countPercent(shadow(d)); return { ...r, out: r.out.map(back) }; }, abstractFigures: d => abstractFigures(shadow(d)).map(back),
    sampleTwice: (d, s) => { const r = sampleTwice(shadow(d), s); return r && { a: back(r.a), b: back(r.b) }; }
  };
}
