// Journal details: what the paper prints, what open records say, and where the journal stands.
// This is context only. It lives outside engine/ on purpose: it never raises a finding and never changes a result ID.
export const HOSTS = ['https://api.crossref.org', 'https://api.openalex.org', 'https://doaj.org'];
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }, MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MW = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const DATE = `(\\d{1,2}(?:st|nd|rd|th)?\\s+${MW},?\\s+(?:19|20)\\d{2}|${MW}\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+(?:19|20)\\d{2}|(?:19|20)\\d{2}-\\d{2}-\\d{2}|\\d{1,2}[./-]\\d{1,2}[./-](?:19|20)\\d{2})`;
const two = n => String(n).padStart(2, '0'), real = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
// "31 August 2026" -> 2026-08-31. 05/06/2026 can mean two days, so it stays as printed.
export function isoDate(s) {
  const t = String(s || '').trim(); let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/), y, mo, d;
  if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = t.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})/i))) [y, mo, d] = [+m[3], MON[m[2].toLowerCase()], +m[1]];
  else if ((m = t.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/i))) [y, mo, d] = [+m[3], MON[m[1].toLowerCase()], +m[2]];
  else if ((m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/))) { const a = +m[1], b = +m[2]; if (a > 12 && b <= 12) [y, mo, d] = [+m[3], b, a]; else if (b > 12 && a <= 12) [y, mo, d] = [+m[3], a, b]; else if (a === b) [y, mo, d] = [+m[3], a, b]; else return null; }
  return y && mo && d && real(y, mo, d) ? `${y}-${two(mo)}-${two(d)}` : null;
}
export const showDate = iso => { const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(iso || ''); return m ? [m[3] && +m[3], m[2] && MN[m[2] - 1], m[1]].filter(Boolean).join(' ') : String(iso || ''); };
const parts = p => { const a = p?.['date-parts']?.[0]; return a?.[0] ? [a[0], ...a.slice(1, 3).map(two)].join('-') : null; };
export const issnOk = s => { const c = String(s).toUpperCase().replace('-', ''); if (!/^\d{7}[\dX]$/.test(c)) return false; let n = 0; for (let i = 0; i < 7; i++) n += c[i] * (8 - i); const r = (11 - n % 11) % 11; return c[7] === (r === 10 ? 'X' : String(r)); };
const roman = s => { if (!/^(?=[IVXLC])(?:C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/i.test(s)) return null; const v = { I: 1, V: 5, X: 10, L: 50, C: 100 }; return [...s.toUpperCase()].reduce((a, c, i, r) => a + (v[r[i + 1]] > v[c] ? -v[c] : v[c]), 0); };
const plain = s => { const t = String(s ?? '').trim(), r = roman(t); return r ? String(r) : t.replace(/^0+(?=\d)/, '').replace(/[\u2013\u2014/]/g, '-').toLowerCase(); };
export const nameKey = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/^ ?the /, '').trim();

