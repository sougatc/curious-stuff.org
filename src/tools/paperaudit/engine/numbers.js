// Arithmetic and statistics checks.
import { NUM, NUMWORD, toNumber, round, uniq } from './text.js';
import { points } from './lang.js';
import { W } from './lang/words.js';

const PCT = /(\d{1,3}(?:[.,]\d{1,2})?)\s?(?:%|per\s?cent\b|percent\b)/gi;
const UNIT = "(?:respondents?|participants?|interviewees?|informants?|interlocutors?|students?|women|men|people|persons|individuals|adults|youths?|children|households?|teachers?|workers?|farmers?|voters?|patients?|scholars?|households|families|employees|users|girls|boys|mothers|migrants|citizens|subjects|officials|activists|journalists|leaders|members|undergraduates|graduates|villagers|residents|schools|firms|companies|articles|documents|tweets|posts|cases|speeches|judgments|interviews|responses|questionnaires|observations)";
const PEOPLE = /respondent|participant|interviewee|informant|interlocutor|student|women|men|people|person|individual|adult|youth|children|household|teacher|worker|farmer|voter|patient|scholar|famil|employee|user|girl|boy|mother|migrant|citizen|subject|official|activist|journalist|leader|member|graduate|villager|resident|response|questionnaire/i;
const QUOTED_EN = /\((?:[^()]*\b(?:1[89]|20)\d{2}[a-z]?[^()]*)\)|\[\d{1,3}(?:[,\u2013-]\s*\d{1,3})*\]|\b(?:census|NFHS|NSSO|HCES|AISHE|PLFS|NCRB|IHDS|Pew|OECD|World Bank|UNESCO|according to|national average|nationally)\b/;
export const QUOTED = { test: t => W('quoted', QUOTED_EN).test(t) };
const CHANGE = /\b(?:increas|decreas|rose|risen|fell|fall(?:s|en|ing)?\b|grew|grow(?:s|th|ing)|declin|drop|jump|surge|up from|down from|higher than|lower than|compared (?:with|to)|as against|growth|inflation|interest rate|confidence (?:interval|level)|significan|margin of error|variance|percentage points?|discount|tax|GST|from \d[\d.,]*\s?(?:%|per cent) (?:in|to))/i;
const MULTI = /\b(?:multiple (?:responses?|answers?|options?|choices?|selections?)|select(?:ed)? all|all that appl(?:y|ied)|more than one (?:option|answer|response|reason|source|platform|choice)|could (?:choose|select|tick|pick|name|give|mention) (?:several|multiple|more|up to|all|any|two|three)|not mutually exclusive|do(?:es)? not (?:add|sum)|exceeds? 100|add(?:s)? (?:up )?to more than|overlap)/i;
const RESID = /\b(?:the rest|remaining|remainder|(?:others?|rest|some|several|few) (?:who )?(?:chose|preferred|declined|did|refused|did) not|did not (?:answer|respond|say|disclose|state|specify)|no (?:answer|response)|non-?response|prefer(?:red)? not|(?:chose|wished|opted) not|undisclosed|missing|not stated|unspecified|unknown|refused|declined)\b/i;

