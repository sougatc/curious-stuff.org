// Builds a structured document (sections, paragraphs, references block, front matter) from lines.
import { cleanChars, canonicalText, sha256, simhash64, sentences, uniq, fold, round } from './text.js';
import { appendixHead, markAppendix } from './agree.js';
import { isNoteLine } from './notes.js';

import { W, NO, either } from './lang/words.js';

const DASH = '\\u2013\\u2014\\-';
const STAMP = [
  /^\s*(?:this content )?downloaded (?:from|by|on|at)\b/i, /\ball use subject to\b/i, /^\s*downloaded .*\b(?:jstor|wiley|sage|taylor)/i,
  /^\s*(?:https?:\/\/)?[\w.\-/]+\s+\d{1,2}\/\d{1,2}\/\d{2,4}/i, /^\s*file:\/\//i, /^\s*(?:page|p\.)\s*\d+\s*(?:of|\/)\s*\d+\s*$/i,
  /\b\d{1,2}:\d{2}:\d{2}\b.*\b(?:UTC|GMT|IST)\b/, /^\s*printed (?:on|from|by)\b.*\d{4}/i
];
const CAT = [
  ['abstract', /^(?:abstract|summary|executive summary|a\s?b\s?s\s?t\s?r\s?a\s?c\s?t|r[e\u00e9]sum[e\u00e9]|resumen|resumo|zusammenfassung)$/i],
  ['keywords', /^(?:key\s?-?words?(?: and phrases)?|palabras clave|palavras-chave|schl[u\u00fc]sselw[o\u00f6]rter|mots-cl[e\u00e9]s)$/i],
  ['references', /^(?:references?(?: cited| list)?|reference list|list of references|bibliography|select(?:ed)? bibliography|works cited|literature cited|literature|references and notes|r[e\u00e9]f[e\u00e9]rences|literatur(?:verzeichnis)?|bibliograf[i\u00ed]a|refer[e\u00ea]ncias(?: bibliogr[a\u00e1]ficas)?|referencias(?: bibliogr[a\u00e1]ficas)?)$/i],
  ['notes', /^(?:notes?|endnotes?|footnotes?|end notes)$/i],
  ['funding', /^(?:funding(?: statement| information| sources?| acknowledge?ments?)?|financial (?:support|disclosure)(?: statement)?|sources? of funding|role of the (?:funder|funding source|sponsor)s?|grant support)$/i],
  ['coi', /^(?:(?:declaration|statement|disclosure)s? (?:of|on) (?:(?:conflict(?:s|ing)?|competing)(?: of)? interests?|interests?)|(?:potential )?conflicts? of interests?(?: statement| disclosure| declaration)?|(?:declaration of )?(?:conflicting|competing) interests?(?: statement)?|disclosure(?: statement)?s?|declarations?)$/i],
  ['data', /^(?:data (?:availability|accessibility|access)(?: statement)?|availability of data(?: and materials?)?|data and code availability|supplementary (?:material|materials|information|data)|open data statement)$/i],
  ['ethics', /^(?:ethic(?:s|al)(?: (?:statement|approval|considerations?|clearance|declaration|issues|and consent))*|ethics approval and consent to participate|informed consent(?: statement)?|institutional review board statement|research ethics)$/i],
  ['contrib', /^(?:author(?:s'?|'s)? contributions?(?: statement)?|credit (?:author(?:ship)? )?(?:contribution )?statement|credit roles|contributors?)$/i],
  ['ack', /^(?:acknowledge?ments?)$/i],
  ['bio', /^(?:about the authors?|(?:notes on |author )(?:the )?(?:contributors?|biograph(?:y|ies)|bio|information|details)|author biograph(?:y|ies)|orcid(?: ids?)?|correspondence)$/i],
  ['appendix', /^(?:appendi(?:x|ces)(?:\s+[a-z0-9]{1,3})?(?:\s*[:.].*)?|annex(?:ure)?(?:\s+[a-z0-9]{1,3})?(?:\s*[:.].*)?)$/i],
  ['limitations', /^(?:(?:study |research )?limitations?(?: of (?:the|this) study)?(?: and (?:future|further) (?:research|directions?))?|strengths and limitations)$/i],
  ['conclusion', /^(?:conclusions?|concluding (?:remarks|observations|thoughts|discussion)|summary and conclusions?|conclusions? and .{3,50}|.{3,40} and conclusions?|by way of conclusion|in conclusion|conclusion[:.] .{3,60}|final (?:remarks|considerations)|considera[c\u00e7][o\u00f5]es finais|policy implications)$/i],
  ['discussion', /^(?:(?:general )?discussion|discussions?(?: and .{3,40})?|discussion of (?:the )?(?:results|findings))$/i],
  ['results', /^(?:(?:the |main |key |empirical |research |survey |descriptive |quantitative |qualitative |statistical |interview |study )?(?:results?|findings?)(?:(?: and|[:,]| from| of| in|) .{2,60})?|(?:data |empirical |thematic |statistical )?analysis(?: and .{3,50}| of (?:the )?(?:data|results|findings|interviews|responses))?|data analysis and (?:results|findings|interpretation).*)$/i],
  ['methods', /^(?:(?:the |our |research |study |data |survey |sampling |materials? |empirical )?(?:methods?|methodology|methodologies|methodological (?:approach|framework|note|considerations|reflections))(?:(?: and|[:,]| of|) .{2,60})?|(?:research|study|sampling) (?:design|setting|strategy|site|approach|frame)s?(?:(?: and|[:,]) .{2,50})?|materials? and methods?|data(?:,| and| &) (?:methods?|methodology|sampling|sample|measures|materials|sources|analysis|empirical strategy).{0,40}|data(?: collection| sources?)?|sampl(?:e|ing)(?: and .{2,40})?|participants?(?: and .{2,40})?|empirical strategy|study area(?: and .{2,40})?|experimental design|fieldwork.{0,40})$/i],
  ['lit', /^(?:(?:review of (?:the )?(?:related )?)?literature(?: review)?|related (?:work|literature)|(?:theoretical|conceptual|analytical) (?:framework|background|approach|perspectives?|considerations)(?: and .{2,40})?|theory(?: and .{2,40})?|literature review and .{2,40}|state of the art|previous (?:studies|research))$/i],
  ['intro', /^(?:introduction(?:[:.] .{2,70})?|introduction and .{2,50}|background(?: and .{2,40})?|introducci[o\u00f3]n|introdu[c\u00e7][a\u00e3]o|einleitung)$/i]
];
const RUNIN = [
  ['abstract', /^(?:abstract|summary)\s*[:.\u2013\u2014-]\s*(?=\S)/i], ['keywords', /^key\s?-?words?(?: and phrases)?\s*[:.\u2013\u2014-]\s*(?=\S)/i],
  ['funding', /^(?:funding(?: statement| information)?|financial support)\s*[:.\u2013\u2014-]\s*(?=\S)/i],
  ['coi', /^(?:(?:declaration of )?(?:conflicts? of interests?|conflicting interests?|competing interests?)|disclosure statement|declaration of interests?)\s*[:.\u2013\u2014-]\s*(?=\S)/i],
  ['data', /^(?:data availability(?: statement)?|data accessibility|availability of data(?: and materials?)?)\s*[:.\u2013\u2014-]\s*(?=\S)/i],
  ['ethics', /^(?:ethics(?: statement| approval)?|ethical approval|informed consent)\s*[:.\u2013\u2014-]\s*(?=\S)/i],
  ['contrib', /^(?:author contributions?|credit (?:author(?:ship)? )?(?:contribution )?statement)\s*[:.\u2013\u2014-]\s*(?=\S)/i],
  ['ack', /^acknowledge?ments?\s*[:.\u2013\u2014-]\s*(?=\S)/i]
];
const BARE = /^(Funding|Data availability|Competing interests|Conflicts? of interest|Ethic(?:s|al) approval|Informed consent|Author contributions|Acknowledge?ments)\s+(?=(?:The|This|These|No|Not|None|All|We|I|My|Author|Our|Open|Data|In|Approval|[A-Z]\.\s?[A-Z]\.?)\b)/;
const BARECAT = s => /^F/.test(s) ? 'funding' : /^D/.test(s) ? 'data' : /^Co/.test(s) ? 'coi' : /^Au/.test(s) ? 'contrib' : /^Ac/.test(s) ? 'ack' : 'ethics';
const NUMBERING = /^(?:(?:section|chapter|part)\s+)?(?:(\d{1,2}(?:\.\d{1,2}){0,3})\.?|([IVX]{1,5})\.|([A-H])\.)\s+(?=\S)/;
export const BACK = new Set(['references', 'notes', 'funding', 'coi', 'data', 'ethics', 'contrib', 'ack', 'bio', 'appendix']);