const WORD = "[A-Z\\u00c0-\\u00de][\\p{L}'&.-]*", NAME = `((?:${WORD})(?:[:,]?\\s+(?:${WORD}|of|and|for|the|in|on|de|la|du|und|f\\u00fcr|et|y|e|&|to)){0,13})`, NUM = '(\\d{1,4}|[IVXLC]{1,7})', ISS = '(\\d{1,3}(?:\\s?[\\u2013/-]\\s?\\d{1,3})?|[IVXLC]{1,5})';
const INLINE = [
  [new RegExp(`^${NAME},?\\s+((?:19|20)\\d{2}),\\s*(\\d{1,4}),\\s*([\\w.-]{1,12})(?=\\s|$|[.,;])`, 'u'), m => ({ name: m[1], year: m[2], volume: m[3], article: m[4] })], // Societies 2026, 16, 468
  [new RegExp(`^${NAME},?\\s+(\\d{1,4})\\s?\\(${ISS}\\)`, 'u'), m => ({ name: m[1], volume: m[2], issue: m[3] })],                                                      // Journal 12(3)
  [new RegExp(`^${NAME},?\\s+(\\d{1,4})/(\\d{1,3})\\s*\\(((?:19|20)\\d{2})\\)`, 'u'), m => ({ name: m[1], volume: m[2], issue: m[3], year: m[4] })]                     // Journal 22/2 (2026)
];
const VOL = new RegExp(`\\bvol(?:ume)?\\s*[.:]?\\s*${NUM}\\b(?!\\.\\d)`, 'i'), ISSUE = new RegExp(`\\b(?:no|issue|iss|number|nr)\\s*[.:]?\\s*${ISS}(?![\\w-])`, 'i');
const JW = /\b(?:journal|review|quarterly|studies|bulletin|proceedings|annals|transactions|letters|communications|sociolog|anthropolog|histor|research|science|weekly|perspectives|revista|revue|zeitschrift)/i, NOTNAME = /\b(?:https?:|www\.|doi|issn|universit|department|institute|published|received|accepted|downloaded|article|abstract|keywords|copyright|publisher|@)\b|\u00a9|^(?:original|research|review)\s+(?:paper|article)|^research$|^review$/i;

