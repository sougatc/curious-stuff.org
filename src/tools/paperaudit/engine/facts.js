// Dates that can be checked with a calendar, with the paper itself, or with the packs. No network, no clock, no AI.
// Every check stays silent unless the sentence gives the date directly to the thing it is about.
import { NUMWORD, deaccent, escRe, fold, toNumber, uniq } from './text.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MI = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?![\\p{L}])\\.?';
// months are matched with a capital: "may" and "march" are also verbs
const Y = '(?:1[5-9]\\d\\d|20[0-4]\\d)', END = '(?![\\d/]|[-\u2013\u2014]\\s?\\d|s\\b|\\.\\d)', ORD = '(?:\\s?(?:st|nd|rd|th))?';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], WD = `(?:${DAYS.join('|')})`;
const mon = s => MONTHS.findIndex(m => m.slice(0, 3) === s.slice(0, 3)) + 1;
const leap = y => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
const dim = (m, y) => m === 2 ? (y == null || leap(y) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31;
const pad = n => String(n).padStart(2, '0');
const say = iso => { const [y, m, d] = String(iso).split('-').map(Number); return `${d ? d + ' ' : ''}${m ? MONTHS[m - 1] + ' ' : ''}${y}`; };
// the weekday of a Gregorian date, from arithmetic only
const weekday = (y, m, d) => { const t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4], q = m < 3 ? y - 1 : y; return (q + Math.floor(q / 4) - Math.floor(q / 100) + Math.floor(q / 400) + t[m - 1] + d) % 7; };
// one printed date: year, month and year, or a full date. Groups: (d mon y) | (mon d, y) | (mon y) | (y)
const DATE = `(?:(\\d{1,2})${ORD}(?: of)? (${MI}),? (${Y})|(${MI}) (\\d{1,2})${ORD}, (${Y})|(${MI}),? (${Y})|(${Y}))${END}`;
const iso = (g, o = 0) => { const [a, b, c, d, e, f, h, i, j] = g.slice(o, o + 9); return c ? `${c}-${pad(mon(b))}-${pad(a)}` : f ? `${f}-${pad(mon(d))}-${pad(e)}` : i ? `${i}-${pad(mon(h))}` : j || null; };
// first and last day a partly given date can mean, as numbers
const lo = s => { const [y, m, d] = s.split('-').map(Number); return y * 10000 + (m || 1) * 100 + (d || 1); }, hi = s => { const [y, m, d] = s.split('-').map(Number); return y * 10000 + (m || 12) * 100 + (d || 31); };
const near1 = (a, b) => a.length === 10 && b.length === 10 && Math.abs(Date.parse(a) - Date.parse(b)) <= 86400000; // one day either way: time zones and midnight