const headCat = (s) => {
  const t = s.replace(/^#+\s*/, '').replace(NUMBERING, '').replace(/\[\^[^\]]*\]/g, '').replace(/[\s:.]+$/, '').trim();
  if (!t || t.length > 90) return null;
  const spaced = /^(?:[A-Z]\s){4,}[A-Z]$/.test(t) ? t.replace(/\s/g, '') : t;
  for (const [c, re] of W('CAT', []).concat(CAT)) if (re.test(spaced)) return c;
  return appendixHead(t) ? 'appendix' : null;
};

// ---------- furniture: running heads, page numbers, download stamps ----------
function stripFurniture(pages) {
  const key = t => t.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().replace(/^# | #$/g, '').trim();
  const count = new Map(), edges = pages.map(p => {
    if (!p.lines.length) return { set: new Set() };
    const ys = [...p.lines].sort((a, b) => b.y - a.y), set = new Set([...ys.slice(0, 3), ...ys.slice(-4)]);
    for (const k of new Set([...set].map(l => key(l.t)))) count.set(k, (count.get(k) || 0) + 1);
    return { set };
  });
  const need = Math.max(2, Math.ceil(pages.length * 0.28)), labels = [], stamps = [];
  const out = pages.map((p, i) => {
    const cand = [];
    const lines = p.lines.filter(l => {
      if (STAMP.some(r => r.test(l.t))) { stamps.push(l.t); return false; }
      if (!edges[i].set.has(l)) return true;
      const t = l.t.replace(/[|\u2022\u00b7]/g, ' ').trim();
      if (/^[\u2013\u2014\-\s]*\d{1,4}[\u2013\u2014\-\s]*$/.test(t) || /^[ivxl]{1,6}$/.test(t)) { cand.push(Number(t.replace(/\D/g, ''))); return false; }
      if (pages.length > 1 && l.t.length <= 140 && count.get(key(l.t)) >= need && !isNoteLine(l.t, l, p.lines)) {
        for (const m of l.t.matchAll(/(?:^|\s)(\d{1,4})(?=\s|$)/g)) cand.push(Number(m[1]));
        return false;
      }
      return true;
    });
    labels.push(cand);
    return { ...p, lines };
  });
  const off = new Map();
  labels.forEach((c, i) => { for (const n of new Set(c)) off.set(n - i - 1, (off.get(n - i - 1) || 0) + 1); });
  const best = [...off].sort((a, b) => b[1] - a[1] || Math.abs(a[0]) - Math.abs(b[0]))[0];
  const offset = best && best[1] >= Math.max(2, pages.length * 0.5) ? best[0] : 0;
  return { pages: out, offset, stamps };
}

function joinLines(lines) { // returns { text, map: [[start, lineIndex]] }
  let t = ''; const map = [];
  lines.forEach((l, i) => {
    let s = l.t;
    if (t) {
      if (/[A-Za-z]-$/.test(t) && /^[a-z]/.test(s) || W('CAT', null) && /\p{L}-$/u.test(t) && /^\p{Ll}/u.test(s)) t = t.slice(0, -1);
      else if (/(?:https?:\/\/|doi\.org\/|\b10\.\d{4,9}\/|www\.)\S*$/i.test(t) && !/[.,;)\]]$/.test(t) && !/^(?:accessed|retrieved|last|and|or|in|on|the|archived|\(|\[|[A-Z][a-z]+[ ,])/.test(s)) { /* wrapped link: no space */ }
      else if (/(?:https?:\/\/|doi\.org\/|\b10\.\d{4,9}\/)\S*[./]$/i.test(t) && /^[a-z0-9][\w./%-]*[\d/.]/.test(s) && !/^(?:19|20)\d\d\b/.test(s)) { /* wrapped after a dot or slash */ }
      else if (/[A-Za-z]-$/.test(t) || /[\u2013\u2014/]$/.test(t)) { /* keep the hyphen or dash, no space */ }
      else t += ' ';
    }
    map.push([t.length, i]); t += s;
  });
  return { text: t, map };
}

export function buildDocument(input) {
  // input: { kind: 'pdf'|'text', pages: [{ n, lines, columns }], rawText? }
  let pages = input.pages.map(p => ({ ...p, lines: p.lines.map(l => ({ ...l, t: cleanChars(l.t).replace(/\s+/g, ' ').trim() })).filter(l => l.t) }));
  const rawFront = pages.slice(0, 3).flatMap(p => p.lines.map(l => l.t)).join('\n'), rawAll = pages.map(p => p.lines.map(l => l.t).join('\n')).join('\n');
  // a publisher's cover sheet is not part of the paper
  let cover = 0; const COVER = /\b(?:early journal content|to cite this article|how to cite|cite this (?:article|paper)|powered by tcpdf|downloaded (?:at|from|by|on)|this content downloaded|terms (?:of|and conditions of) use|jstor is a not-for-profit|recommended citation|view the article online)\b/i;
  if (input.kind === 'pdf') while (cover < Math.min(3, pages.length - 2)) { const t = pages[cover].lines.map(l => l.t).join(' '); const prose = pages[cover].lines.filter(l => l.t.length > 60 && /^[\p{L}"'(].*\p{Ll}{3}/u.test(l.t)).length; if (t && (COVER.test(t) || (cover && t.length < 700) || (!cover && t.length < 300 && pages.slice(1, 3).some(p => /jstor.{0,3} terms and conditions/i.test(p.lines.map(l => l.t).join(' '))))) && t.length < 2600 && (prose < 14 || /jstor.{0,3} terms and conditions/i.test(t)) && !/^(?:abstract|introduction)\b/im.test(pages[cover].lines.map(l => l.t).join('\n'))) cover++; else break; }
  const coverLines = pages.slice(0, cover).flatMap(p => p.lines), coverText = coverLines.map(l => l.t), stated = readCover(coverLines);
  pages = pages.map((p, i) => ({ ...p, lines: i < cover ? [] : p.lines.filter(l => !l.side) }));
  const firstPage = pages.find(p => p.lines.length)?.n || 1;
  const furn = input.kind === 'pdf' ? stripFurniture(pages) : { pages, offset: 0, stamps: [] };
  pages = furn.pages;
  const lines = pages.flatMap(p => p.lines);
  lines.forEach((l, i) => { l.i = i; });
  if (!lines.length) return { kind: input.kind, lines, chars: 0, charsPerPage: 0 };
  const isPdf = input.kind === 'pdf';

  const mode = (arr, f, w) => { const m = new Map(); for (const a of arr) { const k = f(a); m.set(k, (m.get(k) || 0) + w(a)); } return [...m].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const bodySize = isPdf ? Number(mode(lines, l => l.size.toFixed(1), l => l.t.length) || 10) : 10;
  const bodyFont = isPdf ? mode(lines.filter(l => Math.abs(l.size - bodySize) < 0.3), l => l.font, l => l.t.length) : null;

  // line geometry
  const key = l => l.page + ':' + l.col;
  const margins = new Map();
  if (isPdf) {
    const by = new Map();
    for (const l of lines) { if (!by.has(key(l))) by.set(key(l), []); by.get(key(l)).push(l); }
    for (const [k, v] of by) {
      const left = new Map(); for (const l of v) { const x = Math.round(l.x); left.set(x, (left.get(x) || 0) + 1); }
      const xs = [...left].sort((a, b) => a[0] - b[0]); let lm = xs[0][0];
      for (const [x, n] of xs) if (n + (left.get(x + 1) || 0) >= Math.max(2, v.length * 0.12)) { lm = x; break; }
      const rights = v.map(l => l.x2).sort((a, b) => a - b), rm = rights[Math.floor(rights.length * 0.85)];
      const pitch = []; for (let i = 1; i < v.length; i++) { const d = v[i - 1].y - v[i].y; if (d > 2 && d < 40) pitch.push(round(d, 1)); }
      pitch.sort((a, b) => a - b);
      margins.set(k, { lm, rm, pitch: pitch[Math.floor(pitch.length / 2)] || 12 });
    }
    lines.forEach((l, i) => {
      const p = lines[i - 1], m = margins.get(key(l));
      l.m = m; l.top = !p || key(p) !== key(l);
      l.gap = l.top ? 99 : (p.y - l.y) / m.pitch;
      l.indent = l.x - m.lm;
    });
  } else lines.forEach(l => { l.gap = l.blankBefore ? 3 : 1; l.indent = 0; l.top = false; });

  // ---------- headings ----------
  const firstBig = isPdf ? Math.max(...lines.filter(l => l.page <= firstPage + 1 && l.t.length > 8 && !/^\W*$/.test(l.t)).map(l => l.size), 0) : 0;
  for (const l of lines) {
    const words = l.t.split(/\s+/).length, short = l.t.length <= 95 && words <= 14, cat = short ? headCat(l.t) : null;
    const numbered = NUMBERING.exec(l.t), big = isPdf && l.size > bodySize * 1.07, odd = isPdf && l.pure && l.font !== bodyFont && l.size >= bodySize * 0.95;
    const caps = /[A-Z]{4}/.test(l.t) && l.t === l.t.toUpperCase(), air = l.gap > 1.25, md = /^#{1,4}\s+\S/.test(l.t);
    const notRow = l.cells <= 2 && !/\d\s+\d+(?:\.\d+)?%?\s*$/.test(l.t);
    if (!short || (isPdf && l.size > bodySize * 1.5 && l.page <= firstPage && !cat)) continue;
    if (!cat && isPdf && l.size < bodySize * 0.93) continue;
    if (!cat && numbered && (Number(numbered[1]?.split('.')[0]) > 14 || /\(\d{4}\)|,\s*\d{4}\b|\b(?:ILR|AIR|SCC|ibid|supra|op\. cit|Quran|Consti)\b/i.test(l.t))) continue;
    if (cat) {
      const plain = l.t.replace(/^#+\s*/, '').replace(NUMBERING, '').replace(/[\s:.]+$/, '');
      const one = plain.split(/\s+/).length <= 3;
      const risky = /^(?:data|sample|sampling|analysis|notes?|summary|literature|participants?|contributors?|background|methods?|discussion|results|findings)\b/i.test(plain) || W('risky', NO).test(plain);
      const startsUp = /^[A-Z\u00c0-\u00de]/.test(plain);
      if (startsUp && ((one && (!risky || air || big || odd || numbered || caps || md)) || numbered || big || odd || caps || md || (!isPdf && l.gap > 1 && !/[.,;]$/.test(l.t)))) { l.head = cat; l.level = big ? 1 : 2; }
    } else if (!/[.;,]$/.test(l.t) && /^(?:#+\s*)?(?:[\dIVXA-H.]+\s+)?["']?[A-Z\u00c0-\u00de]/.test(l.t) && notRow && !/^(?:table|figure|fig\.|source|note|box|chart|map)\b/i.test(l.t) && !/\b(?:https?:|doi|@|\u00a9)/i.test(l.t)) {
      if (md || (numbered && (!isPdf || big || odd || air) && words >= 2 && !/^\d{1,2}\.?\s+[A-Z][a-z]+\s+\d{4}/.test(l.t)) || (isPdf && air && (big || (odd && words <= 12)) && words >= 1 && l.t.length > 3)) { l.head = 'other'; l.num = numbered?.[1] || null; }
    }
    if (l.head) l.num = numbered?.[1] || l.num || null;
  }
  if (W('CAT', null)) { const res = lines.findLast(l => l.head === 'results' && W('resultsHead', NO).test(l.t)); let inM = false; if (res) for (const l of lines.slice(0, res.i)) if (l.head) { if (l.head === 'results' && !W('resultsHead', NO).test(l.t)) l.head = 'methods'; if (l.head === 'methods') inM = true; else if (l.head !== 'other') inM = false; else if (inM) l.head = 'methods'; } }
  // the reference list is the last block headed "References" that is followed by dated lines
  const dated = l => /\b(?:1[5-9]|20)\d{2}[a-z]?\b|\bn\.d\.|forthcoming/i.test(l.t);
  const refHeads = lines.filter(l => l.head === 'references' && lines.slice(l.i + 1, l.i + 13).filter(dated).length >= 2);
  const refHead = refHeads[refHeads.length - 1] || null;
  for (const l of lines) if (l.head === 'references' && l !== refHead) l.head = null;
  if (refHead) for (const l of lines) if (l.i > refHead.i && l.head && !BACK.has(l.head)) {
    // inside a bibliography only back-matter headings or sub-headings are real
    l.head = l.head === 'other' && l.gap > 1.6 && lines.slice(l.i + 1, l.i + 9).filter(dated).length < 2 && lines.slice(l.i + 1, l.i + 7).some(x => x.t.length > 50) && /^(?:#|\d|appendix|annex)/i.test(l.t) ? 'appendix' : null;
    if (!l.head) l.subhead = l.t.length < 40 && !dated(l);
  }

  markAppendix(lines, refHead);

  // ---------- sections and paragraphs ----------
  const sections = []; let sec = { cat: 'front', title: '', num: null, size: 0, paras: [], start: 0 }; sections.push(sec);
  let body = null, small = null;
  const close = w => { const p = w === 'b' ? body : small; if (p && p.lines.length) { const j = joinLines(p.lines); sec.paras.push({ text: j.text, map: j.map.map(([s, k]) => [s, p.lines[k].i]), small: w === 's', first: p.lines[0].i }); } if (w === 'b') body = null; else small = null; };
  const open = (cat, l, title) => {
    close('b'); close('s');
    let c = cat, parent = sec;
    if (cat === 'other') {
      const sub = l.num && l.num.includes('.') ? sections.findLast(s => s.num && l.num.startsWith(s.num.split('.')[0] + '.') && !s.num.includes('.')) : null;
      if (sub) c = sub.cat === 'front' ? 'other' : sub.cat;
      else if (!l.num && isPdf && parent.size && l.size < parent.size - 0.4 && !BACK.has(parent.cat) && parent.cat !== 'front' && parent.cat !== 'abstract') c = parent.cat;
      if (c === 'abstract' || c === 'keywords') c = 'other';
    }
    const top = c === cat || cat !== 'other';
    sec = { cat: c, title, num: l.num, size: top ? l.size || 0 : parent.size, paras: [], start: l.i }; sections.push(sec);
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], p = lines[i - 1];
    if (l.head) { // merge a heading that wraps
      let title = l.t.replace(/^#+\s*/, '');
      if (l.head === 'other' && isPdf && lines[i + 1]?.head === 'other' && !lines[i + 1].num && lines[i + 1].gap < 1.5 && lines[i + 1].font === l.font) { title += ' ' + lines[i + 1].t; lines[i + 1].head = null; lines[i + 1].skip = true; }
      open(l.head, l, title); continue;
    }
    if (l.skip) continue;
    if (sec.cat !== 'references') {
      const r = W('RUNIN', []).concat(RUNIN).find(([, re]) => re.test(l.t));
      const bare = !r && isPdf && (l.gap > 1.2 || l.top || BACK.has(sec.cat)) && BARE.exec(l.t);
      if (bare) { open(BARECAT(bare[1]), l, bare[1]); l.t = l.t.slice(bare[0].length); body = { lines: [l] }; continue; }
      if (r && (l.gap > 1.2 || l.indent > 3 || l.top || !isPdf || l.page === 1 || BACK.has(sec.cat) || sec.cat === 'abstract')) {
        open(r[0], l, l.t.match(r[1])[0].replace(/[\s:.\u2013\u2014-]+$/, ''));
        l.t = l.t.replace(r[1], ''); body = { lines: [l] }; continue;
      }
    }
    if (sec.cat === 'keywords' && body && (l.gap > 1.35 || l.size > (p?.size || 0) + 0.8)) { open('other', { ...l, num: null, size: 0 }, ''); sec.cat = 'front2'; }
    const isSmall = isPdf && l.size < bodySize * 0.93 && !['front', 'abstract', 'references', 'keywords', 'front2'].includes(sec.cat) && !BACK.has(sec.cat);
    const cur = isSmall ? small : body, prev = cur ? cur.lines[cur.lines.length - 1] : null;
    let brk = !cur;
    if (prev) {
      if (!isPdf) brk = l.blankBefore || sec.cat === 'references';
      else if (key(prev) !== key(l)) brk = l.indent > 7 && l.indent < 60 || (/[.!?]["')\]]*$/.test(prev.t) && prev.x2 < prev.m.rm - 0.18 * (prev.m.rm - prev.m.lm));
      else {
        const g = (prev.y - l.y) / l.m.pitch;
        brk = g > 1.42 && !(l.i !== prev.i + 1) || (l.indent > 7 && l.indent < 60 && Math.abs(prev.indent) < 4 && !(l.cells > 1)) || (/[.!?:]["')\]]*$/.test(prev.t) && prev.x2 < prev.m.rm - 0.2 * (prev.m.rm - prev.m.lm)) || /^[\u2022\u25cf\u25aa\u2023]/.test(l.t) || (l.cells > 2 !== prev.cells > 2);
        if (isSmall && /^\[\^/.test(l.t)) brk = true;
      }
    }
    if (brk) close(isSmall ? 's' : 'b');
    if (isSmall) (small ||= { lines: [] }).lines.push(l); else (body ||= { lines: [] }).lines.push(l);
  }
  close('b'); close('s');

  const doc = { kind: input.kind, scan: !!input.ocr, lines, sections, pages, bodySize, offset: furn.offset, stamps: furn.stamps.length, rawFront, raw: input.pages };
  doc.pageOf = (para, idx) => { if (!isPdf && !input.paged) return null; let k = para.map[0]?.[1]; for (const [s, li] of para.map) { if (s <= idx) k = li; else break; } return lines[k]?.page ?? null; };
  doc.label = n => n == null ? null : n + doc.offset;
  doc.refSection = sections.findLast(s => s.cat === 'references') || null;
  const cut = doc.refSection ? sections.indexOf(doc.refSection) : sections.length;
  // flat list of paragraphs with their section
  doc.paras = sections.flatMap((s, si) => s.cat === 'references' ? [] : s.paras.map(p => Object.assign(p, { cat: s.cat, sec: si, after: si > cut })));
  // the title block: everything before the first real section, or before the first full paragraph
  const real = sections.findIndex(s => ['abstract', 'keywords', 'intro', 'methods'].includes(s.cat)), cap = real > 0 && (lines[sections[real].start]?.page ?? 1) <= firstPage + 1 ? real : -1;
  for (const p of doc.paras) { if (cap > 0 ? p.sec >= cap : p.text.length > 380) break; if (lines[p.first].page > firstPage) break; p.cat = 'front'; }
  for (const p of doc.paras) if (!p.after && lines[p.first].page <= firstPage + 1 && !['front', 'abstract'].includes(p.cat) && /[\w.]+@[\w-]+\.\w/.test(p.text) && /\b(?:universit|institut|department|college|school|faculty)/i.test(p.text) || W('CAT', null) && /[\w.]+@[\w-]+\.\w/.test(p.text) && !p.after && lines[p.first].page <= firstPage + 1 && !['front', 'abstract'].includes(p.cat) && /(?<!\p{L})(?:universidad|instituto|facultad|departamento|escuela)/iu.test(p.text)) p.cat = 'front';
  for (const p of doc.paras) p.sents = sentences(p.text);
  doc.mainText = doc.paras.map(p => p.text).join('\n');
  doc.by = (...cats) => doc.paras.filter(p => cats.includes(p.cat));
  doc.has = c => sections.some(s => s.cat === c && s.paras.some(p => p.text.length > 20));
  // argument text: everything that is the authors' own prose
  doc.prose = doc.paras.filter(p => !BACK.has(p.cat) && p.cat !== 'keywords' && p.cat !== 'front' && !p.small);
  const mi = sections.findIndex(s => s.cat === 'methods');
  const res = doc.paras.filter(p => p.cat === 'results');
  doc.findings = res.length ? doc.paras.filter(p => ['results', 'discussion'].includes(p.cat) || (p.cat === 'other' && p.sec > sections.findIndex(s => s.cat === 'results'))) : mi >= 0 ? doc.paras.filter(p => p.sec > mi && ['other', 'discussion'].includes(p.cat) && !p.after) : [];
  doc.findingsExplicit = res.length > 0;
  doc.closing = doc.by('conclusion');
  if (!doc.closing.length) { const t = doc.prose.filter(p => !p.after); doc.closing = t.slice(-2); }

  doc.firstPage = firstPage; front(doc, rawFront, rawAll, isPdf, firstBig);
  if (stated) { doc.title = stated.title; if (stated.authors.length) doc.authors = stated.authors; doc.journal = stated.journal; doc.year = doc.yearPrinted = stated.year; }
  // an older paper: dated on its cover sheet, or in a masthead when nothing later is mentioned anywhere
  const mast = lines.slice(0, 14).map(l => l.t).join('\n').match(/\b(?:vol(?:ume)?|no|january|february|march|april|may|june|july|august|september|october|november|december)\b[^\n]{0,50}\b(1[6-9]\d\d)\b/i);
  const printed = stated?.year || (mast && Number(mast[1]) < OLD && !lines.some(l => /\b(?:19[89]\d|20[0-4]\d)\b/.test(l.t)) ? Number(mast[1]) : null);
  if (printed && !stated) doc.year = doc.yearPrinted = printed;
  doc.old = printed ? (printed < OLD ? { year: printed } : null) : coverText.some(t => /early journal content/i.test(t)) ? { year: null } : null;
  // old journals set the title in capitals, in the same size as the text, so it ends at the first line with small letters
  if (doc.old && !stated) {
    const head = lines.slice(0, 30).filter(l => l.page === firstPage), caps = t => /\p{Lu}{3}/u.test(t) && !/\p{Ll}{2}/u.test(t), by = /^by\b\s*/i, mast = /\b(?:vol|no|series|journal|review|january|february|march|april|may|june|july|august|september|october|november|december)\b|\d{4}/i;
    const at = head.findIndex(l => caps(l.t) && !by.test(l.t) && !mast.test(l.t) && (!/\p{Ll}/u.test(doc.title) || !doc.title || doc.title === 'Untitled paper' || doc.title.startsWith(l.t.trim())));
    if (at >= 0) {
      let e = at; while (e < head.length && e < at + 6 && caps(head[e].t) && !by.test(head[e].t)) e++;
      const t = head.slice(at, e).map(l => l.t).join(' ').replace(/\s+/g, ' ').replace(/(\p{L}{3})\d$/u, '$1').trim(), n = head[e] && by.test(head[e].t) ? head[e].t.replace(by, '').replace(/[.,]$/, '').trim() : '';
      if (t.length > 7 && (doc.title === 'Untitled paper' || doc.title.length > t.length + 30)) doc.title = t;
      if (n.length > 4 && n.length < 50) doc.authors = [n];
    }
    doc.authors = doc.authors.filter(n => !doc.title.toLowerCase().includes(n.toLowerCase()));
  }
  // ---------- hashes ----------
  const struct = pages.map(p => p.lines.map(l => (l.head ? '#' + l.head + ' ' : '') + l.t).join('\n')).join('\f');
  doc.canonical = canonicalText(pages.map(p => p.lines.map(l => l.t).join('\n')).join('\n').replace(/\[\^[^\]]*\]/g, ''));
  doc.canonical_text_sha256 = sha256(doc.canonical);
  doc.layout_sha256 = sha256(struct + '|' + doc.offset);
  doc.simhash = simhash64(doc.canonical);
  doc.chars = doc.canonical.length; doc.pageCount = isPdf ? pages.length : null;
  doc.charsPerPage = isPdf ? Math.round(rawAll.length / Math.max(1, pages.length)) : null;
  return doc;
}

const OLD = 1980; // funding, interest, ethics and data statements were not usual before this, and DOIs did not exist
// a JSTOR cover sheet states the title, the authors, the journal and the year
function readCover(all) {
  if (!/jstor/i.test(all.map(l => l.t).join(' '))) return null;
  const C = all.filter(l => !/^j?stor$/i.test(l.t.trim())), L = C.map(l => l.t);
  for (let k = 1; k < Math.min(L.length, 24); k++) {
    if (!/^source:/i.test(L[k]) && !/,\s*(?:vol(?:ume)?|no)\.?\s*\d/i.test(L[k])) continue;
    const src = L.slice(k, k + 4).join(' ').replace(/^source:\s*/i, ''), m = /^(.{3,140}?)\s*,\s*(?:[^()]{0,60}?\b)?(?:vol(?:ume)?|no)\.?\s*\d[^()]{0,40}\((?:[^()]{0,40}?\b)?(1[6-9]\d\d|20[0-4]\d)\)[^()\w]{0,4}(?:pp?\.\s*)?\w*\d/i.exec(src); if (!m) return null;
    let a = L.slice(0, k).findIndex(t => /^author\(s\):/i.test(t)), from = 0; const named = a >= 0;
    if (named) { from = a; while (from > 0 && Math.abs((C[from - 1].size || 0) - (C[a].size || 0)) < 0.5) from--; } else a = Math.max(1, k - 1);
    const names = named || k > 1 ? L.slice(a, k).join(' ').replace(/^author\(s\):\s*/i, '') : '', title = L.slice(from, a).join(' ').replace(/\s+/g, ' ').trim();
    if (title.length < 4 || title.length > 300) return null;
    return { title, authors: names.split(/\s*(?:;|,(?!\s*(?:Jr|Sr|II))|\band\b|&)\s*/).map(s => s.trim()).filter(s => s.length > 3 && s.length < 60), journal: m[0].replace(/[,.\s]*(?:pp?\.\s*)?\w*\d$/i, '').replace(/\s+/g, ' ').slice(0, 130), year: Number(m[2]) };
  }
  return null;
}

function front(doc, rawFront, rawAll, isPdf, firstBig) {
  // the reference list is about other works: nothing in it may be read as this paper's own journal, DOI or year
  const rs = doc.refSection, listed = rs ? rs.paras.map(p => p.text).join(' ').toLowerCase().replace(/\s+/g, '') : '', full = rawFront;
  if (rs?.title && rs.title.length > 3) { const i = rawFront.split('\n').findIndex(t => t.replace(/^[#\s\d.]+/, '').trim().toLowerCase() === rs.title.replace(/^[#\s\d.]+/, '').trim().toLowerCase()); if (i > 0) rawFront = rawFront.split('\n').slice(0, i).join('\n'); }
  const { lines } = doc, one = lines.filter(l => l.page === doc.firstPage || !isPdf);
  let title = '';
  if (isPdf) {
    const upTo = one.findIndex(l => l.head && l.head !== 'other'), zone = (upTo > 0 ? one.slice(0, upTo) : one.slice(0, 40)).filter(l => !/^(?:https?:|doi|issn|www\.|vol|research article|original (?:article|research)|article(?: in press)?|open access|review)\b/i.test(l.t) && !W('kicker', NO).test(l.t));
    const sizes = uniq(zone.filter(l => l.t.length > 6 && /[a-z]/i.test(l.t)).map(l => l.size)).sort((a, b) => b - a);
    for (const sz of sizes) {
      const run = []; for (const l of zone) { if (Math.abs(l.size - sz) < 0.6 && !(doc.scan && run.length)) run.push(l); else if (run.length && l.t.length > 2) break; }
      // on a scan the measured letter sizes wobble, so a long first line goes on into the next one when that sits closer than the line after it
      if (doc.scan && run.length) for (let k = zone.indexOf(run[run.length - 1]); run.length < 4;) { const u = zone[k], v = zone[k + 1]; if (!v) break; const gap = u.y - v.y, w = zone.slice(k + 2).find(q => v.y - q.y > gap * 0.5); if (!w || u.x2 - u.x < 0.6 * (u.pw || 595) || gap <= 0 || gap > 0.82 * (v.y - w.y) || gap > 2.2 * u.size) break; run.push(v); k++; }
      const t = run.map(l => l.t).join(' ').replace(/\[\^[^\]]*\]/g, '');
      if (t.split(/\s+/).length >= 3) { title = t; doc.titleEnd = run[run.length - 1].i; break; }
    }
  } else { const l = one.find(x => x.t.replace(/^#+\s*/, '').length > 5); title = (l?.t || '').replace(/^#+\s*/, ''); doc.titleEnd = l?.i ?? 0; }
  doc.title = title.replace(/\s+/g, ' ').replace(/\s*[*\u2020]+$/, '').slice(0, 300) || 'Untitled paper';
  const stop = lines.findIndex(l => l.i > doc.titleEnd && ((l.head && l.head !== 'other') || (l.head && l.i > doc.titleEnd + 12) || W('RUNIN', []).concat(RUNIN).some(([, re]) => re.test(l.t))));
  const between = lines.slice(doc.titleEnd + 1, stop > 0 ? Math.min(stop, doc.titleEnd + 26) : doc.titleEnd + 8);
  const INST = /\b(?:universit|institut|college|school|department|dept|centre|center|faculty|academy|laborator|email|e-mail|@|https?:|received|accepted|published|volume|vol\.|(?:issue|journal|abstract|corresponding|orcid|keywords|doi|working paper|draft|version|invented|sample(?! author)|editors?|article)\b)/i;
  const NAME = /^(?:(?:Dr|Prof|Mr|Ms|Mrs)\.?\s+)?[\p{Lu}\p{Lo}][\p{L}\p{M}'\u2019.-]*(?:\s+(?:(?:de|van|von|der|den|di|da|la|bin|ibn|al|el|dos|del)\s+)*[\p{Lu}\p{Lo}][\p{L}\p{M}'\u2019.-]*){1,4}$/u;
  const INST2 = /विश्वविद्यालय|संस्थान|महाविद्यालय|विभाग|सारांश|ανεπιστ|τμήμα/i; // university, institute, department, abstract in Hindi and Greek
  const names = [];
  const join2 = []; for (const l of between) { const q = join2[join2.length - 1]; if (q && /(?:,|\band|&|\band \p{Lu}\p{L}+|, \p{Lu}\p{L}+)$/u.test(q.t) && !INST.test(l.t) && /^\p{Lu}/u.test(l.t) && l.t.length < 80) q.t += ' ' + l.t; else join2.push({ t: l.t }); }
  for (const l of join2) {
    if (INST.test(l.t) || INST2.test(l.t) || W('INST', NO).test(l.t) || l.t.length > 220) { if (names.length) break; continue; }
    const parts = l.t.replace(/^by\s+/i, '').replace(/\[\^[^\]]*\]/g, ' ').replace(/\s\*\s*(?=,|$)/g, '').replace(/(\p{Ll})[\d*\u2020\u2021,]+(?=\s|,|$)/gu, '$1,').replace(/[*\u2020\u2021\u00a7\d]/g, ' ').split(W('nameSplit', /\s*(?:,|;|&|\band\b|\u00b7|\||\u2022)\s*/)).map(s => s.trim()).filter(s => s && !/^(?:M\.? ?A|B\.? ?A|M\.? ?Sc|B\.? ?Sc|M\.? ?Phil|Ph\.? ?D|D\.? ?Phil|D\.? ?Litt|LL\.? ?[BMD]|M\.? ?D|F\.? ?R\.? ?S|I\.? ?C\.? ?S|C\.? ?I\.? ?E|Esq|Jr|Sr)\.?$/.test(s));
    const ok = parts.filter(s => NAME.test(s));
    if (ok.length && ok.length >= parts.length * 0.6) names.push(...ok); else if (names.length) break;
  }
  doc.authors = uniq(names).slice(0, 30);
  const frontText = one.slice(0, stop > 0 ? Math.max(stop + 1, 1) : doc.kind === 'pdf' ? 20 : 6).map(l => l.t).join('\n') + '\n' + doc.paras.filter(p => ['bio'].includes(p.cat)).map(p => p.text).join('\n') + (doc.kind === 'pdf' && lines.some(l => l.page > 1) ? '\n' + one.slice(-14).filter(l => !doc.refSection?.lines?.includes?.(l)).map(l => l.t).join('\n') : '');
  const aff = []; const AFF = /((?:(?:[A-Z\u00c0-\u00de][\p{L}&.'-]*|of|for|and|the|in|de|&)[ ]+){0,7}(?:University|Institute|College|School|Academy|Universit(?:y|\u00e4t|\u00e9|ad|ade)|Universidade|Universidad|Centre|Center)(?:[ ]+(?:of|for|and|the|in|&|de|do|da|[A-Z\u00c0-\u00de][\p{L}&.'-]*)){0,7})/gu;
  for (const m of frontText.matchAll(W('AFF', AFF))) { const s = m[1].replace(/\s+/g, ' ').replace(/^(?:(?:of|for|and|the|in|de|&)\s+)+|(?:\s+(?:of|for|and|the|in|&|de))+$/gi, '').trim(); if (s.split(' ').length >= 2 && !/^(?:School|College|University|Institute|Center|Centre)\b.{0,3}$/.test(s)) aff.push(s); }
  doc.affiliations = uniq(aff.filter(a => !/\bPress\b/.test(a) && !doc.title.includes(a))).slice(0, 8);
  let d = rawFront.match(/\b10\.\d{4,9}\/[^\s"<>,;]+/); for (const x of rawFront.matchAll(/\b10\.\d{4,9}\/[^\s"<>,;]+/g)) if (d && x[0].toLowerCase().startsWith(d[0].toLowerCase().replace(/[.)]+$/, '')) && x[0].length > d[0].length) d = x;
  // the DOI of a dataset or of supporting files is not the paper's own DOI
  if (d && /^10\.(?:5281|17605|7910|34894|5061|6084|17632|3886|5255|15468|18710|25384)\//.test(d[0]) && /\b(?:data|dataset|code|codebook|guide|materials?|files|replication|deposited|available|transcripts?|questionnaire)\b/i.test(rawFront.slice(Math.max(0, rawFront.indexOf(d[0]) - 220), rawFront.indexOf(d[0])))) d = [...rawFront.matchAll(/\b10\.\d{4,9}\/[^\s"<>,;]+/g)].find(x => !/^10\.(?:5281|17605|7910|34894|5061|6084|17632|3886|5255|15468|18710|25384)\//.test(x[0])) || null;
  const sp = !d ? null : rawFront.match(/\b10\.\d{4,9}\/\S*[./]\s\d{3,}\b/);
  const wrapped = sp && /\n/.test(sp[0]); // a line break is layout, not a printing error
  doc.doiPrinted = wrapped ? sp[0].replace(/\s/g, '') : sp ? sp[0] : d ? d[0].replace(/[.)\]]+$/, '') : null;
  doc.doi = doc.doiPrinted ? doc.doiPrinted.replace(/\s/g, '').replace(/[.)\]]+$/, '').toLowerCase() : null;
  const ys = [...full.slice(0, 4000).matchAll(/(?:\u00a9|\(c\)|copyright|published(?: online)?|accepted|received|vol(?:ume|\.)?|issue|,|\(|\/)[^\n]{0,40}?\b(19[5-9]\d|20[0-4]\d)\b/gi)].map(m => Number(m[1]));
  const refYears = [...(doc.refSection?.paras.map(p => p.text).join(' ') || '').matchAll(/\b(19[5-9]\d|20[0-4]\d)\b/g)].map(m => Number(m[1]));
  doc.year = ys.length ? Math.max(...ys) : refYears.length ? Math.max(...refYears) : null;
  // a journal or a year inside a footnote belongs to the work it cites, not to this paper
  const noted = new Set(doc.paras.filter(p => p.small && /^(?:\[\^)?\d{1,3}[\].)]{0,2}\s*\S/.test(p.text)).flatMap(p => p.map.map(m => lines[m[1]].t))), ownFront = rawFront.split('\n').filter(l => !noted.has(l)).join('\n');
  const jl = ownFront.split('\n').find(l => /\b(?:journal|quarterly|review|studies|bulletin|proceedings|annals|economic and political weekly|working paper)\b/i.test(l) && l.length < 130 && !/^\(|^[a-z]|\(e\.g\.|et al|[a-z] \d{4}[,;)]/.test(l.trim()) && !doc.title.includes(l) && /\b(?:vol|no\.|\d{1,3}\s*\(|issn|\d{4})/i.test(l) && !/^(?:\[?\d+[\].]\s*)?\p{Lu}[\p{L}'\u2019-]+(?: [\p{Lu}][\p{L}'\u2019-]+)?, (?:\p{Lu}\.|\p{Lu}\p{Ll}+).*\(?\d{4}/u.test(l.trim()));
  doc.journal = jl ? jl.replace(/\s+/g, ' ').trim().slice(0, 130) : null;
  // the year shown comes from the head of the paper or a dated note such as "published"; a year inside a citation does not count
  const headText = lines.slice(0, stop > 0 ? stop : doc.titleEnd + 8).filter(l => l.t.length < 200 && !doc.title.includes(l.t.replace(/\s+/g, ' ').trim())).map(l => l.t).join('\n') + '\n' + (doc.journal || ''), YR = '[^\\n]{0,40}?\\b(19[5-9]\\d|20[0-4]\\d)\\b', shown = [...headText.matchAll(new RegExp('(?:^|[,(/\\s])' + YR, 'gm')), ...ownFront.slice(0, 4000).matchAll(new RegExp('(?:\u00a9|\\(c\\)|copyright|published(?: online)?|accepted|received|vol(?:ume|\\.)?|issue)' + YR, 'gi'))].map(m => Number(m[1])).filter(y => y <= (doc.year || 2100));
  doc.yearPrinted = shown.length ? Math.max(...shown) : null;
  const kw = doc.paras.find(p => p.cat === 'keywords');
  doc.keywords = kw ? kw.text.split(/\s*[;,|\u00b7\u2022]\s*/).map(s => s.replace(/\.$/, '').trim()).filter(s => s.length > 2 && s.length < 60).slice(0, 15) : [];
  doc.commaDecimal = (rawAll.match(/\d,\d{1,2}\s?%/g) || []).length > (rawAll.match(/\d\.\d{1,2}\s?%/g) || []).length;
  if (W('commaDecimal', null)) doc.commaDecimal = W('commaDecimal')(rawAll);
  doc.parserInput = { alpha: (rawAll.match(/[\p{L}\s]/gu) || []).length / Math.max(1, rawAll.length), bad: (rawAll.match(/[\ufffd\ue000-\uf8ff]/g) || []).length / Math.max(1, rawAll.length) };
}

export function textToPages(raw) {
  const out = []; let blank = true; const chunks = String(raw).replace(/\r\n?/g, '\n').split('\f');
  chunks.forEach((c, p) => { const lines = []; for (const t of c.split('\n')) { if (!t.trim()) { blank = true; continue; } lines.push({ t, x: 0, x2: 0, y: 0, size: 10, font: '', pure: true, page: p + 1, col: 0, cells: 1, blankBefore: blank }); blank = false; } out.push({ n: p + 1, lines }); });
  return { kind: 'text', pages: out, paged: chunks.length > 1 };
}
export { fold };