// What the paper itself prints. Nothing leaves the device here.
export function readJournal(doc) {
  const out = {}, all = String(doc.rawFront || '').split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const cut = all.findIndex(l => /^(?:\d+\.?\s+)?(?:references?|bibliography|works cited|literature cited)\s*:?$/i.test(l)), L = cut > 0 ? all.slice(0, cut) : all;
  const put = (k, v, q) => { const t = String(v ?? '').replace(/\s+/g, ' ').replace(/[\s,;:|]+$/, '').trim(); if (t && !out[k]) out[k] = { v: t, quote: q.length > 160 ? q.slice(0, 157) + '\u2026' : q }; };
  const title = nameKey(doc.title), isTitle = s => { const k = nameKey(s); return k.length > 5 && (title.includes(k) || k.includes(title)); }, by = (doc.authors || []).map(nameKey);
  const head = L.slice(0, 14);
  // 1. the name on a cover or title line, with its volume, ISSN or homepage line close below
  const near = head.findIndex(l => /\bjournal homepage\b/i.test(l) || (VOL.test(l) && /\b(?:no|issue|iss|issn|(?:19|20)\d{2})\b/i.test(l)) || /^(?:e-?)?issn\b/i.test(l));
  const nameLike = s => s && s.length < 130 && /^\p{Lu}/u.test(s) && !NOTNAME.test(s) && !isTitle(s) && !by.includes(nameKey(s)) && !/[.?!]$/.test(s) && !/\b(?:19|20)\d{2}\b/.test(s) && s.split(' ').length <= 18;
  if (near > 0 && near <= 4) {
    const two1 = near >= 2 && /[,&]$|\b(?:and|of|in)$/i.test(head[near - 2]), s = /\bjournal homepage\b/i.test(head[near]) || near > 2 ? head[0] : two1 ? head[near - 2] + ' ' + head[near - 1] : near === 2 && nameLike(head[0]) && head[0].length < 90 ? head[0] : head[near - 1];
    if (nameLike(s)) put('name', s, s);
  }
  // 2. one-line forms in running heads and footers
  const seen = new Map(); for (const l of L) { const k = l.replace(/\d+$/, '#').trim(); seen.set(k, (seen.get(k) || 0) + 1); }
  for (const l of L) for (const [re, f] of INLINE) { const m = l.match(re); if (!m) continue; const r = f(m), s = r.name; if (s.length < 4 || isTitle(s) || /^(?:Table|Figure|Fig|Section|Article|Act|Chapter|Part|Appendix|Box|Map|Note)\b/.test(s) || (!JW.test(s) && !(r.year && (r.article || r.issue)) && (seen.get(l.replace(/\d+$/, '#').trim()) || 0) < 2)) continue; if (out.name && nameKey(out.name.v) !== nameKey(s)) continue; put('name', s, l); put('volume', r.volume, l); put('issue', r.issue, l); put('article', r.article, l); break; }
  // 3. "NAME Vol. 57 / 2026 ii"
  for (const l of head) { const m = l.match(new RegExp(`^${NAME},?\\s+vol(?:ume)?\\.?\\s*\\d`, 'iu')); if (m && !out.name && nameLike(m[1])) put('name', m[1], l); }
  // 4. a first line that the paper repeats as its running head
  if (!out.name && nameLike(head[0]) && head[0].length < 90 && !/\d/.test(head[0])) { const k = nameKey(head[0]), again = L.slice(1).filter(l => nameKey(l.replace(/https?:\S+.*$/, '')) === k).length; if (again || (JW.test(head[0]) && /^https?:\/\/doi\.org\/|\b(?:article|issn)\b/i.test(head[1] || ''))) put('name', head[0], head[0]); }
  // volume and issue on a line of their own
  for (const l of L) { if (l.length > 190) continue; const v = l.match(VOL); if (!v || (out.volume && !out.issue && plain(v[1]) !== plain(out.volume.v)) || !/\b(?:no|issue|iss|nr|number|issn|pp)\b|(?:19|20)\d{2}/i.test(l)) continue; const i = l.slice(v.index + v[0].length).match(ISSUE) || l.slice(v.index + v[0].length).match(/^\s*\/\s*(?:19|20)\d{2}\s+([ivx]{1,4})\b/) || l.slice(v.index + v[0].length).match(/^\s*\((\d{1,3})\)/); put('volume', v[1], l); if (i) put('issue', i[1], l); break; }
  for (const l of L.slice(0, 60)) { if (!out.issued) { const m = l.match(new RegExp(`\\b(${MW}(?:\\s*[\\u2013/-]\\s*${MW})?\\s+(?:19|20)\\d{2})\\b`, 'i')); if (m && VOL.test(l)) put('issued', m[1], l); } const p = l.match(/\bpp\.?\s*(\d{1,5}\s?[\u2013-]\s?\d{1,5})\b/i); if (p && (VOL.test(l) || (out.name && l.includes(out.name.v)))) put('pages', p[1].replace(/\s/g, ''), l); }
  // ISSNs, kept only when their check digit is right; a wrong one is shown but never sent
  const is = [], odd = []; for (const l of L.slice(0, 120)) if (/\bissn\b/i.test(l)) for (const m of l.matchAll(/\b(\d{4}-\d{3}[\dX])\b(?:\s*\((print|online|electronic)\))?/gi)) { const a = issnOk(m[1]) ? is : odd; if (!a.some(x => x.v === m[1].toUpperCase())) a.push({ v: m[1].toUpperCase(), kind: m[2] || '', quote: l }); }
  out.issn = is.slice(0, 3); out.issnOdd = odd.slice(0, 2);
  const hp = L.slice(0, 40).join(' ').match(/journal (?:homepage|website|home page)\s*:?\s*((?:https?:\/\/|www\.)[^\s,;]+)/i); if (hp) put('homepage', hp[1].replace(/[.)]+$/, ''), 'Journal homepage: ' + hp[1]);
  // dates: the label must sit right before a full date
  const LAB = [['revised', '(?:Received in )?(?:Revised|revised form)(?: version)?'], ['received', '(?:Received|Submitted|Date of (?:submission|receipt)|Submission date|Manuscript received|Article received)'], ['accepted', '(?:Accepted(?: for publication)?|Date of acceptance|Acceptance date)'], ['online', '(?:(?:First )?published online(?: first)?|Available online|Online publication date)'], ['published', '(?:Published|Date of publication|Publication date)']];
  const tail = (doc.lines || []).slice(-140).map(l => l.t), find = (ls, keys) => { const t = ls.join('\n'); for (const [k, re] of LAB) if (keys.includes(k) && !out[k]) { const hit = t.match(new RegExp(`(?<![\\p{L}])(?:${re})\\s*(?:on|date)?\\s*[:\\u2013-]?\\s*${DATE}`, 'iu')); if (hit && (/^\p{Lu}/u.test(hit[0]))) put(k, hit[1], hit[0].replace(/\n/g, ' ')); } };
  find(L, ['received', 'revised', 'accepted', 'online', 'published']); find(tail, ['received', 'revised', 'accepted']);
  // editors: only under a printed label
  const ppl = (i, first) => { let s = first; for (let j = i + 1; j < Math.min(L.length, i + 3) && /(?:,|\band|&)$/.test(s); j++) s += ' ' + L[j]; return s.replace(/\s*\((?:eds?\.?|editors?)\).*$/i, '').slice(0, 160); };
  L.forEach((l, i) => { let m; if ((m = l.match(/^(?:the )?(?:chief editor|editors?[- ]in[- ]chief|managing editor)\s*:\s*(\p{Lu}.+)/iu))) put('chief', ppl(i, m[1]), ppl(i, l)); else if ((m = l.match(/^((?:academic|guest|handling|action|associate|special issue) editors?|editors?|edited by)\s*:\s*(\p{Lu}.+)/iu))) { put('editors', ppl(i, m[2]), ppl(i, l)); out.editorsRole ||= m[1].toLowerCase(); } });
  // a DOI that stands only in the reference list belongs to a cited work, not to this paper
  const has = ls => ls.join('').replace(/\s/g, '').toLowerCase().includes(doc.doi), cited = doc.doi && cut > 0 && !has(L) && has(all.slice(cut));
  return { ...out, doi: cited ? null : doc.doi || null };
}

