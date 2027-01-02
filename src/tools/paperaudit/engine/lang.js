// Which language is the paper in, and which checks can be trusted in that language?
// English has every check. In any other language, only checks that read numbers, DOIs and links run, until that language has its own wordings.
import { RULES } from './catalogue.js';
import { ES } from './lang/es.js';

export const NAMES = { en: 'English', es: 'Spanish', it: 'Italian', pt: 'Portuguese', fr: 'French', de: 'German', ca: 'Catalan', nl: 'Dutch', pl: 'Polish', tr: 'Turkish', id: 'Indonesian', ro: 'Romanian', ru: 'Russian', uk: 'Ukrainian', bg: 'Bulgarian', zh: 'Chinese', ja: 'Japanese', ko: 'Korean', hi: 'Hindi', mr: 'Marathi', ne: 'Nepali', sa: 'Sanskrit', bn: 'Bengali', as: 'Assamese', pa: 'Punjabi', gu: 'Gujarati', or: 'Odia', ta: 'Tamil', te: 'Telugu', kn: 'Kannada', ml: 'Malayalam', si: 'Sinhala', ur: 'Urdu', fa: 'Persian', ar: 'Arabic', he: 'Hebrew', el: 'Greek', th: 'Thai', und: 'a language we could not identify' };

// short, very common words. A word that two languages share counts for both.
const W = s => new Set(s.split(' '));
const COMMON = {
  en: W('the of and to in is that for it as was with be by on not he this are or his from at which but have an had they you were their one all we can her has there been if more when will would who so no she other its may these than then some such about also into between how our only'),
  es: W('de la que el en y a los del se las por un para con no una su al lo como más pero sus le ya o este sí porque esta entre cuando muy sin sobre también hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ellos esto según fue son han ser está es'),
  it: W('di che la il un a è per una in del non si da le con i dei come nel alla della sono gli più delle anche ma al lo ha o nella se questo tra suo loro degli questa dal essere stato dalla quale cui hanno sul ai dell dall nell all sulla ed fra così'),
  pt: W('de a o que e do da em um para com não uma os no se na por mais as dos como mas ao ele das à seu sua ou quando muito nos já eu também só pelo pela até isso ela entre depois sem mesmo aos seus quem nas me esse são foi é foram pelos pelas sobre'),
  fr: W('de la le et les des en un du une que est pour qui dans a par plus pas au sur ne se ce il sont la avec son ou aux comme cette nous ont été leur mais ces être deux ses même entre sans elle dont aussi si où fait peut l d qu'),
  de: W('der die und in den von zu das mit sich des auf für ist im dem nicht ein eine als auch es an werden aus er hat dass sie nach wird bei einer um am sind noch wie einem über einen so zum war haben nur oder aber vor zur bis mehr durch man sein wurde'),
  ca: W('de la que i el en a els les del per un una amb no es al són més com però o aquest aquesta entre han ser pel dels va seva seu sobre també fins molt on perquè als pels aquests'),
  nl: W('de van het een en in is dat op te zijn met voor niet aan er om ook als dan maar bij nog uit door naar heeft hebben worden deze over tot wordt werd meer hun die of was ze'),
  pl: W('i w na z do się nie że to jest o jak od przez po oraz dla są za ich także tym który które lub był może przy być tego między została przed bez ze tylko'),
  tr: W('ve bir bu da de için ile olarak olan daha çok gibi en ancak her kadar sonra göre olduğu ise veya arasında tarafından ne o var değil hem'),
  id: W('yang dan di dengan untuk dari pada dalam ini tidak adalah itu ke akan atau juga oleh sebagai dapat bahwa mereka ada karena lebih telah secara antara para'),
  ro: W('de și în la a cu pe care nu o că din un se este pentru mai sau au ca fi prin sunt al ale dintre fost această acest într lor')
};
const RU = /(?<!\p{L})(?:и|в|не|на|что|с|по|как|это|для|из|к|от|при|или|также|были|был|быть|между|его|их|а|о|у|до)(?!\p{L})/gu;
const DEVA = { hi: /(?<![\p{L}\p{M}])(?:है|हैं|और|के|का|की|में|से|को|पर|था|थे|यह|नहीं)(?![\p{L}\p{M}])/gu, mr: /(?<![\p{L}\p{M}])(?:आहे|आहेत|आणि|व|च्या|होते|हे|या|मध्ये|नाही)(?![\p{L}\p{M}])/gu, ne: /(?<![\p{L}\p{M}])(?:छ|छन्|र|हो|गरेको|भएको|थियो|पनि|यो)(?![\p{L}\p{M}])/gu };
const SCRIPTS = [['han', /\p{Script=Han}/gu], ['kana', /[\p{Script=Hiragana}\p{Script=Katakana}]/gu], ['ko', /\p{Script=Hangul}/gu], ['cyr', /\p{Script=Cyrillic}/gu], ['deva', /\p{Script=Devanagari}/gu], ['bn', /\p{Script=Bengali}/gu], ['pa', /\p{Script=Gurmukhi}/gu], ['gu', /\p{Script=Gujarati}/gu], ['or', /\p{Script=Oriya}/gu], ['ta', /\p{Script=Tamil}/gu], ['te', /\p{Script=Telugu}/gu], ['kn', /\p{Script=Kannada}/gu], ['ml', /\p{Script=Malayalam}/gu], ['si', /\p{Script=Sinhala}/gu], ['arab', /\p{Script=Arabic}/gu], ['he', /\p{Script=Hebrew}/gu], ['el', /\p{Script=Greek}/gu], ['th', /\p{Script=Thai}/gu], ['latin', /\p{Script=Latin}/gu]];
const n = (t, re) => (t.match(re) || []).length;