// in a paper with decimal commas, 1.200 is one thousand two hundred. Same length, so positions stay right.
const thousands = (doc, t) => doc.commaDecimal ? t.replace(/(?<![\d.,])(\d{1,3})\.(\d{3})(?![\d,])/g, '$1,$2') : t;
export function findSample(doc) {
  if (W('findSample', null)) return W('findSample')(doc);
  const cand = [];
  const reN = new RegExp(`(?:^|[^\\p{L}])[Nn]\\s*=\\s*(${NUM})`, 'gu');
  const reS = new RegExp(`\\b(?:sample(?: size)?|total)\\s+(?:size\\s+)?(?:of|was|is|comprised|consisted of|comprising|included|includes)\\s+(${NUM}|${NUMWORD})(?!\\s*(?:%|per cent|percent|\\.\\d|years?))`, 'giu');
  const reP = new RegExp(`\\b(?:participants?|respondents?|interviewees|informants?)\\s+(?:were|included|comprised|consisted of)\\s+(${NUM}|${NUMWORD})\\s+(?!%|per)`, 'giu');
  const reU = new RegExp(`\\b(${NUM}|${NUMWORD})\\s+(?:[\\p{L}-]+\\s+){0,4}?(${UNIT})\\b`, 'giu');
  const reV = new RegExp(`\\b(?:surveyed|interviewed|recruited|sampled|questioned|enrolled|polled|contacted)\\s+(?:a total of\\s+|about\\s+|approximately\\s+)?(${NUM}|${NUMWORD})\\s+(?:[\\p{L}-]+\\s+){0,3}?(${UNIT})`, 'giu');
  // any plural noun after a recruiting verb, for people the list above does not name ("we surveyed 48 shopkeepers")
  const NOTPPL = /^(?:\p{L}*-)?(?:months?|weeks?|years?|days|hours|minutes|seconds|districts|states|cities|towns|villages|countries|regions|wards|blocks|sites|pages|sections|sessions|topics|themes|items|questions|points|percent|times|parts|areas|places|books|papers|studies|variables|kilomet(?:re|er)s|acres|sources|events|issues|languages|types|groups|aspects|categories|stages|phases|rounds|periods|chapters|interviews|decades|centuries|was|has|this|its|across|various|previous|less|his|hours|libraries|hospitals|shops|markets|clinics)$/iu;
  const reG = new RegExp(`\\b(?:surveyed|interviewed|recruited|sampled|questioned|enrolled|polled|contacted|covered|selected|chose|spoke (?:to|with)|talked (?:to|with)|(?:survey|sample|interviews?) (?:of|with))\\s+(?:a total of\\s+|about\\s+|approximately\\s+|the\\s+)?(${NUM}|${NUMWORD})\\s+((?:(?!(?:and|of|in|from|who|were|was|for|at|to|with|over|on|per|or|by)\\b)[\\p{L}-]+\\s+){0,3}?)((?:[\\p{Ll}-]{2,}s|[\\p{Ll}-]*(?:men|women|people|folk|clergy|police)))(?![\\p{L}-])`, 'gu');
  const reH = new RegExp(`\\b(${NUM}|${NUMWORD})\\s+((?:(?!(?:and|of|in|from|who|were|was|for|at|to|with|over|on|per|or|by)\\b)[\\p{L}-]+\\s+){0,2}?)([\\p{Ll}-]{2,}s)\\s+(?:were\\s+(?:surveyed|interviewed|recruited|sampled|enrolled|polled|questioned)|took part|participated)\\b`, 'gu');
  const isUnit = new RegExp(`^${UNIT}$`, 'i');
  const w = { methods: 6, abstract: 5, results: 3, intro: 2 };
  const interviews = [];
  for (const p of doc.paras) {
    if (['notes', 'bio', 'appendix', 'front'].includes(p.cat)) continue;
    const base = (w[p.cat] || 1) * (p.small ? 0.4 : 1);
    for (const [s, e] of p.sents) {
      const t = thousands(doc, p.text.slice(s, e)), cited = QUOTED.test(t) && !/\bN\s*=/.test(t);
      const add = (v, idx, len, k, unit) => { const n = toNumber(v); if (n >= 3 && n < 2e7 && !(n >= 1900 && n <= 2099 && !/,/.test(v) && k < 5)) cand.push({ n, p, s: s + idx, e: s + idx + len, w: base * k * (cited ? 0.12 : 1), unit }); };
      for (const m of t.matchAll(reN)) add(m[1], m.index, m[0].length, m[0].includes('N') ? 6 : 3, null);
      for (const m of t.matchAll(reS)) add(m[1], m.index, m[0].length, 5, null);
      for (const m of t.matchAll(reP)) if (!/^\p{Lu}/u.test(t.slice(m.index + m[0].length)) && !/\b\d{1,3}\s+\p{L}+,\s*\d{1,3}\s+\p{L}+/u.test(t.slice(m.index))) add(m[1], m.index, m[0].length, 4, null);
      for (const m of t.matchAll(reV)) if (!/^(?:one|a)$/i.test(m[1])) add(m[1], m.index, m[0].length, 4, m[2].toLowerCase());
      if (['methods', 'abstract', 'intro', 'results'].includes(p.cat)) for (const re of [reG, reH]) for (const m of t.matchAll(re)) if (!isUnit.test(m[3]) && !NOTPPL.test(m[3]) && !/^(?:one|a)$/i.test(m[1]) && toNumber(m[1]) > 2 && !m[2].trim().split(/\s+/).some(x => NOTPPL.test(x) || isUnit.test(x))) add(m[1], m.index, m[0].length, 4, m[3].toLowerCase());
      const own = /\b(?:survey(?:ed)?|questionnaire|sample|recruit|interview|respon|participa|this study|we |our |I |data (?:were|was) collected|collected|Google Form|snowball|purposive)/i.test(t);
      for (const m of t.matchAll(reU)) {
        const before = t.slice(0, m.index), u = m[2].toLowerCase();
        if (/^\S+\s+(?:\S+\s+)*?(?:were|was|are|is|had|have|said|did|came|chose)\s/i.test(m[0])) continue; // "20 were women" is a part, never the whole
        if (/(?:of|among|between|aged?|over|under|than|article|section|table|figure|class|grade|phase|day|for|every|one in|in|about) $/i.test(before) && !/\b(?:sample of|total of|survey of|interviews? with|responses? (?:from|of)|data (?:from|of)|consist(?:s|ed|ing) of|with|group of|among the|study of|made up of|comprising of) $/i.test(before)) continue;
        if (/\b(?:each|every|per)\b[^,;]{0,40}$/i.test(before)) continue;
        if (/^interviews?$/.test(u)) { if (own || /interview/i.test(t)) interviews.push({ n: toNumber(m[1]), p, s: s + m.index, e: s + m.index + m[0].length, w: base * (cited ? 0.1 : 1) }); continue; }
        if (!PEOPLE.test(u) && !/article|document|tweet|post|case|speech|judgment|firm|school|compan/.test(u)) continue;
        add(m[1], m.index, m[0].length, (own ? 2.4 : 0.7) * (/respond|particip|response|questionnaire/.test(u) ? 1.6 : 1) * (/^(?:one|two|three|four|five|six)$/i.test(m[1]) ? 0.15 : 1), u);
      }
      for (const m of t.matchAll(new RegExp(`\\binterview(?:s|ed)?\\s+(?:were (?:conducted|held) )?(?:with\\s+)?(${NUM}|${NUMWORD})\\b(?!\\s*(?:%|per cent|minutes|hours|months|weeks|days))`, 'giu'))) if (!(toNumber(m[1]) > 1900 && toNumber(m[1]) < 2100)) interviews.push({ n: toNumber(m[1]), p, s: s + m.index, e: s + m.index + m[0].length, w: base * (cited ? 0.1 : 0.9) });
    }
  }
  const score = new Map(); for (const c of cand) score.set(c.n, (score.get(c.n) || 0) + c.w);
  // repeats of the same number add up, but a full sample is at least as large as its parts
  const ranked = [...score].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  let main = null;
  if (ranked.length && ranked[0][1] >= 4) { const n = ranked[0][0], evid = cand.filter(c => c.n === n).sort((a, b) => b.w - a.w || a.p.first - b.p.first)[0]; main = { n, ...evid, unit: cand.filter(c => c.n === n && c.unit).sort((a, b) => b.w - a.w)[0]?.unit || null, score: round(ranked[0][1], 1), stated: cand.some(c => c.n === n && c.w >= 8) }; }
  const iv = new Map(); for (const c of interviews) if (c.n >= 2 && c.n < 2000) iv.set(c.n, (iv.get(c.n) || 0) + c.w);
  const top = [...iv].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
  const interview = top && top[1] >= 1.5 ? { ...interviews.find(c => c.n === top[0]), n: top[0] } : null;
  return { main, interview: interview && main && interview.n === main.n ? { ...interview, same: true } : interview };
}