// ---------- open records ----------
const cleanDoi = d => String(d || '').toLowerCase().replace(/^https?:\/\/(?:dx\.)?doi\.org\//, ''), strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export function fromCrossrefWork(m) {
  const as = {}; for (const a of m.assertion || []) { const k = /^(?:received|accepted|revised|published)/i.exec(a.label || a.name || '')?.[0].toLowerCase(), d = isoDate(String(a.value || '')); if (k && d && !(k === 'received' && /revis/i.test(a.label || ''))) as[k] ||= d; }
  return { name: strip(m['container-title']?.[0]), publisher: strip(m.publisher), volume: m.volume || null, issue: m.issue || m['journal-issue']?.issue || null, pages: m.page || null, article: m['article-number'] || null, issn: (m.ISSN || []).filter(issnOk), online: parts(m['published-online']), print: parts(m['published-print']), received: as.received || null, revised: as.revised || null, accepted: as.accepted || null, type: m.type || null };
}
export function fromOpenAlexSource(s) {
  return { id: String(s.id || '').split('/').pop(), name: strip(s.display_name), publisher: strip(s.host_organization_name), issn: (s.issn || []).filter(issnOk), issnL: s.issn_l || null, homepage: s.homepage_url || null, first: s.first_publication_year || null, h: s.summary_stats?.h_index ?? null, c2: s.summary_stats?.['2yr_mean_citedness'] ?? null, works: s.works_count ?? null, cited: s.cited_by_count ?? null, doaj: !!s.is_in_doaj, oa: !!s.is_oa, type: s.type || null, listed: s.listed_in || [] };
}
export function fromDoaj(j, issn) {
  const r = (j?.results || []).find(x => [x.bibjson?.pissn, x.bibjson?.eissn].includes(issn)) || null, b = r?.bibjson; if (!b) return null;
  return { id: r.id, name: strip(b.title), board: b.editorial?.board_url || null, homepage: b.ref?.journal || null, publisher: strip(b.publisher?.name), review: (b.editorial?.review_process || []).join(', ') || null, weeks: b.publication_time_weeks || null, oaStart: b.oa_start || null };
}
const askable = d => /^10\.\d{4,9}\/\S{2,}$/.test(d || '');
const meets = (a, b) => (a || []).some(x => (b || []).includes(x));
// Three or four single-record requests. Only the paper's DOI and the journal's ISSN are sent.
// Each request has its own time limit, and onPart runs after each answer, so one slow service never holds back the others.
export async function lookupJournal(facts, { fetchImpl = (...a) => fetch(...a), signal, issnHint = null, onPart = () => {}, limit = 8000, pause = 1500 } = {}) {
  const rec = { asked_at: new Date().toISOString(), crossref: null, work: null, source: null, doaj: null, issn: null, log: [] };
  // states: answered, no record, busy (the service refused), no answer (network or time limit), stopped
  const ask = async (who, url) => {
    const end = state => { rec.log.push({ who, state }); return null; };
    for (let t = 0; ; t++) {
      if (signal?.aborted) return end('stopped');
      const ctl = new AbortController(), stop = () => ctl.abort(); signal?.addEventListener('abort', stop, { once: true }); let timer;
      try {
        const late = new Promise((_, no) => { timer = setTimeout(() => { ctl.abort(); no(new Error('late')); }, limit); ctl.signal.addEventListener('abort', () => no(new Error('stopped')), { once: true }); });
        const r = await Promise.race([fetchImpl(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }), late]);
        if (r.status === 404) return end('no record');
        if (r.status === 429 && !t) { clearTimeout(timer); await new Promise(x => setTimeout(x, pause)); continue; }
        if (!r.ok) return end('busy');
        const j = await Promise.race([r.json(), late]); rec.log.push({ who, state: 'answered' }); return j;
      } catch { return end(signal?.aborted ? 'stopped' : 'no answer'); } finally { clearTimeout(timer); signal?.removeEventListener('abort', stop); }
    }
  };
  const part = () => { rec.ok = !!(rec.crossref || rec.work || rec.source || rec.doaj); rec.reached = rec.log.some(l => l.state === 'answered' || l.state === 'no record'); rec.busy = rec.log.some(l => l.state === 'busy'); onPart(rec); };
  const journal = async issn => { const got = { issn, source: null, doaj: null }; await Promise.all([ask('OpenAlex', `${HOSTS[1]}/sources/issn:${issn}`).then(s => { if (s?.id) got.source = fromOpenAlexSource(s); keep(got); }), ask('DOAJ', `${HOSTS[2]}/api/search/journals/issn:${issn}`).then(d => { if (d) got.doaj = fromDoaj(d, issn); keep(got); })]); return got; };
  const mine = () => [...(rec.crossref?.issn || []), ...(rec.work?.issn || [])];
  // a journal record counts only if it does not clash with the journal the paper's own DOI belongs to
  const fits = g => !mine().length || meets(mine(), [g.issn, ...(g.source?.issn || [])]);
  const keep = g => { if (fits(g) && (g.source || g.doaj)) { rec.source = g.source || (rec.issn === g.issn ? rec.source : null); rec.doaj = g.doaj || (rec.issn === g.issn ? rec.doaj : null); rec.issn = g.issn; } part(); };
  const doi = askable(cleanDoi(facts.doi)) ? cleanDoi(facts.doi) : null, printed = facts.issn?.[0]?.v || null;
  const own = async () => {
    if (!doi) return; const cr = await ask('Crossref', `${HOSTS[0]}/works/${encodeURIComponent(doi)}`); if (cr?.message) rec.crossref = fromCrossrefWork(cr.message);
    else { const w = await ask('OpenAlex', `${HOSTS[1]}/works/doi:${encodeURIComponent(doi)}?select=id,biblio,publication_date,primary_location`), s = w?.primary_location?.source; if (w) rec.work = { name: strip(s?.display_name), issn: [...new Set([s?.issn_l, ...(s?.issn || [])].filter(x => x && issnOk(x)))], volume: w.biblio?.volume || null, issue: w.biblio?.issue || null, pages: [w.biblio?.first_page, w.biblio?.last_page].filter(Boolean).join('-') || null, date: w.publication_date || null }; }
    if (rec.source && !fits({ issn: rec.issn, source: rec.source })) { rec.source = rec.doaj = rec.issn = null; } part();
  };
  const [, first] = await Promise.all([own(), printed ? journal(printed) : null]);
  const other = [...mine(), issnHint].find(x => x && x !== printed), clash = first && !fits(first);
  if (other && (clash || (!rec.source && !first?.source))) await journal(other);
  part(); return rec;
}