export function guessLanguage(t) {
  const c = Object.fromEntries(SCRIPTS.map(([k, re]) => [k, n(t, re)]));
  // one Chinese character carries about as much as three letters
  const w = { ...c, han: c.han * 3, kana: c.kana * 2, ko: c.ko * 2 }, top = Object.entries(w).sort((a, b) => b[1] - a[1])[0];
  if (!top || !top[1]) return 'und';
  if (top[0] === 'han' || top[0] === 'kana') return c.kana > c.han * 0.15 ? 'ja' : 'zh';
  if (top[0] === 'cyr') { if (n(t, /[іїєґ]/giu) > c.cyr * 0.01) return 'uk'; if (n(t, /[ыэ]/giu) > c.cyr * 0.004) return 'ru'; if (n(t, /[јљњћђ]/giu) > c.cyr * 0.01) return 'und'; return n(t, /ъ/giu) > c.cyr * 0.008 ? 'bg' : n(t, RU) ? 'ru' : 'und'; }
  if (top[0] === 'deva') { const s = Object.entries(DEVA).map(([k, re]) => [k, n(t, re)]).sort((a, b) => b[1] - a[1])[0]; return s[1] > 2 ? s[0] : 'und'; }
  if (top[0] === 'bn') return n(t, /[ৰৱ]/gu) > c.bn * 0.005 ? 'as' : 'bn';
  if (top[0] === 'arab') return n(t, /[ٹڈڑںےھ]/gu) > c.arab * 0.01 ? 'ur' : n(t, /[پچژگ]/gu) > c.arab * 0.01 ? 'fa' : 'ar';
  if (top[0] !== 'latin') return top[0];
  const words = t.toLowerCase().match(/\p{L}+/gu) || []; if (words.length < 12) return 'und';
  const s = Object.entries(COMMON).map(([k, set]) => { let x = 0; for (const v of words) if (set.has(v)) x++; return [k, x / words.length]; }).sort((a, b) => b[1] - a[1]);
  // text typed in an old, non-Unicode font comes out as Latin letters with hardly any common word of any language
  return s[0][1] < 0.12 ? 'und' : s[0][0];
}

// The main language is the one with the most text, paragraph by paragraph, so a translated abstract or a foreign reference list does not decide it.
export function detectLanguage(doc) {
  const sum = new Map(); let all = 0;
  const paras = doc.paras.filter(p => p.cat !== 'references' && p.text.length > 120), use = paras.length ? paras : doc.paras;
  for (const p of use) { const k = guessLanguage(p.text), v = p.text.replace(/\s+/g, '').length * (k === 'zh' || k === 'ja' ? 3 : 1); if (k === 'und' && p.text.length < 400) continue; sum.set(k, (sum.get(k) || 0) + v); all += v; }
  const L = [...sum].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  let code = L[0]?.[0] || guessLanguage(doc.mainText); if (code === 'und') { const g = guessLanguage(doc.mainText); if (g !== 'und') code = g; }
  const share = all ? (sum.get(code) || 0) / all : 1, other = L.find(([k]) => k !== code && k !== 'und');
  return { code, share: Math.round(share * 100), also: other && other[1] / all >= 0.2 ? other[0] : null };
}