// ---- MATH-01: one split of the sample ----
const LABEL = s => s.replace(/^[\s,;:.)\]]+|[\s,;:.(\[]+$/g, '').replace(/^(?:(?:and|while|whereas|were|was|are|is|had|have|of|the|as|who|only|just|another|about|around|nearly|followed by|by|with|respondents?|participants?|identified|reported|belonged to|came from|came|pursuing(?: an?)?|were pursuing(?: an?)?|from|to|said|answered|were from)\s+)+/gi, '').replace(/\b(?:and|while|whereas|only|just|followed by|with)$/i, '').trim();
const PARTIAL = /\b(?:most(?:ly)?|mainly|largely|largest|chiefly|primarily|predominantly|principally|including|such as|for example|e\.g\.|notably|(?:the|a) majority|among others|top (?:two|three|four|five|\d))\b/i;
const LEFT = new RegExp(`\\b(${NUM}|${NUMWORD})\\s+(?:(?:other|more|further)\\s+)?(?:(?:person|people|${UNIT})\\s+)?(?:who\\s+)?(?:(?:chose|preferred|wished|opted|declined|refused|did)\\s+(?:not|to)|gave no|said nothing|was missing|were missing)`, 'iu');
export function splits(doc, sample) {
  if (W('splits', null)) return W('splits')(doc, sample);
  const out = []; const N = sample.main?.n || null;
  for (const p of doc.paras) {
    if (p.after && p.cat !== 'appendix' || ['front', 'notes', 'keywords', 'bio', 'ack', 'funding', 'lit'].includes(p.cat)) continue;
    const pm = MULTI.test(p.text);
    for (let si = 0; si < p.sents.length; si++) {
      const [s, e] = p.sents[si], t = thousands(doc, p.text.slice(s, e));
      if (PARTIAL.test(t) && !/\bfollowed by\b/i.test(t)) continue;
      // "Of the 48 patients, 20 were women, 20 were men and 2 did not answer": a full split only when it names both sexes or a closing group
      const ofN = new RegExp(`^\\W*Of\\s+(?:the\\s+|all\\s+|our\\s+|these\\s+|those\\s+)*(${NUM}|${NUMWORD})(?:\\s+[^.;%()\\d,]{3,50})?,\\s*(.+)$`, 'isu').exec(t);
      if (ofN && !QUOTED.test(t) && !MULTI.test(t) && !/\bof (?:whom|which|these|them|those)\b|\b(?:both|also)\b/i.test(ofN[2])) {
        const tot = toNumber(ofN[1]), cl = ofN[2].replace(/\([^)]*\)/g, '').replace(/[.\s]+$/, '').split(/\s*[,;]\s*(?:and\s+|while\s+)?|\s+and\s+|\s+while\s+/).filter(Boolean), one = new RegExp(`^(?:the (?:other|remaining)\\s+)?(${NUM}|${NUMWORD})\\s+(.+)$`, 'isu'), it = cl.map(c => one.exec(c)).map(m => m && { v: toNumber(m[1]), unit: '', label: LABEL(m[2]).split(' ').slice(0, 5).join(' ') || m[2], raw: m[2] });
        const F = /^(?:(?:were|was|identified as)\s+)?(?:women|female|girls|a woman)\b/i, M = /^(?:(?:were|was|identified as)\s+)?(?:men|male|boys|a man)\b/i, END = /^(?:(?:person|people)\s+)?(?:did not|chose not|preferred not|declined|refused|gave no|were (?:non-binary|other|missing|not known))/i;
        if (tot >= 5 && it.length >= 2 && it.every(Boolean) && (it.some(x => END.test(x.raw)) || /^(?:(?:were|was)\s+)?(?:women|female|girls|men|male|boys)$/i.test(it[it.length - 1].raw.trim())) && it.some(x => F.test(x.raw)) && it.some(x => M.test(x.raw)) && it.every(x => F.test(x.raw) || M.test(x.raw) || END.test(x.raw) || /\b(?:non-binary|trans|other|hijra|third gender)\b/i.test(x.raw))) {
          const sum = it.reduce((a, x) => a + x.v, 0), closed = it.some(x => END.test(x.raw));
          out.push({ type: 'count', kind: sum === tot ? 'pass' : sum < tot ? 'short' : 'over', p, s, e, sum, N: tot, parts: it.map(({ v, unit, label }) => ({ v, unit, label })), counts: it.map(x => x.v), resid: false, soft: !closed && sum < tot, cue: true, own: true }); continue;
        }
      }
      const sub = /^(?:\W*)(?:of|among|amongst|within)\s+(?:all\s+)?(?:the|these|those|our|my)?\s*(?:(\d[\d,]*)\s+)?((?:[\p{L}-]+\s+){0,2}?[\p{L}-]+)\s*,/iu.exec(t); if (sub && !(sub[1] && N && toNumber(sub[1]) === N) && (sub[1] && N || !/^(?:\p{L}+ )*(?:respondents?|participants?|interviewees|informants|sample|total|whole|people|them|all|students)$/iu.test(sub[2]))) continue; // a split of one subgroup
      const ps = [...t.matchAll(PCT)].flatMap((m, k, all) => { const o = { v: parseFloat(m[1].replace(',', '.')), d: (m[1].split(/[.,]/)[1] || '').length, i: m.index, l: m[0].length };
        const after = t.slice(m.index + m[0].length, all[k + 1]?.index ?? t.length), ea = /^\s*(?:of (?:the )?\p{L}+\s+)?each\b(.*)/u.exec(after); // "10% each in X and Y" is two shares
        return ea ? Array(Math.max(1, ea[1].split(/,\s*(?:and\s+)?|\s+and\s+/).filter(x => x.trim().length > 1).length)).fill(o) : [o]; });
      const near = (p.sents[si - 1] ? p.text.slice(...p.sents[si - 1]) : '') + ' ' + t + ' ' + (p.sents[si + 1] ? p.text.slice(...p.sents[si + 1]) : '');
      if (ps.length >= 3 && ps.length <= 14 && ps.every(x => x.v <= 100 && x.v > 0) && !CHANGE.test(t) && !QUOTED.test(t) && !/\b(?:of (?:these|them|those|whom|this)|of which|respectively\b.*\band\b.*respectively)\b/i.test(t) && !/\bor (?:more|less|higher|above|below)\b|\bat least\b|\bmore than \d/i.test(t)) {
        // one group's share in several places ("manual jobs account for 24% at Ashdown, 32% at Brook and 38% at Carr") is not a split
        if (/\b(?:accounts?|accounted|accounting) for\b[^%]*$|\b(?:made?|makes?) up\b[^%]*$|\b(?:stood|stands?) at\b[^%]*$/i.test(t.slice(0, ps[0].i)) && ps.every(x => /^\s*(?:of (?:the )?[\p{L} -]{3,30}? )?(?:at|in) (?:the )?\p{Lu}/u.test(t.slice(x.i + x.l)))) continue;
        const sum = ps.reduce((a, b) => a + b.v, 0), dec = Math.max(...ps.map(x => x.d)), tol = Math.max(0.5, ps.length * 0.5 * 10 ** -dec);
        const parts = ps.map((x, i) => ({ v: x.v, unit: '%', label: partLabel(t, ps, i) }));
        const whole = N && N <= 1000 ? ps.map(x => x.v * N / 100) : null;
        const ints = whole && whole.every((w, i) => Math.abs(w - Math.round(w)) <= Math.max(0.02, 0.5 * 10 ** -ps[i].d * N / 100 + 1e-9));
        const cue = new RegExp(`${UNIT}|sample|identif|belong|hold|pursu|agree|disagree|answer|respond|said|female|male`, 'i').test(t);
        const multi = MULTI.test(near) || (pm && sum > 101);
        const kind = Math.abs(sum - 100) <= tol ? 'pass' : multi ? 'multi' : (sum >= 88 || (sum >= 80 && ints && /\band\b[^%]{0,12}$/i.test(t.slice(0, ps[ps.length - 1].i)))) && sum < 100 - tol && cue ? 'short' : sum > 100 + tol && sum <= 108 && cue ? 'over' : null;
        if (kind) out.push({ type: 'pct', kind, p, s, e, sum: round(sum, 2), parts, counts: ints ? whole.map(Math.round) : null, N: ints ? N : null, resid: RESID.test(near), cue });
      }
      const near2 = near;
      // counts: "West Bengal (11), Kerala (6)" or "Hindu 15, Muslim 2"
      const cs = [...t.matchAll(/(\p{Lu}[\p{L}&.'\- ]{1,38}?)\s*\(\s*(?:n\s*=\s*)?(\d{1,4})\s*\)/gu)].filter(m => !(Number(m[2]) >= 1500 && Number(m[2]) <= 2099));
      if (N && !QUOTED.test(t)) { const two = new RegExp(`\\b(\\d{1,4}|${NUMWORD})\\s+(?:\\p{L}+\\s+){0,2}?(women|female|girls|men|male|boys)\\b[^.;%]{0,40}?\\b(\\d{1,4}|${NUMWORD})\\s+(?:\\p{L}+\\s+){0,2}?(women|female|girls|men|male|boys)\\b`, 'iu').exec(t), w = x => /^(?:w|f|g)/i.test(x); if (two && w(two[2]) !== w(two[4]) && (toNumber(two[1]) + toNumber(two[3]) === N || (toNumber(two[1]) + toNumber(two[3]) >= N * 0.7 && toNumber(two[1]) + toNumber(two[3]) < N && /\b(?:the|our|this) (?:sample|respondents|participants)\b[^.;]{0,20}\b(?:had|has|included|comprised|consisted|was|were|is)\b/i.test(t) && !LEFT.test(near2) && !RESID.test(near2) && !/non-binary|\btrans|third gender|\bother\b|final sample|focus group|interviews?\b/i.test(t)))) out.push({ type: 'count', soft: toNumber(two[1]) + toNumber(two[3]) !== N, kind: toNumber(two[1]) + toNumber(two[3]) === N ? 'pass' : 'short', p, s, e, sum: toNumber(two[1]) + toNumber(two[3]), N, parts: [{ v: toNumber(two[1]), unit: '', label: two[2] }, { v: toNumber(two[3]), unit: '', label: two[4] }], counts: [toNumber(two[1]), toNumber(two[3])], resid: false, cue: true }); }
      const cs2 = cs.length >= 3 ? cs : [...t.matchAll(/(?<=^|[,:;(]\s*|\band\s+)(\p{Lu}[\p{L}&.'\- ]{1,30}?)\s+(\d{1,4})(?=\s*(?:[,;.)]|and\b|$))/gu)].filter(m => !(Number(m[2]) >= 1500 && Number(m[2]) <= 2099));
      const cs3 = cs2.length >= 3 ? [...cs2] : [...t.matchAll(new RegExp(`(?<=^|[,:;(]\\s*|\\band\\s+|\\b(?:were|included|comprised|namely)\\s+)(\\d{1,4}|${NUMWORD})\\s+(?:were |was |identified as |from |are )?((?:\\p{Lu}[\\p{L}-]+|women|men|female|male|girls|boys)(?:\\s\\p{Lu}[\\p{L}-]+)?)(?=\\s*(?:[,;.)]|and\\b|$))`, 'gu'))].map(m => Object.assign([m[0], m[2], m[1]], { index: m.index }));
      // "West Bengal (11), followed by 6 from Kerala, 2 each from Odisha and Bihar"
      const CAP = "\\p{Lu}[\\p{L}.'-]+(?: \\p{Lu}[\\p{L}.'-]+){0,3}", mix = [...t.matchAll(new RegExp(`(${CAP})\\s*\\((\\d{1,4})\\)|\\b(\\d{1,4}|${NUMWORD})\\s+(each\\s+)?(?:(?:were|was|came)\\s+)?(?:from|in)\\s+(?:the\\s+)?(${CAP}(?:(?:,\\s*(?:and\\s+)?|\\s+and\\s+)${CAP})*)`, 'gu'))].flatMap(m => m[1] ? [{ n: Number(m[2]), l: m[1] }] : m[4] ? m[5].split(/,\s*(?:and\s+)?|\s+and\s+/).filter(Boolean).map(l => ({ n: toNumber(m[3]), l })) : [{ n: toNumber(m[3]), l: m[5].split(/,| and /)[0] }]).filter(x => x.n && !(x.n >= 1500 && x.n <= 2099));
      if (mix.length > cs3.length && mix.length >= 4) cs3.splice(0, cs3.length, ...mix.map(x => [x.l, x.l, String(x.n)]));
      if (cs3.length >= 3 && N && !QUOTED.test(t)) {
        const ns = cs3.map(m => toNumber(m[2])), left = LEFT.exec(near), sum0 = ns.reduce((a, b) => a + b, 0), sum = left && sum0 < N && sum0 + toNumber(left[1]) === N ? N : sum0;
        const cue = new RegExp(`${UNIT}|sample|states?|district|from|religio|caste|identif|belong`, 'i').test(near);
        const kind = sum === N ? 'pass' : sum < N && sum >= N * 0.45 && cue && N <= 5000 ? (MULTI.test(near) ? 'multi' : 'short') : sum > N && sum <= N * 1.1 && cue ? (MULTI.test(near) ? 'multi' : 'over') : null;
        if (kind) out.push({ type: 'count', kind, p, s, e, sum, N, parts: cs3.map(m => ({ v: toNumber(m[2]), unit: '', label: LABEL(m[1]) })), counts: ns, resid: RESID.test(near), cue });
      }
    }
  }
  return out;
}
function partLabel(t, ps, i) {
  const a = ps[i].i + ps[i].l, b = ps[i + 1]?.i ?? t.length, after = t.slice(a, b).split(/[,;.]|\band\b(?=[^,;]*$)/)[0], before = t.slice(i ? ps[i - 1].i + ps[i - 1].l : 0, ps[i].i);
  if (/^\s*\)/.test(t.slice(a)) || /[(:\u2013-]\s*$/.test(before)) { const q = before.replace(/[(:\u2013\-\s]+$/, '').split(/[,;]|\band\b/).pop(); if (LABEL(q).length > 1) return LABEL(q).split(' ').slice(-5).join(' '); }
  const l = LABEL(after); return (l.length > 1 ? l : LABEL(before.split(/[,;]/).pop())).split(' ').slice(0, 6).join(' ');
}

// ---- MATH-02: count, total and percentage printed together ----
export function countPercent(doc) {
  if (W('countPercent', null)) return W('countPercent')(doc);
  const out = []; let checked = 0;
  const OFN = new RegExp(`^\\W*Of\\s+(?:the\\s+|all\\s+|our\\s+|these\\s+|those\\s+)*(${NUM}|${NUMWORD})(?:\\s+[^.;%()\\d,]{3,50})?,\\s*`, 'iu'), IT = new RegExp(`(?:^|,\\s*(?:and\\s+)?|\\band\\s+)(${NUM}|${NUMWORD})\\s+((?:[\\p{L}'-]+\\s+){1,7}?)\\(\\s*(\\d{1,3}(?:[.,]\\d{1,2})?)\\s?(?:%|per\\s?cent|percent)\\s*\\)(?!\\s*of\\b)`, 'giu');
  const A = new RegExp(`\\b(${NUM}|${NUMWORD})\\s+(?:out\\s+)?of\\s+(?:the\\s+|all\\s+|our\\s+)?(${NUM}|${NUMWORD})\\b([^.;%()]{0,40}?)\\(?\\s*(?:or\\s+|i\\.e\\.,?\\s+)?(\\d{1,3}(?:[.,]\\d{1,2})?)\\s?(?:%|per\\s?cent|percent)`, 'giu');
  const B = new RegExp(`(\\d{1,3}(?:[.,]\\d{1,2})?)\\s?(?:%|per\\s?cent|percent)\\s*[(,]\\s*(?:i\\.e\\.,?\\s+|or\\s+)?(${NUM})\\s*(?:\\/|out of|of)\\s*(?:the\\s+)?(${NUM})\\b`, 'giu');
  const C = new RegExp(`\\b(${NUM})\\s*\\/\\s*(${NUM})()\\s*[,;(=]?\\s*\\(?(\\d{1,3}(?:[.,]\\d{1,2})?)\\s?%`, 'giu');
  // "Of the 48 students, 30 (62.5%)": only with the percentage alone in brackets right after the count, and never in a weighted survey
  const D = new RegExp(`(?:^|[.;:]\\s+|\\bthat\\s+)Of\\s+(?:the\\s+|all\\s+|our\\s+|these\\s+|those\\s+)*(${NUM}|${NUMWORD})\\s+[^.;%()\\d,]{3,50},\\s*(?:only\\s+|about\\s+|just\\s+)?(${NUM}|${NUMWORD})\\s*(?:\\p{L}+\\s*)?\\(\\s*(\\d{1,3}(?:[.,]\\d{1,2})?)\\s?(?:%|per\\s?cent|percent)\\s*\\)`, 'giu'), weighted = doc.paras.some(p => /\bweight(?:ed|ing|s)\b|\bvalid (?:per ?cent|n|responses)\b/i.test(p.text));
  for (const p of doc.paras) {
    if (p.cat === 'notes') continue;
    const go = (x, n, q, idx, len) => {
      const a = toNumber(x), b = toNumber(n), v = parseFloat(q.replace(',', '.')), d = (q.split(/[.,]/)[1] || '').length;
      if (!(b > 1) || a > b || v > 100) return; checked++;
      const real = a / b * 100, u = 10 ** -d; if (Math.abs(real - v) <= 0.5 * u + 1e-6 || Math.abs(Math.floor(real / u) * u - v) < 1e-6) return;
      const big = Math.abs(real - v) > Math.max(1.01 * u, 0.15);
      out.push({ p, s: idx, e: idx + len, a, b, v, real: round(real, Math.max(1, d)), big });
    };
    // only when the percentage restates the count: in brackets, after "or" or "that is", or set off by commas
    const restates = (m, q) => { const upto = m[0].slice(0, m[0].lastIndexOf(q)), post = p.text.slice(m.index + m[0].length); return /\(\s*(?:or|i\.e\.,?|that is,?)?\s*$/.test(upto) ? /^\s*(?:[),;]|of (?:the |our |all )?(?:sample|total|all|respondents|participants|them)\b)/i.test(post) : /(?:\bor|\bi\.e\.,?|\bthat is,?)\s+$/i.test(upto) ? !/^\s*of (?!(?:the |our |all )?(?:sample|total|all|respondents|participants|them)\b)/i.test(post) : /[,=]\s*$/.test(upto) && /^\s*[),;.]/.test(post); };
    for (const m of p.text.matchAll(A)) if (restates(m, m[4]) && !/\d/.test(m[3]) && !/\b(?:while|and|but|whereas)\b/i.test(m[3])) go(m[1], m[2], m[4], m.index, m[0].length);
    // the later counts in the same sentence: "Of the 48 patients, 20 were women (41.7%), 20 were men (41.7%)"
    if (!weighted) for (const [a, b] of p.sents) { const t = p.text.slice(a, b), h = OFN.exec(t); if (!h || QUOTED.test(t)) continue; const rest = t.slice(h[0].length), cut = rest.search(/\bof (?:whom|which|these|them|those)\b|;/i), seen = [];
      for (const m of (cut < 0 ? rest : rest.slice(0, cut)).matchAll(IT)) { const n = toNumber(m[1]), v = parseFloat(m[3].replace(',', '.')); if (/\b(?:of|out|and)\b/i.test(m[2]) || /^(?:women|men|girls|boys|females?|males?)\s/i.test(m[2])) continue; if (!seen.some(z => Math.abs(n / z * 100 - v) < 1)) go(m[1], h[1], m[3], a + h[0].length + m.index + m[0].indexOf(m[1]), m[0].length - m[0].indexOf(m[1])); seen.push(n); } }
    if (!weighted) for (const m of p.text.matchAll(D)) go(m[2], m[1], m[3], m.index, m[0].length);
    for (const m of p.text.matchAll(B)) go(m[2], m[3], m[1], m.index, m[0].length);
    for (const m of p.text.matchAll(C)) if (restates(m, m[4])) go(m[1], m[2], m[4], m.index, m[0].length);
  }
  return { out, checked };
}

// ---- MATH-03: printed totals in tables ----
export function tableTotals(doc) {
  const out = []; let checked = 0; const L = doc.lines;
  const nums = t0 => { const t = doc.commaDecimal && W('norm', null) ? W('norm')(t0) : t0, m = t.match(/^(.*?[\p{L})%])[\s:]+((?:[-\u2212]?\(?\d[\d,]*(?:\.\d+)?%?\)?\s*){1,8})$/u); if (!m) return null; const v = m[2].trim().split(/\s+/).map(x => ({ v: Number(x.replace(/[,()%]/g, '').replace('\u2212', '-')), d: (x.replace(/[()%]/g, '').split('.')[1] || '').length })); return v.every(x => Number.isFinite(x.v)) ? { label: m[1], v } : null; };
  for (let i = 3; i < L.length; i++) {
    if (!/^(?:grand\s+)?total\b/i.test(L[i].t)) continue;
    const T = nums(L[i].t); if (!T) continue;
    const rows = []; for (let j = i - 1; j >= 0 && i - j < 45 && L[j].page === L[i].page; j--) { const r = nums(L[j].t); if (!r || r.v.length !== T.v.length || /^(?:sub-?\s?)?total\b/i.test(L[j].t)) { if (rows.length && !r) { if (L[j].t.length < 40 && !/\d/.test(L[j].t)) continue; } break; } rows.unshift({ ...r, li: L[j].i }); }
    if (rows.length < 3) continue; checked++;
    T.v.forEach((tv, c) => {
      const sum = rows.reduce((a, r) => a + r.v[c].v, 0), tol = Math.max(0.011, rows.length * 0.5 * 10 ** -Math.max(tv.d, ...rows.map(r => r.v[c].d))) * (tv.d || rows.some(r => r.v[c].d) ? 1 : 0) + (Math.abs(tv.v - 100) < 1e-9 ? 1 : 0);
      if (Math.abs(sum - tv.v) > tol + 1e-9 && sum > 0 && Math.abs(sum - tv.v) / Math.max(1, Math.abs(tv.v)) < 0.15) out.push({ line: L[i], rows: rows.length, col: c + 1, sum: round(sum, 2), total: tv.v, labels: rows.map(r => r.label) });
    });
  }
  return { out, checked };
}

// ---- MATH-04: abstract figures that the body never repeats ----
export function abstractFigures(doc) {
  if (W('abstractFigures', null)) return W('abstractFigures')(doc);
  const abs = doc.by('abstract').filter(p => !p.small || true); if (!abs.length) return [];
  const body = doc.paras.filter(p => !['abstract', 'keywords', 'front'].includes(p.cat)).map(p => p.text).join(' ') + ' ' + doc.lines.filter(l => l.i > (abs[abs.length - 1].map.at(-1)?.[1] ?? 0)).map(l => l.t).join(' ');
  if (body.length < 4000) return [];
  const out = [], words = new RegExp(`\\b${NUMWORD}\\b`, 'gi'), have = new Set([...body.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map(m => Number(m[0].replace(/,/g, ''))).concat([...body.matchAll(words)].map(m => toNumber(m[0]))));
  for (const p of abs) {
    const re = new RegExp(`(\\d[\\d,]*(?:[.]\\d+)?)\\s?(%|per\\s?cent|percent)|\\b(${NUM}|${NUMWORD})\\s+(?:[\\p{L}-]+\\s+){0,3}?(${UNIT})\\b|\\b[Nn]\\s*=\\s*(${NUM})`, 'giu');
    for (const m of p.text.matchAll(re)) {
      const pct = !!m[2], v = pct ? Number(m[1].replace(/,/g, '')) : toNumber(m[3] || m[5]);
      if (!pct && (v < 10 || (v >= 1900 && v <= 2099))) continue;
      if (have.has(v)) continue;
      if (pct && [...have].some(h => Math.abs(h - v) < 0.51 && (v % 1 === 0))) continue;
      out.push({ p, s: m.index, e: m.index + m[0].length, text: m[0].trim(), pct });
    }
  }
  return out;
}

// ---------- statistics ----------
const lg = x => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.001208650973866179, -0.000005395239384953]; let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (const k of c) s += k / ++y; return -t + Math.log(2.5066282746310005 * s / x); };
function ibeta(a, b, x) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lg(a + b) - lg(a) - lg(b) + a * Math.log(x) + b * Math.log(1 - x));
  const cf = (a, b, x) => { let c = 1, d = 1 - (a + b) * x / (a + 1); d = Math.abs(d) < 1e-30 ? 1e30 : 1 / d; let h = d; for (let m = 1; m < 300; m++) { const m2 = 2 * m; let q = m * (b - m) * x / ((a + m2 - 1) * (a + m2)); d = 1 + q * d; d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d); c = 1 + q / c; if (Math.abs(c) < 1e-30) c = 1e-30; h *= d * c; q = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1)); d = 1 + q * d; d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d); c = 1 + q / c; if (Math.abs(c) < 1e-30) c = 1e-30; const z = d * c; h *= z; if (Math.abs(z - 1) < 3e-12) break; } return h; };
  return x < (a + 1) / (a + b + 2) ? bt * cf(a, b, x) / a : 1 - bt * cf(b, a, 1 - x) / b;
}
function gammq(a, x) {
  if (x <= 0) return 1;
  if (x < a + 1) { let s = 1 / a, d = s, n = a; for (let i = 0; i < 500; i++) { d *= x / ++n; s += d; if (d < s * 1e-14) break; } return 1 - s * Math.exp(-x + a * Math.log(x) - lg(a)); }
  let b = x + 1 - a, c = 1e30, d = 1 / b, h = d; for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d); c = b + an / c; if (Math.abs(c) < 1e-30) c = 1e-30; const z = d * c; h *= z; if (Math.abs(z - 1) < 1e-13) break; } return Math.exp(-x + a * Math.log(x) - lg(a)) * h;
}
export const pT = (t, df) => ibeta(df / 2, 0.5, df / (df + t * t));
export const pF = (f, a, b) => ibeta(b / 2, a / 2, b / (b + a * f));
export const pChi = (x, df) => gammq(df / 2, x / 2);
export const pZ = z => gammq(0.5, z * z / 2);
export const pR = (r, df) => Math.abs(r) >= 1 ? 0 : pT(r * Math.sqrt(df / (1 - r * r)), df);