// ---------- the ScholarSky table, in data/journals.json ----------
// row: [openalex id, name, publisher, issn, homepage, h-index, 2-year citations per paper, papers, [[subject, quartile, rank, of], ...] | 0]
export function makeTable(j) { const by = new Map(), nm = new Map(); for (const r of j.rows) { if (r[3]) by.set(r[3], r); by.set(r[0], r); const k = nameKey(r[1]); nm.set(k, nm.has(k) ? null : r); } return { ...j, by, nm }; }
export function inTable(tab, facts, rec) {
  if (!tab) return null;
  const own = [...(rec?.crossref?.issn || []), ...(rec?.work?.issn || [])], said = (facts.issn || []).map(x => x.v); // the DOI's journal wins over a printed ISSN that clashes with it
  for (const k of [rec?.source?.id, rec?.source?.issnL, ...own, ...(own.length && !meets(own, said) ? [] : said)]) if (k && tab.by.has(k)) return { row: tab.by.get(k), how: 'ISSN' };
  if (rec?.source || facts.issn?.length) { /* a known ISSN that is not listed means not listed: never fall back to the name */ return null; }
  const r = facts.name && nameKey(facts.name.v).length > 6 ? tab.nm.get(nameKey(facts.name.v)) : null; return r ? { row: r, how: 'name' } : null;
}