const OTHER = /\b(?:BCE?|B\.C\.|AH|A\.H\.|Hijri|Hegira|Saka|Shaka|Samvat|Sambat|Bikram|Vikram|Bangabda|Fasli|Nepal Sambat|solar hijri)\b/i;
const DOUBT = /\[sic|\bsic\b|\b(?:impossible|non-?existent|no such|(?:does|did) not exist|erroneous(?:ly)?|mistaken(?:ly)?|wrong(?:ly)?|incorrect(?:ly)?|misdat\w*|misprint\w*|misreport\w*|typo\w*|errors?|mistakes?|forg(?:ed|ery)|fake|spurious|fictional|fictitious|fiction|novel|film|imagin\w+|invented|counterfactual\w*|hypothetical\w*|supposed(?:ly)?|myth|legend|claimed|claims that|contrary to)\b/i;
const quoted = (t, i) => (t.slice(0, i).match(/"/g) || []).length % 2 === 1;

export function factChecks({ doc, refs, packs, canon, events, add, occ }) {
  const at = (p, i) => p.sents.find(([a, b]) => i >= a && i < b) || [0, p.text.length], seen = new Set(), spans = [];
  const put = (id, tier, p, s, e, gap, verify, more = {}) => { const k = id + p.first + ':' + s; if (seen.has(k) || spans.some(x => x[0] === id && x[1] === p && s < x[3] && e > x[2])) return; seen.add(k); spans.push([id, p, s, e]); add(id, tier, { occ: [occ(p, s, e, 28), ...(more.also || [])], gap, verify, confidence: more.confidence, source: more.source, title: more.title }); };
  const body = doc.paras.filter(p => p.cat !== 'keywords' && !p.after), prose = doc.prose.filter(p => !p.after);
  const ancient = OTHER.test(doc.mainText), list = refs.list || [];

  // ---------- 1 and 2. the calendar ----------
  const CUE = `(?:\\b(?:[Oo]n|[Uu]ntil|[Tt]ill|[Ss]ince|[Bb]y|dated|[Bb]efore|[Aa]fter|[Ff]rom|[Tt]o|and|[Dd]uring|[Bb]etween|${WD})(?: the)?,? (?:\\d{1,2}${ORD}\\s?[-\u2013]\\s?)?|\\()$`;
  const cue = new RegExp(CUE, 'u'), DMY = new RegExp(`(?<![\\d.,/:]|\\d |\\D[-\u2013]|\\d{3}[-\u2013])(\\d{1,2})${ORD}(?: day)?(?: of)? (${MI})(?:,? (\\d{4})(?![\\d/]|[-\u2013]\\d))?(?![\\d])`, 'gu'), MDY = new RegExp(`(?<![\\p{L}\\d])(${MI}) (\\d{1,2})${ORD}, (${Y})(?![\\d/]|[-\u2013]\\d)`, 'gu');
  const calendar = (t, sent, hit) => {
    for (const [re, di, mi, yi] of [[DMY, 1, 2, 3], [MDY, 2, 1, 3]]) for (const m of t.matchAll(re)) {
      const d = Number(m[di]), mo = mon(m[mi]), y = m[yi] ? Number(m[yi]) : null, max = dim(mo, y);
      if (!d || d <= max || (y != null && (y < 1500 || y > 2049))) continue;
      // before 1753 years could start in March, and 1800 and 1900 had a 29 February in the old calendar
      if (mo === 2 && d === 29 && (y == null || y < 1753 || y % 100 === 0)) continue;
      const before = t.slice(Math.max(0, m.index - 30), m.index), c = cue.test(before);
      if (!c && (y == null || !/, $/.test(before))) continue;
      if (y == null && d > 31) continue;
      if (/(?:\band|\bto|\bTo) (?:\d{1,2}\s?[-\u2013]\s?)?$/.test(before) && !/\b(?:from|between|on|during|dated|held)\b/i.test(t.slice(Math.max(0, m.index - 60), m.index))) continue;
      if (/\b(?:nos?|issues?|vols?|volumes?|numbers?|pages?|pp?|items?|sections?|articles?|rules?|paper|file)\.? [^.;]{0,16}$/i.test(before)) continue;
      const s = sent(m.index); if (DOUBT.test(s) || /\b(?:Swed|Soviet|Julian|calendar|day[- ]count|360[- ]day|leap year|O\.S\.|old style)/i.test(s)) continue;
      const why = mo === 2 && d === 29 ? `${y} was not a leap year, so February had 28 days` : `${MONTHS[mo - 1]} has ${mo === 2 ? '28 days, or 29 in a leap year' : max + ' days'}`;
      hit(m.index, m.index + m[0].length, m[0].replace(/[,\s]+$/, ''), why, c && !quoted(t, m.index) && (y != null || /\b[Oo]n (?:the )?$/.test(before)));
    }
  };
  const NUMD = /\b(?:[Oo]n|dated|[Aa]ccessed(?: on)?|[Rr]etrieved(?: on)?) (?:(\d{1,2})([/.-])(\d{1,2})\2((?:19|20)\d\d)|((?:19|20)\d\d)-(\d\d)-(\d\d))(?![\d/-]|\.\d)/g;
  const numeric = (t, sent, hit) => { for (const m of t.matchAll(NUMD)) {
    const ok = (d, mo, y) => mo >= 1 && mo <= 12 && d >= 1 && d <= dim(mo, y), a = Number(m[1]), b = Number(m[3]), y = Number(m[4]);
    if (m[5] ? ok(Number(m[7]), Number(m[6]), Number(m[5])) : ok(a, b, y) || ok(b, a, y)) continue;
    if (!DOUBT.test(sent(m.index))) hit(m.index, m.index + m[0].length, m[0].replace(/^\D+/, ''), 'No month has this day, whichever way the day and month are read', false);
  } };
  for (const p of body) {
    const t = p.text, sent = i => t.slice(...at(p, i)), hit = (s, e, d, why, sure) => put('DATE-01', sure ? 'A' : 'B', p, s, e, `"${d}" is not a real date. ${why}.`, `Search for "${d}" and compare it with the source of the date. If it is copied as printed there, "[sic]" tells readers so.`);
    calendar(t, sent, hit); numeric(t, sent, hit);
    // weekday beside a full date
    for (const [re, wi, di, mi, yi] of [[`(${WD}),? \\(?(?:the )?(\\d{1,2})${ORD}(?: of)? (${MI}),? (\\d{4})`, 1, 2, 3, 4], [`(${WD}),? \\(?(${MI}) (\\d{1,2})${ORD}, (\\d{4})`, 1, 3, 2, 4], [`(?<!\\d|\\d )(\\d{1,2})${ORD}(?: of)? (${MI}),? (\\d{4}),? \\((?:an? )?(${WD})\\)`, 4, 1, 2, 3]]) for (const m of t.matchAll(new RegExp(re + '(?![\\d/]|[-\u2013]\\d)', 'gu'))) {
      const y = Number(m[yi]), mo = mon(m[mi]), d = Number(m[di]); if (y < 1950 || y > 2049 || d < 1 || d > dim(mo, y)) continue;
      const real = weekday(y, mo, d), given = DAYS.indexOf(m[wi]); if (real === given) continue;
      const s = sent(m.index); if (DOUBT.test(s) || new RegExp(`${WD}[^.]{0,25}$`).test(t.slice(Math.max(0, m.index - 30), m.index)) || /\b(?:Black|Bloody|Good|Easter|Palm|Ash|Maundy|Super|The|Times of India|Express|Hindu|Statesman|Telegraph|Mail|Observer) $/.test(t.slice(Math.max(0, m.index - 18), m.index))) continue;
      if (given === 0 && (p.small || p.cat === 'notes' || /\b(?:magazine|weekly|supplement|newspaper)\b/i.test(s))) continue; // "Sunday" was also a weekly
      put('DATE-02', 'B', p, m.index, m.index + m[0].length, `${d} ${MONTHS[mo - 1]} ${y} was a ${DAYS[real]}, and the paper says ${DAYS[given]}. Either the day or the date is off.`, `Look up ${MONTHS[mo - 1]} ${y} in any calendar, then check which of the two the source gives.`);
    }
  }
  for (const r of list) calendar(r.raw, () => r.raw, (s, e, d, why) => { const k = 'ref' + r.n; if (seen.has(k)) return; seen.add(k); add('DATE-01', 'B', { occ: [{ page: r.page, quote: r.raw.slice(Math.max(0, s - 60), e + 20).replace(/^\S*\s/, '').trim(), at: [r.lines[0], 0] }], gap: `The reference to ${r.label} has the date "${d}", which is not a real date. ${why}.`, verify: 'Open the source and copy the date again.' }); });

  // ---------- 3. periods ----------
  const TK = `(?:(?:\\d{1,2}${ORD} )?${MI},? )?${Y}`, tk = s => { const m = new RegExp(`^(?:(\\d{1,2})${ORD} )?(?:(${MI}),? )?(${Y})$`, 'u').exec(s); return m && `${m[3]}${m[2] ? '-' + pad(mon(m[2])) : ''}${m[1] ? '-' + pad(m[1]) : ''}`; };
  const AFTER = '(?=\\s*(?:[.,;:)]|$)|\\s+(?:and|in|at|the|we|was|were|as|with|for|when|by|which|that|is|shows?|saw|on|of|to|from|among|across)\\b)';
  const BACK = [`\\b([Ff]rom|[Bb]etween) (${TK}) (?:to|until|till|and|through) (${TK})`, `\\b(period|years|[Dd]uring|[Bb]etween|[Ff]rom) (${Y})\\s?[-\u2013]\\s?(${Y})`, `(\\()(${Y})\\s?[-\u2013]\\s?(${Y})(?=\\))`].map(re => new RegExp(re + AFTER, 'gu'));
  const TM = `(?:\\d{1,2}${ORD} )?${MI},? ${Y}`, LOOSE = [`\\b([Ff]rom|[Bb]etween) (${TK}) (?:to|up to|until|till|and|through) (${TK})${END}(?!%| per)`, `(?<![\\p{L}\\d])(\\(?)(${TM})(?: to | until | till | through |\\s?[-\u2013]\\s?)(${TM})${END}`, `\\b([Bb]eg[au]n|[Ss]tart(?:ed|ing)|[Oo]pened|[Bb]eginning) (?:in |on )(${TK}),? and (?:was |were )?(?:end(?:ed|ing)|clos(?:ed|ing)|finish(?:ed|ing)|complet(?:ed|ing)) (?:in |on )(${TK})${END}`].map(re => new RegExp(re, 'gu'));
  const N = `(?<!\\d[ .,])(?<![\\d.,])(\\d{1,3}|${NUMWORD})`, MT = `(?:${MI}(?:,? ${Y})?)`, YT = `${Y}(?:\\s?[-\u2013/]\\s?\\d\\d(?!\\d))?`, T1 = `(${MT}|${YT})`, SEP = '(?: to | until | through | and |\\s?[-\u2013]\\s?)', T2 = `(${MT}|${YT})(?![\\d]|[-\u2013]\\d)`;
  const shapes = [
    [`\\b((?:\\p{L}+ ){0,3})${N}([- ])(year|month)s?( long)?(?: (period|span|interval|stretch))?(?:,? (?:running |lasting )?(from|between) | (\\())${T1}${SEP}${T2}`, m => ({ pre: m[1], n: m[2], adj: m[3] === '-' , unit: m[4], noun: m[6], how: m[7] || '(', x: m[9], y: m[10] })],
    [`\\b([Ff]rom|[Bb]etween) ${T1}(?: to | until | and )${T2},? (?:i\\.e\\. |that is,? )?(?:a (?:total )?(?:period|span) of |a )${N}([- ])(year|month)s?(?: (period|span))?(?![\\p{L}-])`, m => ({ pre: '', n: m[4], adj: m[5] === '-', unit: m[6], noun: 'period', how: m[1], x: m[2], y: m[3] })]
  ].map(([re, f]) => [new RegExp(re, 'gu'), f]);
  // periods are read everywhere except in the reference list: a funding note or an appendix can date the work too
  const inProse = new Set(prose), wide = doc.paras.filter(p => p.cat !== 'keywords' && p.sents && !/^ref/.test(p.cat || ''));
  for (const p of wide) for (const [a, b] of p.sents) {
    const t = p.text.slice(a, b); if (!/\b(?:1[5-9]|20)\d\d\b/.test(t)) continue;
    const bce = OTHER.test(t), back = (x, y) => lo(x) > hi(y) && Number(x.slice(0, 4)) - Number(y.slice(0, 4)) <= 150 && !bce && (!ancient || Number(y.slice(0, 4)) >= 1900);
    for (const re of inProse.has(p) ? [...BACK, ...LOOSE] : LOOSE) for (const m of t.matchAll(re)) {
      const x = tk(m[2]), y = tk(m[3]); if (!x || !y || !back(x, y)) continue;
      const pre = t.slice(Math.max(0, m.index - 60), m.index);
      if (/^(?:from|between)$/i.test(m[1]) && /^between$/i.test(m[1]) !== / and /.test(m[0]) && / (?:and|to|until|till|through) /.test(m[0])) continue;
      if (!/^between$/i.test(m[1]) && /\b(?:brought forward|moved|shifted|postponed|advanced|changed|rescheduled|corrected|revised|redated|backdated)\b[^;]{0,60}$/i.test(pre)) continue;
      if (m[1].toLowerCase() === 'from' && x.length === 4 && /\b(?:fell|declin\w+|dropp\w+|decreas\w+|reduc\w+|ros[e]|risen|gr[eo]wn?|increas\w+|went|chang\w+|shr[aiu]nk|cut|down|up|mov\w+|shift\w+|revis\w+|postpon\w+|brought forward|number\w*|total\w*|households?|cases)\b[^,;]*$/i.test(pre)) continue;
      if (/\b(?:back(?:wards?)?|revers\w+|retrospect\w*|chronolog\w*|countdown|respectively|ISSN|extension|tel\.|descending|most recent first|differences?|compar\w+|gap|contrast\w*)\b/i.test(t) || DOUBT.test(t) || quoted(t, m.index)) continue;
      if (m[1] === '(' && !/\p{L}["')]?\s$/u.test(pre)) continue;
      put('DATE-03', 'B', p, a + m.index, a + m.index + m[0].length, `The period "${m[0].replace(/^\(/, '')}" ends before it starts.`, `Search for "${m[2]}" and check the two dates. They may be swapped, or one digit may be wrong.`);
    }
    // a stated length beside its own dates
    if (bce || DOUBT.test(t) || !inProse.has(p)) continue;
    for (const [re, f] of shapes) for (const m of t.matchAll(re)) {
      const g = f(m), n = toNumber(g.n), next = t.slice(m.index + m[0].length), pre = ` ${t.slice(Math.max(0, m.index - 24), m.index)}${g.pre}`;
      if (!n || n > 200 || (g.adj && !g.noun) || /^\s*(?:,|and|&|;|\/)\s*(?:again|from|between|then|\d|(?:and )?(?:January|February|March|April|May|June|July|August|September|October|November|December))/.test(next) || /\brespectively|\binterrupt|\bintermittent|\bwith (?:a )?(?:gap|break)|\bexcluding|\bexcept|\b(?:child(?:ren)?|boys|girls|experience|lease|contract|loan|bonds?|visa|licen[cs]e)\b/i.test(t) || quoted(t, m.index)) continue;
      if (/\b(?:about|around|roughly|nearly|almost|approximately|some|circa|close to|at least|at most|up to|more than|less than|under|fewer than|every|each|per|first|last|next|past|another|other|additional|aged?|sentenced?|imprison\w*|jail\w*|prison|minimum|maximum|or|to|and|by|number of)\s*(?:(?:the|a|an) )?$/i.test(pre)) continue;
      const pt = s => { const q = new RegExp(`^(?:(${MI})(?:,? )?)?(${Y})?(?:\\s?[-\u2013/]\\s?(\\d\\d))?$`, 'u').exec(s); return q && { m: q[1] ? mon(q[1]) : null, y: q[2] ? Number(q[2]) : null, f: q[3] != null }; }, x = pt(g.x), y = pt(g.y);
      if (!x || !y || !!x.m !== !!y.m) continue;
      let low, high; // the shortest and longest length the dates allow, in the stated unit
      if (x.m) {
        if (!y.y || (!x.y && g.unit === 'year')) continue;
        let d = y.m - x.m + (x.y ? (y.y - x.y) * 12 : 0); if (!x.y && d < 0) d += 12; if (d < 0) continue;
        low = d - 1; high = d + 1; if (g.unit === 'year') { low = low / 12 - 1; high = high / 12 + 1; } if (!x.y && n > 12) continue;
      } else { if (g.unit === 'month' || !x.y || !y.y || y.y < x.y) continue; low = y.y - x.y - 1; high = y.y + (y.f ? 1 : 0) - x.y + 1; }
      const over = /\bover (?:the |a |an )?$/i.test(pre);
      if (n > high) { /* too long for the dates */ } else if (n < low) { if (over || !(/^(?:from|\()$/i.test(g.how) && (/\bthe $/i.test(pre) || g.noun)) || /\b(?:within|during|of|includ\w+) (?:the |a |an )?$/i.test(pre)) continue; } else continue;
      const real = Math.max(1, x.m ? Math.round(g.unit === 'year' ? (low + high) / 2 : high) : high), s0 = m.index + (shapes[0][1] === f ? m[1].length : 0);
      put('DATE-04', 'B', p, a + s0, a + m.index + m[0].length, `The paper says ${g.n} ${g.unit}s, but the dates beside it, ${g.x} to ${g.y}, cover ${real === 1 ? `about one ${g.unit}` : `at most about ${real} ${g.unit}s`}.`, 'Count the time between the two dates, with and without the last one, and compare it with the length given.');
    }
  }

  // ---------- 4. the paper's own dates ----------
  const own = {}, first = (doc.lines || []).filter(l => l.page === doc.firstPage).map(l => l.t).join('\n');
  for (const m of first.matchAll(new RegExp(`(?:^|[\\n;,.|(] ?)(Received|Revised|Accepted|Published(?: online)?|First published)(?: online)?:? (?:on |in )?${DATE}`, 'giu'))) { const k = m[1].toLowerCase().split(' ')[0], d = iso(m, 2); if (d && d.length > 4 && !own[k]) own[k] = { d, text: m[0].replace(/^[\n;,.|( ]+/, '') }; }
  const firstP = body[0], ownOcc = o => ({ page: doc.firstPage, quote: o.text, at: [0, 0] });
  if (own.received && own.accepted && lo(own.received.d) > hi(own.accepted.d)) add('DATE-05', 'B', { occ: [ownOcc(own.received), ownOcc(own.accepted)], title: 'Accepted before it was received', gap: `The first page says "${own.received.text}" and "${own.accepted.text}", so the paper was accepted before it arrived.`, verify: 'Compare the two dates with the journal\'s web page for the article.' });
  const done = own.accepted || own.published || own.first;
  const WORK = /\b(?:field ?work|interviews?|surveys?|questionnaires?|focus groups?|data|observations?|participants?)\b/i, DID = '\\b(?:was|were) (?:\\p{L}+ly )?(?:conducted|carried out|collected|administered|undertaken|held|gathered|completed|interviewed|surveyed)\\b(?: \\p{L}+){0,4}?';
  const work = new RegExp(`(${DID}) (?:in|on|between|from|during) (?:the (?:months? of |period (?:from )?)?)?${DATE}(?:\\s?(?:to|and|until|[-\u2013])\\s?${DATE})?`, 'gu'), stated = [];
  for (const p of prose) if (['abstract', 'methods'].includes(p.cat)) for (const [a, b] of p.sents) { const t = p.text.slice(a, b); if (!WORK.test(t)) continue; for (const m of t.matchAll(work)) { const x = iso(m, 2), y = iso(m, 11) || x; if (x && !quoted(t, m.index)) stated.push({ p, s: a + m.index, e: a + m.index + m[0].length, t, x, y, cat: p.cat }); } }
  if (done) for (const s of stated) if (lo(s.x) > hi(done.d) && !/\b(?:will be|follow-up|later|subsequent|since publication|census|national)\b/i.test(s.t) && !/\b\p{Lu}\p{L}+(?: et al\.?)?,? \(?\d{4}[a-z]?\)/u.test(s.t)) put('DATE-05', 'B', s.p, s.s, s.e, `The paper dates its data collection to ${say(s.x)}, and its first page says "${done.text}". Work cannot be reported before it is done.`, 'Check the dates in the methods against the dates on the first page.', { also: [ownOcc(done)], title: 'Data collected after the paper was accepted' });
  const ab = stated.filter(s => s.cat === 'abstract'), me = stated.filter(s => s.cat === 'methods'), ROUND = /\b(?:rounds?|waves?|phases?|stages?|pilots?|first|second|third|follow-up|again|additional|further|earlier|previous|later|revisit\w*|returned|initial|preliminary|secondary|NFHS|NSS|census|national|et al|two (?:periods|surveys|sets)|both)\b/i;
  const kind = s => (/\binterview|focus group/i.test(s.t) ? 'i' : '') + (/\bsurvey|questionnaire/i.test(s.t) ? 's' : '') + (/\bfield ?work|observation/i.test(s.t) ? 'f' : '');
  if (ab.length === 1 && me.length === 1 && kind(ab[0]) && kind(ab[0]) === kind(me[0]) && (hi(ab[0].y) < lo(me[0].x) || hi(me[0].y) < lo(ab[0].x)) && ![ab[0], me[0]].some(s => ROUND.test(s.t)) && !ROUND.test(me[0].p.text.replace(/\bfirst\b/gi, '')))
    put('DATE-06', 'B', me[0].p, me[0].s, me[0].e, `The abstract dates this work to ${say(ab[0].x)}${ab[0].y !== ab[0].x ? ` to ${say(ab[0].y)}` : ''}, and the methods date it to ${say(me[0].x)}${me[0].y !== me[0].x ? ` to ${say(me[0].y)}` : ''}.`, 'Read both sentences. If there were two rounds of work, the paper should say so.', { also: [occ(ab[0].p, ab[0].s, ab[0].e, 28)] });
  // works listed that are newer than the paper
  const shown = own.published || own.first || own.accepted, top = Math.max(...Object.values(own).map(o => Number(o.d.slice(0, 4))));
  if (shown) for (const r of list) { const y = Number(r.year); if (!y || y <= top + (own.published || own.first ? 1 : 2) || y > 2049 || !r.cites?.length || !new RegExp(`[(,.] ?${y}[a-z]?[).,;]`).test(r.raw) || /\b(?:forthcoming|in press|online first|ahead of print|advance (?:online|access)|early (?:view|access)|under review|accepted|n\.d\.|vision|agenda|projections?|updated|accessed|retrieved)\b/i.test(r.raw)) continue;
    add('DATE-05', 'B', { occ: [{ page: r.page, quote: r.raw.slice(0, 150), at: [r.lines[0], 0] }, ownOcc(shown)], title: 'Cited work is newer than the paper', gap: `${r.label} is dated ${y}, and the first page says "${shown.text}".`, verify: 'Look up the work and check its year.' }); }

  // ---------- 5. laws and surveys in the packs ----------
  const ELSEWHERE = /\b(?:Andhra|Arunachal|Assam|Bihar|Chhattisgarh|Delhi|Goa|Gujarat|Haryana|Himachal|Jharkhand|Jammu|Kashmir|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Orissa|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal|Pakistan|Bangladesh|Sri Lanka|Nepal|Bhutan|Myanmar|Burma|Singapore|Malaysia|Kenya|Nigeria|Uganda|South Africa|Australia|Canada|Ireland|Scotland|states?|provinc\w+)\b/;
  const cut = s => String(s).replace(/,? (?:of )?\(?(?:1[6-9]|20)\d\d\)?.*$/, '').replace(/^(?:the )/i, '').trim(), isLaw = s => /(?:Act|Sanhita|Adhiniyam|Code|Rights|Women|Disabilities)$/.test(s) && !/^(?:Act|Code)$/.test(s);
  const ABROAD = /\b(?:Pakistan|Bangladesh|Sri Lanka|Nepal|Bhutan|Myanmar|Burma|Singapore|Malaysia|Kenya|Nigeria|Uganda|South Africa|Australia|Canada|Ireland|New Zealand|Ghana)\b/;
  for (const k of [...(events?.laws || []), ...(events?.acts || [])]) {
    const st = k.names ? { title: k.title, aliases: k.names, pack: 'Dates list:', source_url: k.url } : packs.flatMap(p => (p.statutes || []).map(s => ({ ...s, pack: p.pack_id }))).find(s => s.code === k.code); if (!st || st.verification?.unverified_fields?.some(u => /title|enacted/.test(u))) continue;
    const { verification, current_as_of, source_url, flag_rule, ...rec } = st, years = new Set([...k.also, ...(JSON.stringify(rec).match(/(?<!\d)(?:1[6-9]|20)\d\d(?!\d)/g) || []).map(Number)]);
    const names = uniq([st.title, ...(st.aliases || [])].map(cut)).filter(x => k.names || isLaw(x)).sort((a, b) => b.length - a.length), right = (String(st.title).match(/(?:1[6-9]|20)\d\d/) || [String(st.enacted || '').slice(0, 4)])[0]; if (!names.length || !right) continue;
    const NM = `(?:${names.map(n => escRe(n).replace(/\\?[ -]/g, '[ \u2013-]').replace(/\\?,/g, ',?')).join('|')})(?: \\([A-Z]{2,8}\\))?`;
    const res = [`(?<![\\p{L}-])${NM}(?:,? of |, ?| |(?<!Code|Sanhita|Adhiniyam) \\()(${Y})${END}`, `\\b(?:enacted|passed|adopted) (?:the )?${NM} in (${Y})${END}`, `(?<![\\p{L}-])${NM} was (?:enacted|passed|adopted)(?: by (?:the )?(?:Indian )?(?:Parliament|Congress|General Assembly|Lok Sabha))? in (${Y})${END}`].map(r => new RegExp(r, 'gu'));
    for (const p of body) { if (!names.some(n => p.text.includes(n.split(' ')[0]))) continue; for (const re of res) for (const m of p.text.matchAll(re)) {
      const y = Number(m[1]), loose = k.strict && years.has(y) && !k.also.includes(y) && Math.abs(y - Number(right)) > 1 && /Act(?: \([A-Z]{2,8}\))?,? \d{4}$/.test(m[0]); if (years.has(y) && !loose) continue;
      // a year that belongs to a later change is still wrong inside the title, unless the passage speaks of the change
      if (loose && (/\bamend/i.test(p.text) || ABROAD.test(doc.mainText))) continue;
      const [a, b] = at(p, m.index), s = p.text.slice(a, b), rest = p.text.slice(a, m.index) + ' ' + p.text.slice(m.index + m[0].length, b), prev = (p.text.slice(a, m.index).match(/([\p{L}'.]+) (?:the )?$/u) || [])[1] || '';
      if (/^\p{Lu}/u.test(prev) && a + s.indexOf(prev) !== a && !/^(?:The|Indian?|India's|Under|In|And|Parliament|Congress|Union|Central)$/.test(prev)) continue;
      if (/\bamend|\bratif|\baccede|\b[Pp]rotocol|\b[Gg]eneral (?:[Cc]omment|[Rr]ecommendation)|\b(?:[Bb]ill|[Dd]raft|[Oo]rdinance|[Rr]ules|[Rr]eport|[Cc]ommentary|edition|reprint)\b/.test(rest) || (k.names ? ABROAD : ELSEWHERE).test(rest) || DOUBT.test(rest) || quoted(p.text, m.index)) continue;
      if (list.some(r => Number(r.year) === y && names.some(n => r.raw.includes(n)))) continue;
      put('DATE-07', 'B', p, m.index, m.index + m[0].length, `The paper dates this law to ${y}. The law on record is ${st.title}${String(st.title).includes(right) ? '' : ` (${right})`}, and ${loose ? `${y} is not the year in its title` : `no change to it in our list is dated ${y}`}.`, `Open the official text and check the year in the title.`, { confidence: 'schema_match', source: { label: k.names ? st.title : st.pack + ' ' + st.title, url: st.source_url || '' } });
    } }
  }
  for (const r of events?.rounds || []) {
    const num = r.id.match(/\d+/)[0], nss = /^NSS/.test(r.id), NM = nss ? `(?:NSSO?(?:'s)? ${num}th [Rr]ound|${num}th [Rr]ound of (?:the )?NSSO?)` : `(?:NFHS[- ]?${num}|National Family Health Survey[- ]${num}|National Family Health Survey \\(NFHS[- ]?${num}\\))`;
    for (const p of body) for (const m of p.text.matchAll(new RegExp(`(?<![\\p{L}\\d])${NM}(,? \\(| of | for | in |,? conducted in | data \\()(${Y})(?:\\s?[-\u2013/]\\s?(\\d{2}|\\d{4}))?(?=\\)|[.,;]? (?!and|to)|[.;]|$)(?![\\d/])`, 'gu'))) {
      const y0 = Number(m[2]), y1 = m[3] ? Number(m[3].length === 2 ? m[2].slice(0, 2) + m[3] : m[3]) : null; if (!y1 && !/conducted/.test(m[1])) continue; // one year alone is often the year of the report
      if ((y1 || y0) < y0 || (y0 <= r.to && (y1 || y0) >= r.from)) continue;
      const s = p.text.slice(...at(p, m.index)); if (/(?:NFHS[- ]?\d?|NSSO?|[Rr]ounds?|\d(?:th|rd|st|nd)|Survey[- ]?\d?) ?(?:,|and|to|&|\/|[-\u2013]) ?(?:the )?$/.test(p.text.slice(0, m.index)) || /\brespectively\b/i.test(s) || DOUBT.test(s) || quoted(p.text, m.index)) continue;
      const ds = packs.flatMap(k => k.datasets || []).find(d => (d.aliases || []).some(a => a.replace(/\W/g, '') === r.id.replace(/\W/g, '') || (nss && a === `NSS ${num}th round`)));
      put('DATE-08', 'B', p, m.index, m.index + m[0].length, `The paper dates this survey to ${m[2]}${m[3] ? '-' + m[3] : ''}. The ${r.name}, ran in ${r.from}${r.to !== r.from ? ` to ${r.to}` : ''}.`, 'Check the round number and the years on the survey\'s own page. One of the two is off.', { confidence: 'schema_match', source: { label: r.name, url: r.url || ds?.source_url || '' } });
    }
  }
  const cen = events?.census_in; if (cen) for (const p of body) for (const m of p.text.matchAll(new RegExp(`\\b(?:(${Y}) (?:Census of India|Indian (?:decennial )?[Cc]ensus|decennial [Cc]ensus of India)|(?:the|from|to) Census of India,? (${Y}))(?![\\d/]|[-\u2013]\\d)(?!\\)| (?:report|publication|[Tt]ables?|[Aa]tlas|[Hh]andbook|paper|volume))`, 'gu'))) {
    const y = Number(m[1] || m[2]); if (cen.valid.includes(y) || y < 1871) continue; const i = m.index, s = p.text.slice(...at(p, i));
    if (/[("]$/.test(p.text.slice(0, i).trimEnd()) || (p.text.slice(0, i).match(/\(/g) || []).length > (p.text.slice(0, i).match(/\)/g) || []).length || DOUBT.test(s) || /\b(?:provisional|released|published|caste|economic|livestock|agricultur\w+|mid-decade|sample)\b/i.test(s) || quoted(p.text, i) || list.some(r => Number(r.year) === y && /census|registrar general/i.test(r.raw))) continue;
    put('DATE-08', 'B', p, i, i + m[0].length, `The paper names a census of India in ${y}. The census of India has been taken in years ending in 1, up to 2011, and the next one is dated 2027.`, 'Check which census the figures come from.', { confidence: 'schema_match', title: 'Census year that did not happen', source: { label: 'Census of India', url: cen.url } });
  }

  // ---------- 6. well known events ----------
  const ctx = /\b(?:anniversar\w+|commemorat\w+|centenary|would have|had it|if the|if it|remake|documentary|exhibition|memorial|re-?enact\w*)\b/i;
  const dated = events ? prose.flatMap(p => p.sents.filter(([a, b]) => { const t = p.text.slice(a, b); return t.length <= 900 && /\d{4}/.test(t) && !DOUBT.test(t) && !ctx.test(t); }).map(([a, b]) => ({ p, a, t: p.text.slice(a, b) }))) : [];
  for (const d of dated) d.pub = /\bpublished\b/i.test(d.t);
  for (const ev of events?.events || []) {
    if (ev.need && !new RegExp(ev.need).test(doc.mainText)) continue;
    const [d0, d1 = d0] = ev.d.split('/'), ok = [[d0, d1], ...(ev.alt || []).map(([d]) => [d, d])], y0 = Number(d0.slice(0, 4)), y1 = Number(d1.slice(0, 4));
    // a date is right when it overlaps the event or one of the other accepted dates
    const right = g => ok.some(([a, b]) => lo(g) <= hi(b) && hi(g) >= lo(a)) || near1(g, d0) || near1(g, d1), stop = ev.x ? new RegExp(`\\b(?:${ev.x})\\b`, 'i') : null;
    const n = ev.n?.length ? `(?:${ev.n.join('|')})` : null, subj = (ev.s || []).map(([s, v]) => `(?:${s})(?: \\([A-Z]{2,8}\\))? (?:${v})`), L = '(?<![\\p{L}\\d]|[\\p{L}]-)', HOLD = '(?: (?:in|at|by|near) (?:the )?\\p{Lu}[\\p{L}]+(?: \\p{Lu}[\\p{L}]+){0,2})?';
    const AFT = '(?! (?:or|for|prices|terms|edition|film|novel)\\b| in (?:the )?\\p{Lu})', ON = `(?:in|on) (?:${WD},? )?`, P = [];
    if (n) {
      P.push([`${L}${n}${HOLD} \\((?:on |in )?${DATE}\\)`, 1], [`\\b(?:[Tt]he )${DATE} ${n}(?=[.,;:)]|$| (?:and|was|is|that|which|in|by|had|to|as|marked|led|changed|when|who)\\b)`, 1],
        [`(?:^|[;:] |\\bthat |\\bwhether |\\bhow )["']?(?:[Tt]he )?${n}${HOLD} ${ON}${DATE}${AFT}`, 1],
        [`\\b(?:culminat\\w+ (?:in|with)|ended (?:in|with)|le(?:d|ading|ads) to|result(?:ed|ing) in|beg[au]n with|marked by|until|up to|witness(?:ed|ing)|saw|brought about) (?:the )?${n}${HOLD} ${ON}${DATE}${AFT}`, 1],
        [`${L}${n}${HOLD} (?:took place|occurred|happened|was (?:held|signed|launched|announced|delivered)|began|dates? (?:from|to)) (?:${ON}|from )?${DATE}${AFT}`, 1], [`${L}${n} of ${DATE}${AFT}`, 1],
        [`^(?:After|Since|Following) (?:the )?${n}${HOLD} (?:in|on) ${DATE},`, 2]);
    }
    if (subj.length) P.push([`${L}(?:${subj.join('|')})(?: by (?:an? |the )?(?:(?!\\p{L}+ed )[\\p{L}-]+ ){0,2}(?:(?!\\p{L}+ed )[\\p{L}-]+))?(?: from (?:the )?(?:Britain|British(?: rule)?|Great Britain|Pakistan|colonial rule|France|prison))?${HOLD} ${ON}${DATE}${AFT}`, 1]);
    // looser links between a name and its date: "N, decided in DATE", "N was handed down in DATE", "Published in DATE, N", "the DATE ruling in N"
    const nb = [...(ev.n || []), ...(ev.b || [])].join('|'), BY = '(?: by (?:an? |the )?(?:(?!in |on )[\\p{L}-]+ ){0,5}?(?:(?!in |on )[\\p{L}-]+))?', VB = ev.b ? '(?:decided|handed down|delivered)' : `(?:held|fought|signed|launched|announced|declared|imposed|reached|decided|delivered${ev.pub ? '|published|issued|released|presented' : ''})`;
    if (nb) {
      P.push([`${L}(?:${nb})${HOLD},? (?:which (?:was|were|had been) |that was )?(?:first |finally |formally )?${VB}${BY} ${ON}${DATE}${AFT}`, 3], [`${L}(?:${nb})${HOLD}(?:, (?:in|at|by|for) which [^,;.]{5,140},)? (?:was|were|had been) (?:first |finally |formally )?${VB}${BY} ${ON}${DATE}${AFT}`, 4], [`^${VB[0] === '(' ? `(?:${VB.slice(3, -1).split('|').map(v => v[0].toUpperCase() + v.slice(1)).join('|')})` : ''}${BY} ${ON}${DATE}, (?:the )?(?:${nb})(?![\\p{L}])`, 1]);
      if (ev.b) P.push([`\\b[Tt]he ${DATE} (?:decision|ruling|judge?ment|verdict) (?:in|of) (?:the )?(?:${nb})(?![\\p{L}])`, 1], [`\\bCourt (?:had )?(?:decided|ruled in) (?:${nb})(?: v(?:s?\\.?|ersus) (?:the )?(?:\\p{Lu}[\\p{L}.]+ ?(?:of )?){1,4}?)? ?${ON}${DATE}`, 1], [`${L}(?:${ev.b.join('|')}) \\((${Y})\\)`, 5]);
      // "recalls N in DATE" and "N in DATE, when ..." tie the date to the event
      if (n) P.push([`\\b(?:recall(?:s|ed|ing)?|remember(?:s|ed|ing)?|commemorat(?:es|ed|ing)|marks?|mourn(?:s|ed|ing)?) (?:the )?${n}${HOLD} ${ON}${DATE}${AFT}`, 1], [`${L}${n}${HOLD} ${ON}${DATE}, (?:when|in which|at which)\\b`, 4]);
      if (ev.day) P.push([`\\b[Tt]he (?:${ev.day}),? (?:\\(|of |on |was )?${DATE}`, 6]);
    }
    const key = [...(ev.n || []), ...(ev.b || []), ...(ev.day ? [ev.day] : []), ...(ev.s || []).map(s => s[0]), ...(ev.r || [])], keyRe = new RegExp(key.join('|'), 'u'), here = dated.filter(d => keyRe.test(d.t)); if (!here.length) continue;
    const RX = P.map(([re, mode]) => [new RegExp(re, 'gu'), mode]);
    const say2 = ev.d.includes('/') ? `${say(d0)} to ${say(d1)}` : say(d0), src = { label: ev.name, url: ev.url };
    for (const { p, a, t, pub } of here) {
      if (pub && !ev.pub) continue;
      for (const [re, mode] of RX) for (const m of t.matchAll(re)) {
        const g = mode === 5 ? m[1] : iso(m, 1); if (!g || (ev.month && g.length < 7) || (mode === 6 ? g === d0 : right(g)) || quoted(t, m.index)) continue;
        const y = Number(g.slice(0, 4)); if (ev.near && (y < y0 - ev.near || y > y1 + ev.near)) continue;
        if (mode === 2 && hi(g) >= lo(d0)) continue; // "After X in 1993, ..." can mean what followed in 1993
        if (stop?.test(t)) continue;
        const pre = t.slice(Math.max(0, m.index - 40), m.index), post = t.slice(m.index + m[0].length);
        // "the inquiry into N, announced in DATE" dates the inquiry; "Unlike N, decided in DATE, M ..." may date M
        if (mode === 3 && !ev.b && /\b(?:on|about|into|of|for|over|regarding|called) (?:the |a )?$/i.test(pre)) continue;
        if (mode === 3 && /^(?:Unlike|Before|After|Since|Following|Like|In contrast|Despite|Given|Citing|Applying|Relying)\b/.test(t) && /^,? (?:the |in )?\p{Lu}/u.test(post)) continue;
        if (mode === 4 && /\b(?:on|about|into|of|for|over|after|to|from|since|before|and|in|with|by) (?:the |a )?$/i.test(pre)) continue;
        if (mode === 6 && (g.length < 10 || g.slice(5) !== d0.slice(5))) continue; // same day and month, another year
        // the right year in the same sentence usually means the paper knows it and is saying something else
        if (y !== y0 && [...t.matchAll(/(?<!\d)(?:1[5-9]|20)\d\d(?!\d)/g)].some(q => Number(q[0]) >= y0 && Number(q[0]) <= y1)) continue;
        if (list.some(r => Number(r.year) === y && new RegExp(ev.n?.join('|') || '$^', 'u').test(r.raw) && /\($/.test(m[0].slice(0, m[0].indexOf(String(y))).replace(/\s*$/, '')))) continue;
        put('DATE-09', 'B', p, a + m.index, a + m.index + m[0].length, `The sentence dates this event to ${say(g)}. Our list gives ${say2} for: ${ev.name}.`, 'Open the source below and a second history of the event, then check the sentence.', { confidence: 'schema_match', source: src });
      }
      if (ev.r && ev.span) for (const m of t.matchAll(new RegExp(`${L}(?:${ev.r.join('|')}) \\((${Y})\\s?[-\u2013]\\s?(\\d{4}|\\d\\d)\\)`, 'gu'))) {
        const s = Number(m[1]), e = Number(m[2].length === 2 ? m[1].slice(0, 2) + m[2] : m[2]), alts = (ev.alt || []).map(x => Number(x[0].slice(0, 4)));
        if (e < s || stop?.test(t) || Math.abs(s - ev.span[0]) > 5 || (s >= ev.span[0] && (e <= ev.span[1] || alts.includes(e)))) continue;
        put('DATE-09', 'B', p, a + m.index, a + m.index + m[0].length, `The sentence gives ${s} to ${e}. ${ev.name.replace(/^(?:Start|End) of/, 'The dates of')} on record are within ${ev.id === 'WW2_END' ? 1939 : ev.span[0]} to ${ev.span[1]}.`, 'Open the source below and check both years.', { confidence: 'schema_match', source: src });
      }
    }
  }

  // a judgment cannot be later than the law report in which the same paper cites it
  const REPORT = `(?:\\((${Y})\\) \\d+ (?:SCC|SCR|Supp)|AIR (${Y}) [A-Z]|\\[(${Y})\\] (?:\\d+ )?(?:UKSC|UKHL|EWCA|EWHC|AC|QB|KB|WLR|All ER|SCR|INSC)|\\d+ (?:U\\.? ?S\\.?|S\\. ?Ct\\.) \\d+ \\((${Y})\\))`, cases = new Map();
  for (const text of [...doc.paras.map(p => p.text), ...list.map(r => r.raw)]) for (const m of text.matchAll(new RegExp(`((?:\\p{Lu}[\\p{L}'.-]*|&|and|of|the)(?: (?:\\p{Lu}[\\p{L}'.-]*|&|and|of|the)){0,8}) v(?:s?\\.?|ersus) [^;()\\[\\]]{2,90}?,? ${REPORT}`, 'gu'))) {
    const y = Number(m[2] || m[3] || m[4] || m[5]), w = m[1].replace(/^(?:In|See|The|And|Also|Cf\.?|But|Following|Citing) /, '').split(' ');
    if (/^(?:State|Union|Commissioner|People's|Director|Secretary|Board|Municipal|Minister|Attorney|United|Government|All|R\.?|Regina|Rex|Ex|National|Indian|India|Central|Supreme|Workmen|Management|Food|City|County|Corporation|University|Society|Association)$/.test(w[0])) continue;
    for (const k of uniq([w.join(' '), w.length > 2 ? w.slice(0, 2).join(' ') : '', w.length > 3 ? w.slice(0, 3).join(' ') : ''])) if (k.length > 3 && !/(?:^| )(?:and|of|the|&|\p{L}\.?)$/u.test(k)) cases.set(k, Math.max(y, cases.get(k) || 0));
  }
  if (cases.size) {
    const NMS = [...cases.keys()].sort((a, b) => b.length - a.length).map(escRe).join('|'), DEC = '(?:decided|handed down|delivered)', re = new RegExp(`(?<![\\p{L}\\d-])(${NMS})(?: v(?:s?\\.?|ersus) \\p{Lu}[\\p{L}.' ]{1,60}?)?(?:,? (?:which (?:was|were|had been) )?${DEC}| (?:was|had been) ${DEC})(?: by (?:(?!in |on )[\\p{L}-]+ ){1,7}?| )(?:in|on) ${DATE}`, 'gu');
    for (const p of body) for (const m of p.text.matchAll(re)) {
      const g = iso(m, 2), rep = cases.get(m[1]), [a, b] = at(p, m.index), t = p.text.slice(a, b); if (!g || Number(g.slice(0, 4)) <= rep || DOUBT.test(t) || quoted(p.text, m.index) || /\b(?:review|curative|second|later|remand\w*|again|overrul\w*)\b/i.test(t) || (/^(?:Unlike|Before|After|Since|Following|Like|In contrast|Despite|Citing|Applying|Relying)\b/.test(t) && /^,? (?:the |in )?\p{Lu}/u.test(p.text.slice(m.index + m[0].length)))) continue;
      put('DATE-09', 'B', p, m.index, m.index + m[0].length, `The sentence dates this judgment to ${say(g)}, and the paper's own citation of ${m[1]} is to a law report of ${rep}. A report cannot come before the judgment.`, 'Open the law report and check the date of the judgment.', { title: 'Judgment dated after its own report', confidence: 'needs_check' });
    }
  }

  // ---------- 6b. a printed lifespan against the same life in the text ----------
  const TTL = '(?:Archbishop|Cardinal|Governor|Mr|Mrs|Ms|Miss|Dr|Sir|Lord|Lady|Dame|Prof(?:essor)?|Rev(?:erend)?|Alderman|Councillor|Captain|Colonel|General|Major|Judge|Justice|President|Bishop|Father|Pandit|Maulana|Begum|Rai Bahadur|Khan Bahadur|Babu|Shri|Smt)\\.?', lives = [];
  const KIN = /\b(?:father|mother|brother|sister|son|daughter|wife|widow|husband|uncle|aunt|cousin|nephew|grand\w+|namesake|junior|jr|senior|younger|elder|friend|colleague|successor|whose|reign\w*|dynasty)\b/i, AFTERLIFE = /\b(?:posthum\w*|ghost|statue|remains|body|ashes|portrait|memorial|in (?:his|her) memory|funeral|estate|will|played by|character|dream\w*|reprint\w*|translat\w*|edition)\b/i;
  for (const p of body) for (const m of p.text.matchAll(new RegExp(`((?:\\p{Lu}[\\p{L}'.-]* ){0,4})(\\p{Lu}\\p{Ll}[\\p{L}'-]+) \\((${Y})\\s?[-\u2013]\\s?(${Y})\\)`, 'gu'))) { const s = Number(m[3]), e = Number(m[4]); if (e - s >= 30 && e - s <= 105 && !quoted(p.text, m.index)) lives.push({ p, sur: m[2], given: m[1].trim(), s, e, i: m.index, n: m[0].length }); }
  for (const l of lives) {
    if (lives.some(o => o !== l && o.sur === l.sur) || /^(?:School|College|University|Society|Association|Company|Party|Congress|League|Union|Press|Institute|Mission|Movement|Church|Club|Museum|Library|Hospital|Empire|Raj|Era|Period|War|Journal|Magazine|Times|Gazette|Court|Board|Council|House|Street|Road|India|Britain|Committee|Commission)$/.test(l.sur)) continue;
    const sur = escRe(l.sur), named = [...doc.mainText.matchAll(new RegExp(`(\\p{Lu}[\\p{L}'.-]*) ${sur}(?![\\p{L}-])`, 'gu'))].map(m => m[1]).filter(w => !new RegExp(`^${TTL}$`).test(w) && !/^(?:In|On|By|The|When|As|For|But|And|After|Before|While|Here|Late|Young|Old|That|If|To|Of|At|With|Both|Since|Although|Though|Poor|Once|Then)$/.test(w));
    if (uniq(named.map(w => w[0])).length > 1 || named.some(w => /^(?:Mrs|Miss|Lady)/.test(w)) !== /^(?:Mrs|Miss|Lady)/.test(l.given) || new RegExp(`\\b(?:Mrs|Miss|Lady) ${sur}\\b`).test(doc.mainText) !== /\b(?:Mrs|Miss|Lady)\b/.test(l.given)) continue;
    const often = (doc.mainText.match(new RegExp(`(?<![\\p{L}])${sur}(?![\\p{L}-])`, 'gu')) || []).length, WHO = `(?:${TTL} )?(?:\\p{Lu}[\\p{L}.]* ){0,2}?${sur}`, IN = `(?:in|on) (?:${WD},? )?`;
    const DIED = '(?:died|had died|passed away|was (?:assassinated|murdered|executed|hanged|killed))', MID = '(?:,? (?:suddenly|peacefully|at home|aged \\p{L}+(?:-\\p{L}+)?|aged \\d+|(?:in|at) \\p{Lu}\\p{L}+))?,? ';
    const ACT = '(?:rose|spoke|addressed|visited|resigned|attended|presided|joined|travelled|went|stood|walked|met|moved|retired|married|testified|complained|was (?:elected|re-elected|appointed|arrested|interviewed|knighted|present)|told (?:the|a|an|his|her|me))(?![\\p{L}])';
    const RX = [[`(?<![\\p{L}])${WHO} ${DIED}${MID}${IN}${DATE}`, 'd'], [`(?<![\\p{L}])(?:[Hh]e|[Ss]he) ${DIED}${MID}${IN}${DATE}`, 'p'], [`(?:^|[;:,] )(?:[Ww]hen )?(?:[Ii]n|[Oo]n) ${DATE},? ${WHO} ${ACT}`, 'a'], [`(?:^|[;:,] )${WHO} ${ACT}(?: (?!in |on |from |before |after |that |who |which )[\\p{L}]+){0,6} ${IN}${DATE}`, 'a']].map(([re, k]) => [new RegExp(re, 'gu'), k]);
    // "Sir A. B. (1660-1753) kept ... . When in 1755 he walked ...": the next sentence, with no other name in between
    if (inProse.has(l.p)) { const q = l.p.sents.findIndex(([a, b]) => l.i >= a && l.i < b), nx = l.p.sents[q + 1], tl = (l.given.match(new RegExp(`(?:^| )(${TTL})(?= |$)`, 'u')) || [])[1];
      if (q >= 0 && nx) { const gapT = l.p.text.slice(l.i + l.n, l.p.sents[q][1]), t = l.p.text.slice(...nx), HE = `(?:[Hh]e|[Ss]he${tl && tl.length > 4 ? `|the ${escRe(tl)}` : ''})`, DID = '(?:(?!published|appeared|continued|remained|inspired|influenced|seemed|died|buried|honou?red|remembered|celebrated|proved|needed|received|featured)[\\p{L}]{2,}ed|went|spoke|wrote|stood|met|told|gave|took|left|came|sat|began|built|sold|bought|led)(?![\\p{L}])';
        const m = [`^(?:[Ww]hen )?[IiOo]n ${DATE},? ${HE} ${DID}`, `^(?:[Ww]hen )?${HE} ${DID}(?: (?!that |who |which |before |after |from )[\\p{L}'-]+){0,6} (?:in|on) ${DATE}`].map(re => new RegExp(re, 'u').exec(t)).find(Boolean), y = m && Number((iso(m, 1) || '0').slice(0, 4));
        if (m && y > l.e && y <= l.e + 60 && !/\p{Lu}/u.test(gapT.replace(/ (?:January|February|March|April|May|June|July|August|September|October|November|December)\b/g, '')) && (/ the \p{Lu}|^(?:When |when )?the \p{Lu}/u.test(m[0]) || !/\b(?:also|and|with|his|her) \p{Lu}/u.test(l.p.text.slice(l.p.sents[q][0], l.i))) && ![gapT, t.replace(/\bvisited the memorial\b/, '')].some(x => KIN.test(x) || AFTERLIFE.test(x) || DOUBT.test(x)) && !quoted(l.p.text, nx[0]))
          put('DATE-06', / the \p{Lu}|^(?:When )?the \p{Lu}/u.test(m[0]) ? 'C' : 'B', l.p, nx[0] + m.index, nx[0] + m.index + m[0].length, `The paper gives this person the years ${l.s} to ${l.e}, and the next sentence seems to have the same person active in ${y}, after that death.`, 'Check who the sentence is about, then look up the year of death in a dictionary of biography or an obituary.', { confidence: 'needs_check', title: 'Dates of one life do not agree', also: [occ(l.p, l.i, l.i + l.n, 20)] });
      } }
    for (const p of prose) for (const [a, b] of p.sents) {
      const t = p.text.slice(a, b); if (!/\d{4}/.test(t) || DOUBT.test(t) || KIN.test(t)) continue;
      for (const [re, k] of RX) for (const m of t.matchAll(re)) {
        const g = iso(m, 1), y = g && Number(g.slice(0, 4)); if (!y || quoted(t, m.index) || new RegExp(`(?<!\\d)${l.e}(?!\\d)`).test(t)) continue;
        if (k === 'a' && !l.given && !named.length) continue;
        if (k === 'a' ? y <= l.e || y > l.e + 60 || AFTERLIFE.test(t) : y === l.e || y < l.s) continue;
        if (k === 'p') { // "he" is taken as this person only if the paper is about one person and no one else is named nearby
          const q = prose[prose.indexOf(p) - 1], back = (q ? q.text + ' ' : '') + p.text.slice(0, a + m.index), i = back.lastIndexOf(l.sur); if (lives.length > 1 || often < 8 || i < 0 || KIN.test(back) || /(?!(?:What|When|The|In|On|By|At|For|But|And|That|This|If|As|Both|After|Before|With|From|To|Of|While|Where|Like|Since|Neither|Either|Only|Even) )\b\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+/u.test(back.slice(i)) || /\b(?:character|hero|novel's|protagonist)\b/i.test(t)) continue;
        }
        put('DATE-06', 'B', p, a + m.index, a + m.index + m[0].length, `The paper gives this person the years ${l.s} to ${l.e}, and this sentence ${k === 'a' ? `has the same name active in ${y}, after that death` : `puts the death in ${y}`}.`, 'Check that both places mean the same person, then look up the year of death in a dictionary of biography or an obituary.', { confidence: 'needs_check', title: 'Dates of one life do not agree', also: [occ(l.p, l.i, l.i + l.n, 20)] });
      }
    }
  }

  // ---------- 7. first publication of classic works ----------
  for (const w of canon?.works || []) {
    const sur = String(w.author).split(',')[0].trim(), abroad = w.original_language && !/^english/i.test(w.original_language);
    // a later reprint is not a first publication, but the first translation or first edition in another country can be
    const eds = w.editions || [], en = Math.min(...eds.filter(e => e.translator).map(e => Number(e.year))), yrs = [w.original_year, abroad && w.common_reprint_year, ...eds.filter(e => /\b(?:first|original|revised|second|expanded|new edition)\b/i.test(e.note || '') || (abroad && Number(e.year) <= en)).map(e => e.year)].filter(Boolean).map(Number), all = (w.accepted_years || []).map(Number); if (!w.original_year || w.original_year < 1500) continue;
    const ts = uniq([w.work, ...(w.title_variants || []), w.original_title].filter(x => x && x.length > 5)), okY = y => yrs.some(q => Math.abs(q - y) <= 1), T = `(?:${ts.map(escRe).join('|')})`;
    const gap = y => `The paper says this work was first published in ${y}. Our record of ${w.author}, ${w.work}, gives ${w.original_year}${all.includes(y) ? `. The year ${y} is a later edition` : ''}.`;
    const V = 'Look at the copyright page of the book, or a library catalogue, for the first year of publication.';
    for (const p of body) { if (!p.text.includes(sur)) continue; for (const m of p.text.matchAll(new RegExp(`${T}["']?,? ?\\(?(?:which |was |is |it was )*(?:first|originally) published (?:in )?(${Y})${END}`, 'gu'))) {
      const y = Number(m[1]), [a, b] = at(p, m.index), s = p.text.slice(a, b); if (okY(y) || !s.includes(sur) || DOUBT.test(s.replace(/\bnovel\b/gi, '')) || /\b(?:essay|chapter|lecture|serial\w*|translat\w*|excerpt|version)\b/i.test(s)) continue;
      put('DATE-10', 'B', p, m.index, m.index + m[0].length, gap(y), V, { confidence: 'schema_match' });
    } }
    for (const r of list) { const m = /\(?[Oo]riginal(?:ly)? (?:work )?published (?:in )?(\d{4})/.exec(r.raw); if (!m || okY(Number(m[1])) || !r.firstKeys?.includes(fold(sur)) || !ts.some(x => deaccent(r.raw.slice(0, m.index)).toLowerCase().includes(deaccent(x).toLowerCase())) || (r.raw.match(/\(\d{4}[a-z]?\)/g) || []).length > 1) continue; // two entries that ran together are left alone
      add('DATE-10', 'B', { occ: [{ page: r.page, quote: r.raw.slice(0, 200), at: [r.lines[0], 0] }], gap: gap(Number(m[1])), verify: V, confidence: 'schema_match' }); }
  }
}