export function pChecks(doc) {
  const out = [], all = []; const V = '([-\\u2212\\u2013]?\\s?\\d*\\.?\\d+)', P = `[,;]?\\s*(?:\\([^)]{0,30}\\)[,;]?\\s*)?[pP]\\s*(=|<|>|\\u2264)\\s*(0?\\.\\d+|1\\.0+|0)`;
  const CORR = /\b(?:bonferroni|holm|tukey|scheff|sidak|\u0161id\u00e1k|dunnett|games-?howell|benjamini|hochberg|false discovery|FDR|greenhouse|huynh|adjust(?:ed|ment)|correct(?:ed|ion)|bootstrap\w*|permut\w*|multiplicity|q-?values?)\b/i, inMethods = doc.by('methods').some(p => p.sents.some(([a, b]) => { const t = p.text.slice(a, b); return CORR.test(t) && /\b(?:p|tests?|comparisons?|significan|post-?hoc|degrees of freedom|ANOVA|interval|errors?|values?)\b/i.test(t); }));
  const pats = [
    ['t', new RegExp(`\\bt\\s*\\(\\s*([\\d.,]+)\\s*\\)\\s*=\\s*${V}${P}`, 'g')], ['F', new RegExp(`\\bF\\s*\\(\\s*([\\d.]+)\\s*[,;]\\s*([\\d.,]+)\\s*\\)\\s*=\\s*${V}${P}`, 'g')],
    ['chi', new RegExp(`(?:\\u03c7\\s?2|\\u03c7\\u00b2|\\u03a7\\u00b2|\\u03c7|chi-?\\s?squared?|\\bX2|X\\u00b2)(?:\\[\\^2\\])?\\s*\\(\\s*(\\d+)\\s*(?:[,;]\\s*[Nn]\\s*=\\s*[\\d,]+\\s*)?\\)\\s*=\\s*${V}${P}`, 'gi')],
    ['r', new RegExp(`\\br\\s*\\(\\s*(\\d+)\\s*\\)\\s*=\\s*${V}${P}`, 'g')], ['z', new RegExp(`\\b[zZ]\\s*=\\s*${V}${P}`, 'g')]
  ];
  for (const p of doc.paras) for (const [k, re] of pats) for (const m of points(doc, p.text).matchAll(re)) {
    const g = m.slice(1), ptxt = g.pop(), op = g.pop(), vtxt = g.pop().replace(/[\u2212\u2013]/, '-').replace(/\s/g, ''), v = Math.abs(Number(vtxt)), d = (vtxt.split('.')[1] || '').length, h = 0.5 * 10 ** -d;
    const df = g.map(x => Number(String(x).replace(/,/g, ''))), f = x => k === 't' ? pT(x, df[0]) : k === 'F' ? pF(x, df[0], df[1]) : k === 'chi' ? pChi(x, df[0]) : k === 'r' ? pR(Math.min(0.9999, x), df[0]) : pZ(x);
    if (!Number.isFinite(v) || df.some(x => !(x > 0))) continue;
    const hi = f(Math.max(0, v - h)), lo = f(v + h), mid = f(v), pv = Number(ptxt), pd = (ptxt.split('.')[1] || '').length, ph = 0.5 * 10 ** -pd;
    if (!Number.isFinite(mid)) continue;
    const ok = (lo, hi) => op === '=' ? hi >= pv - ph - 1e-9 && lo <= pv + ph + 1e-9 : op === '>' ? hi >= pv - 1e-9 : lo <= pv + 1e-9;
    const pass = ok(lo, hi) || (op === '=' && pv === 0 && lo < 0.0005), one = !pass && ['t', 'r', 'z'].includes(k) && ok(lo / 2, hi / 2);
    const rec = { p, s: m.index, e: m.index + m[0].length, kind: k, text: m[0], recomputed: mid, printed: `${op} ${ptxt}`, pass, one };
    const si = p.sents.findIndex(([a, b]) => m.index >= a && m.index < b), around = p.text.slice(p.sents[Math.max(0, si - 1)]?.[0] ?? 0, p.sents[Math.min(p.sents.length - 1, si + 1)]?.[1] ?? p.text.length);
    rec.larger = op === '=' && pv > hi; rec.corrected = !pass && !one && (rec.larger || op === '>') && (CORR.test(around) || inMethods);
    all.push(rec); if (!pass && !one && !rec.corrected) { const sigP = op === '>' ? !(pv >= 0.05) : pv < 0.05 || (op !== '=' && pv <= 0.05); rec.flip = (mid < 0.05) !== sigP && !(op === '>' && pv < 0.05); rec.close = Math.abs(mid - pv) < 0.005 && op === '='; out.push(rec); }
  }
  return { out, all };
}
// p and r are also a pressure, a momentum or a radius, so the words around them must be about statistics, and no unit may follow
const STATS = /\b(?:significan\w*|regress\w*|coefficients?|correlat\w*|ANOVA|chi-?squared?|t-?tests?|Pearson|Spearman|odds ratio|confidence interval|standard (?:error|deviation)|hypothes[ie]s|p-?values?|association|associated|effect size|significativ\w*|regresi[o\u00f3]n|correlaci[o\u00f3]n)\b|[\u03b2\u03c7]|\b[tF]\s*\(\s*\d|\bn\s*=\s*\d|(?<!\p{L})[pP]\s*[<>=\u2264]\s*0?\.\d|(?<!\p{L})r\s*(?:\(\d+\))?\s*=\s*[-\u2212]?0?\.\d/iu;
const PHYSICS = /\b(?:pressures?|radius|radii|momentum|dipole|doping|porosity|torr|vacuum|plasma|lattice|unit cell|crystal\w*|angstroms?)\b/i;
const PUNIT = /^\s*(?:[\u00d7x\u00b7*]\s*10|\u00b0|\u212b|\u00c5|\u03a9|[\u00b5\u03bcmkcnpMGd]?(?:m|g|s|Pa|bar|eV|V|A|W|K|J|N|L|l|Hz|T|C|mol|M)(?![\p{L}\d])|(?:torr|atm|psi|min|hours?|mbar|hPa|ppm|wt|at)\b)/u;
const isStat = (doc, p, s, e) => { const t = points(doc, p.text), k = p.sents.findIndex(([x, y]) => s >= x && s < y), a = p.sents[Math.max(0, k - 1)]?.[0] ?? s, b = p.sents[k]?.[1] ?? e; return !PUNIT.test(t.slice(e)) && !PHYSICS.test(t.slice(Math.max(0, s - 120), e + 80)) && STATS.test(t.slice(a, s) + ' ' + t.slice(e, b)); };
export function impossible(doc) {
  const out = [];
  for (const p of doc.paras) {
    for (const m of points(doc, p.text).matchAll(/(?<![\p{L}\d])[pP]\s*=\s*([1-9]\d*\.\d+|[2-9])(?![\d%])/gu)) if (Number(m[1]) > 1 && isStat(doc, p, m.index, m.index + m[0].length)) out.push({ p, s: m.index, e: m.index + m[0].length, why: `p = ${m[1]} is above 1, which a probability cannot be.` });
    for (const m of points(doc, p.text).matchAll(/(?<![\p{L}\d])r\s*(?:\(\d+\))?\s*=\s*[-\u2212]?([1-9]\d*\.\d+)(?![\d%])/gu)) if (Number(m[1]) > 1 && Number(m[1]) < 100 && isStat(doc, p, m.index, m.index + m[0].length)) out.push({ p, s: m.index, e: m.index + m[0].length, why: `r = ${m[1]} is above 1, which a correlation cannot be.` });
    for (const m of p.text.matchAll(/(=|:|\bof|\bwas)\s*([-\u2212]?\d+\.\d+)\s*[%]?\s*[,;(\[]{0,2}\s*95\s?%\s*(?:CI|confidence interval)\s*[:=,]?\s*[([]?\s*([-\u2212]?\d+\.\d+)\s*%?\s*(?:,|;|to|\u2013|-)\s*([-\u2212]?\d+\.\d+)/g)) { const n = x => Number(x.replace('\u2212', '-')); const [a, lo, hi] = [n(m[2]), n(m[3]), n(m[4])]; if (lo < hi && (a < lo || a > hi)) out.push({ p, s: m.index, e: m.index + m[0].length, why: `The estimate ${m[2]} lies outside its own 95% interval (${m[3]} to ${m[4]}).` }); }
  }
  return out;
}
export function grim(doc, sample) {
  const out = []; let checked = 0, seen = 0;
  const M = /\b(?:M|(?:mean|average)(?:\s+(?!of\b|was\b|is\b|=)[\p{L}-]+){0,4})\s*(?:=|of|was|is|:|stood at|came to)\s*(\d{1,2}\.\d{2,3})(?!\d|\s?%)/giu;
  const SC = /\b(?:likert|(?:\d|five|seven|four|six|ten)-?\s?point|(?:scale|score|rating)s? (?:of|from|between) \d|out of (?:five|seven|ten|[5-9]|10)\b|ratings?|rated|single item|whole numbers?|number of (?:children|siblings|visits|books|times))\b/i, NOT = /\b(?:composite|index|averaged|mean of the|items were (?:averaged|summed)|cronbach|subscale|items?\b.{0,30}\bcombined)\b/i;
  const all = doc.by('methods').map(p => p.text).join(' ');
  for (const p of doc.paras) for (const [s, e] of p.sents) {
    const t = p.text.slice(s, e), means = [...t.matchAll(M)].filter(m => m[0][0] === 'M' || !/^m[ =]/.test(m[0])); if (!means.length) continue; seen += means.length;
    if (!SC.test(p.text) && !(SC.test(all) && /\b(?:rating|score|scale)\b/i.test(t)) || NOT.test(p.text) || QUOTED.test(t)) continue;
    let ns = [...t.matchAll(/\bn\s*=\s*(\d{1,3})\b|\b(\d{1,3})\s+(?:\p{L}+\s+){0,2}?(?:respondents|participants|students|people|women|men|answers|responses|teachers|workers|readers|voters|children|patients)\b/giu)].map(m => ({ n: Number(m[1] || m[2]), i: m.index }));
    const stated = ns.length > 0; if (!stated && sample?.main?.n <= 100) ns = [{ n: sample.main.n, i: 0, whole: true }]; if (!ns.length) continue;
    for (const m of means) {
      const N = ns.reduce((a, b) => Math.abs(b.i - m.index) < Math.abs(a.i - m.index) ? b : a), n = N.n, d = m[1].split('.')[1].length, v = Number(m[1]); if (n < 3 || n > 200 || 10 ** d < n) continue; checked++;
      const c = v * n, okk = [Math.floor(c) - 1, Math.floor(c), Math.ceil(c), Math.ceil(c) + 1].some(k => k >= 0 && Math.abs(k / n - v) <= 0.5 * 10 ** -d + 1e-9);
      if (!okk) out.push({ p, s: s + m.index, e: s + m.index + m[0].length, sent: [s, e], v: m[1], n, whole: !!N.whole, a: (Math.floor(c) / n).toFixed(d), b: (Math.ceil(c) / n).toFixed(d) });
    }
  }
  return { out, checked, seen };
}
// the same quantity, the size of the sample, printed with two values
export function sampleTwice(doc, sample) {
  if (W('sampleTwice', null)) return W('sampleTwice')(doc, sample);
  const n = sample.main?.n; if (!n || n < 10) return null;
  const re = new RegExp(`\\b(?:total sample|sample size|final sample|overall sample|total of)\\s+(?:size\\s+)?(?:of|was|is|=)?\\s*(${NUM})(?!\\s*(?:%|per cent|percent|\\.\\d|years?))|(?<!\\p{L})N\\s*=\\s*(${NUM})|\\b(?:[Ww]e|I) (?:surveyed|interviewed|sampled)\\s+(?:a total of\\s+)?(${NUM})\\s+(?:[\\p{L}-]+\\s+){0,2}?(${UNIT})|\\b(?:survey|sample|questionnaire|study) (?:of|with|among)\\s+(${NUM})\\s+(?:[\\p{L}-]+\\s+){0,2}?(${UNIT})`, 'gu');
  const seen = []; for (const p of doc.prose) if (['abstract', 'methods', 'results', 'conclusion', 'discussion', 'intro'].includes(p.cat)) for (const [s, e] of p.sents) { const t = thousands(doc, p.text.slice(s, e)); if (QUOTED.test(t) && !/N\s*=/.test(t) || /\b(?:pilot|pre-?test|after (?:removing|excluding|dropping|cleaning)|exclud|remov|dropped|valid|incomplete|approached|invited|sub-?sample|wave|round|interviewed|of (?:whom|which|these)|men|women|group|class|arm|control)\b/i.test(t)) continue; for (const m of t.matchAll(re)) { const v = toNumber(m[1] || m[2] || m[3] || m[5]); if (v >= 10 && v < 1e6) seen.push({ n: v, p, s: s + m.index, e: s + m.index + m[0].length, cat: p.cat }); } }
  const cleaned = /\b(?:exclud|removed|dropped|incomplete|invalid|discard|attrition|response rate|valid responses|usable|pilot|second (?:survey|study|sample)|study (?:1|2|two)|two (?:surveys|samples|studies|groups))/i.test(doc.mainText);
  const a = seen.find(x => x.cat === 'abstract' && x.n !== n) , b = seen.find(x => x.n === n) || (sample.main.p ? { n, ...sample.main } : null);
  if (cleaned || !a || !b || b.cat === 'abstract' || a.n / n < 0.5 || a.n / n > 2) return null;
  return { a, b };
}
export function pCount(doc) { return doc.paras.reduce((a, p) => a + (points(doc, p.text).match(/(?<!\p{L})p\s*(?:=|<|>|\u2264)\s*0?\.\d+/giu) || []).length, 0); }
export { MULTI, uniq };