// ---------- one list of rows, each with its source ----------
const PRINT = 'Printed in the paper', days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const nf = v => Number(v).toLocaleString('en-US');
const LISTS = { doaj: 'DOAJ', 'erih-plus': 'ERIH PLUS', 'cwts-core': 'CWTS core journals', 'norway-1': 'Norwegian register, level 1', 'norway-2': 'Norwegian register, level 2', 'jufo-1': 'Finnish JUFO, level 1', 'jufo-2': 'Finnish JUFO, level 2', 'jufo-3': 'Finnish JUFO, level 3', 'anvur-class-a': 'Italian ANVUR, class A' };
export function journalRows(f, rec, tab, now = new Date()) {
  const R = [], cr = rec?.crossref, wk = rec?.work, so = rec?.source, dj = rec?.doaj, t = inTable(tab, f, rec), T = t?.row, none = rec ? 'Not found' : 'Not stated in the paper', later = { none: rec ? 'Not found' : 'Press the button to look it up' };
  const day = rec ? showDate(rec.asked_at.slice(0, 10)) : '', CR = { label: 'Crossref', url: f.doi ? 'https://doi.org/' + f.doi : null }, OW = { label: 'OpenAlex', url: f.doi ? 'https://api.openalex.org/works/doi:' + f.doi : null }, OA = { label: `OpenAlex, ${day}`, url: so ? 'https://openalex.org/' + so.id : null }, DJ = { label: 'DOAJ', url: dj ? 'https://doaj.org/toc/' + rec.issn : null }, SK = { label: `ScholarSky, ${tab?.pulled || ''}`, url: 'https://curios-stuff.org/resources/scholarsky/' };
  const row = (group, key, label, printed, recs, o = {}) => {
    const p = printed?.v ? { value: o.show ? o.show(printed.v) : printed.v, norm: (o.norm || plain)(printed.v), src: { label: PRINT }, quote: printed.quote } : null;
    const r = recs.filter(([v]) => v != null && v !== '').map(([v, src]) => ({ value: o.show ? o.show(v) : String(v), norm: (o.norm || plain)(v), src }));
    const main = p || r[0]; if (!main && o.hide) return;
    const diff = p && r[0] && r[0].norm !== p.norm && !(o.near && o.near(p.norm, r[0].norm)) ? r[0] : null;
    R.push({ group, key, label, state: p ? 'printed' : main ? 'record' : 'none', value: main?.value || o.none || none, source: main?.src || null, quote: p?.quote || null, also: p && r[0] && !diff && r[0].src !== SK && !(o.soft && r[0].norm !== p.norm) ? r[0].src.label : null, other: diff ? { value: diff.value, source: diff.src } : null, link: main && o.link ? main.value : o.goto || null, note: o.note || null });
  };
  const d = { show: v => isoDate(v) ? showDate(isoDate(v)) : /^\d{4}(-\d{2})?$/.test(v) ? showDate(v) : v, norm: v => isoDate(v) || v, near: (a, b) => b.length < 10 && a.startsWith(b) };
  const P = 'This paper', J = 'The journal', S = 'Standing';
  row(P, 'volume', 'Volume', f.volume, [[cr?.volume, CR], [wk?.volume, OW]], { none: rec ? 'Not assigned yet, or not recorded' : null });
  row(P, 'issue', 'Issue (edition)', f.issue, [[cr?.issue, CR], [wk?.issue, OW]], { none: rec ? 'Not assigned yet, or not recorded' : null });
  row(P, 'issued', 'Issue dated', f.issued, [], { hide: true });
  row(P, 'pages', f.article && !f.pages ? 'Article number' : 'Pages', f.pages || f.article, [[cr?.article && !cr.pages ? cr.article : cr?.pages, CR], [wk?.pages, OW]], { hide: true });
  row(P, 'received', 'Submitted', f.received, [[cr?.received, CR]], d); row(P, 'revised', 'Revised', f.revised, [[cr?.revised, CR]], { ...d, hide: true }); row(P, 'accepted', 'Accepted', f.accepted, [[cr?.accepted, CR]], d);
  row(P, 'online', 'Published online', f.online || null, [[cr?.online, CR]], { ...d, none: f.published ? 'See the date below' : null });
  row(P, 'published', f.published ? 'Published' : 'Published in an issue', f.published, [[cr?.print, CR], [(!cr && wk?.date) || null, OW]], { ...d, hide: !!(f.online || cr?.online) });
  const g = k => isoDate(f[k]?.v) || cr?.[k] || null, a = g('received'), b = g('accepted');
  if (a && b && a.length === 10 && b.length === 10 && days(a, b) >= 0) R.push({ group: P, key: 'wait', label: 'Submission to acceptance', state: 'calc', value: days(a, b) === 1 ? '1 day' : `${nf(days(a, b))} days`, source: { label: 'Counted from the two dates' } });
  const ini = s => s.split(' ').filter(w => !/^(?:of|and|for|the|in|on)$/.test(w)).map(w => w[0]).join('');
  const calm = v => v === v.toUpperCase() && v.length > 12 ? v.toLowerCase().replace(/\([^)]*\)/g, x => x.toUpperCase()).replace(/(^|[\s(-])(\p{L})(\p{L}*)/gu, (m, a, b, c, i) => i && /^(?:of|and|for|the|in|on)$/.test(b + c) ? m : a + b.toUpperCase() + c) : v;
  const same = { show: calm, norm: nameKey, near: (x, y) => x.includes(y) || y.includes(x) || ini(y) === x.replace(/ /g, '') };
  row(J, 'name', 'Journal', f.name, [[cr?.name, CR], [wk?.name, OW], [so?.name, OA], [t?.how === 'ISSN' ? T[1] : null, SK]], same);
  row(J, 'publisher', 'Publisher', null, [[cr?.publisher, CR], [so?.publisher, OA], [dj?.publisher, DJ], [T?.[2], SK]], later);
  row(J, 'issn', 'ISSN', f.issn?.length ? { v: f.issn.map(x => x.v + (x.kind ? ` (${x.kind.toLowerCase()})` : '')).join(', '), quote: f.issn[0].quote } : f.issnOdd?.length ? { v: f.issnOdd[0].v, quote: f.issnOdd[0].quote } : null, [[(cr?.issn?.length ? cr.issn : wk?.issn?.length ? [...new Set(wk.issn)] : []).join(', ') || null, cr?.issn?.length ? CR : OW], [so?.issn?.join(', ') || null, OA], [T?.[3], SK]], { near: (x, y) => meets(x.match(/\d{4}-\d{3}[\dx]/g), y.match(/\d{4}-\d{3}[\dx]/g)), note: !f.issn?.length && f.issnOdd?.length ? 'Its check digit does not add up, so it may be misprinted. It was not used for the lookup.' : null });
  row(J, 'homepage', 'Homepage', f.homepage, [[dj?.homepage, DJ], [so?.homepage, OA], [T?.[4], SK]], { link: true, soft: true, norm: v => String(v).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, ''), near: () => true });
  row(J, 'chief', 'Editor-in-chief', f.chief, [], { none: 'Not named in the paper or open records', goto: dj?.board || null, note: dj?.board ? 'The journal\u2019s editorial board page names the editors.' : 'The journal\u2019s homepage usually names the editors.' });
  if (f.editors) R.push({ group: J, key: 'editors', label: 'Editor of this paper', state: 'printed', value: f.editors.v, source: { label: PRINT }, quote: f.editors.quote });
  const y = now.getUTCFullYear();
  const vol = Number(plain(f.volume?.v || cr?.volume || wk?.volume)), older = so?.first && vol < 300 && vol > y - so.first + 2;
  row(J, 'age', 'Age of the journal', null, [[so?.first ? (y - so.first < 1 ? 'Less than a year' : `About ${y - so.first} ${y - so.first === 1 ? 'year' : 'years'}`) + `: first paper on record in ${so.first}` : null, OA]], { ...later, note: older ? `Volume ${vol} suggests it may be older, perhaps under an earlier name.` : null });
  row(J, 'review', 'Peer review', null, [[dj?.review, DJ]], { hide: true });
  // standing
  const q = Array.isArray(T?.[8]) ? T[8] : null, qs = q ? [...q].sort((x, z) => x[1] - z[1] || x[2] / x[3] - z[2] / z[3]).map(([s, k, r, n]) => ({ subject: tab.subjects[s], q: 'Q' + k, rank: r, of: n })) : null;
  R.push({ group: S, key: 'quartile', label: 'Quartile, our calculation', state: qs ? 'calc' : 'none', quartiles: qs, value: qs ? qs.map(x => `${x.q} in ${x.subject} (${nf(x.rank)} of ${nf(x.of)})`).join('; ') : T ? 'Not ranked: too few recent papers or citations to place it' : !tab ? (rec ? 'Our list could not be loaded' : 'Journal not matched yet: look it up first') : rec || f.issn?.length ? `Not in our list of ${nf(tab.rows.length)} journals, which covers the most active in the humanities and social sciences` : f.name ? 'Journal not matched yet: look it up first' : 'Journal not known yet', source: T ? SK : null, note: T && t.how === 'name' ? 'Matched by the journal\u2019s name, because the paper prints no ISSN.' : null });
  const is = so?.issnL || T?.[3] || f.issn?.[0]?.v || cr?.issn?.[0] || null;
  R.push({ group: S, key: 'official', label: 'Official Scimago quartile', state: 'link', value: is ? 'See it on Scimago' : 'Needs an ISSN', link: is ? 'https://www.scimagojr.com/journalsearch.php?q=' + is : null, source: null });
  row(S, 'c2', 'Citations per paper, 2 years', null, [[so?.c2 != null ? so.c2.toFixed(2) : null, OA], [T?.[6] ? T[6].toFixed(2) : null, SK]], later);
  row(S, 'h', 'h-index', null, [[so?.h != null ? nf(so.h) : null, OA], [T?.[5] != null ? nf(T[5]) : null, SK]], later);
  row(S, 'papers', 'Papers on record', null, [[so?.works != null ? nf(so.works) : null, OA], [T?.[7] != null ? nf(T[7]) : null, SK]], later);
  if (so) R.push({ group: S, key: 'lists', label: 'Listed in', state: 'record', value: so.listed.map(x => LISTS[x]).filter(Boolean).join(' \u00b7 ') || 'None of the open lists we read', source: OA });
  return R;
}