// Checks that do not depend on the wording of the paper.
export const NEUTRAL = ['CHART-03', 'CHART-04', 'CHART-05', 'CHART-06', 'MATH-02', 'STAT-FOR-02', 'STAT-FOR-03', 'REF-06', 'DOI-01', 'URL-01', 'CITE-05', 'VENUE-01'];
// Languages with their own set of wordings: code -> checks that do NOT run yet.
export const SETS = { en: [], es: ['CHART-01', 'CHART-02', 'CHART-07', 'CHART-08', 'CHART-09', 'STAT-FOR-01', 'COI-02', 'LEGAL-01', 'LEGAL-02', 'LEGAL-03', 'DATA-SCOPE-01', 'PROV-01', 'PROV-02', 'PROV-03', 'PROV-04', 'FRAME-01', 'FRAME-02', 'CONST-01', 'ASSUMP-01', 'EXTRAP-02', 'FIG-01', 'FIG-02', 'DATE-01', 'DATE-02', 'DATE-03', 'DATE-04', 'DATE-05', 'DATE-06', 'DATE-07', 'DATE-08', 'DATE-09', 'DATE-10', 'NOTE-01', 'NOTE-02', 'NOTE-03', 'NOTE-04', 'NOTE-05'] };
export const WORDS = { es: ES };
export function scopeOf(code) {
  const all = Object.keys(RULES); if (code === 'en') return { code, name: NAMES.en, level: 'full', not_run: [] };
  const s = SETS[code]; return { code, name: NAMES[code] || NAMES.und, level: s ? 'trial' : 'basic', not_run: s ? all.filter(id => s.includes(id)) : all.filter(id => !NEUTRAL.includes(id)) };
}
// may this finding be shown for this language?
export const allowed = (lang, f) => !lang || lang.level === 'full' || !lang.not_run.includes(f.rule_id);
// figures that were worked out with English wordings are emptied, so that no screen or file shows them as facts
export function limitStats(st, lang) {
  if (lang?.level === 'trial') { const no = id => lang.not_run.includes(id); return { ...st, ...(no('STAT-FOR-01') ? { grim: { checked: 0, seen: 0, failed: 0 } } : {}), ...(no('LEGAL-01') ? { laws: [], legalSentences: 0 } : {}), ...(no('DATA-SCOPE-01') ? { datasets: [] } : {}), ...(no('PROV-02') ? { rated: { left: 0, right: 0, unrated: 0 } } : {}), ...(no('FRAME-01') ? { terms: [] } : {}), ...(no('FRAME-02') ? { keywords: [] } : {}), ...(no('ASSUMP-01') ? { contra: [] } : {}), ...(no('EXTRAP-02') ? { tiny: [] } : {}) }; }
  if (!lang || lang.level !== 'basic') return st;
  return { ...st, groups: [], tablesChecked: 0, grim: { checked: 0, seen: 0, failed: 0 }, promised: [], laws: [], datasets: [], legalSentences: 0, design: { kind: 'Not checked', guide: '', causal: false, nonprob: null, prob: false, people: false }, rep: [], hasData: false, funding: { ...st.funding, state: 'not_checked', names: [], grants: [], evidence: null, role: null, coi: null, contrib: null }, balance: { count: 0, per1000: 0, examples: [] }, reach: { leaps: [], bounds: [], small: false }, universe: null, sample: null, interviews: null, tiny: [], contra: [], causal: [], terms: [], keywords: [], questions: [], rated: { left: 0, right: 0, unrated: 0 }, canon: [], refs: { ...st.refs, route: 'not_checked' } };
}
// in most languages other than English a comma is the decimal mark: "t(45) = 2,31; p = 0,024". Same length, so positions stay right.
export const points = (doc, t) => !doc.lang || doc.lang.code === 'en' ? t : t.replace(/([=<>\u2264\u2265]\s*[-\u2212\u2013]?\s?\d*),(\d+)/g, '$1.$2');
