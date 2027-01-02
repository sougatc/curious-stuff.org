// The words about language that appear on the page, in the downloads and in the batch list. No page needed, so a background worker can use them too.
import { RULES } from '../engine/catalogue.js';
import { NAMES } from '../engine/lang.js';
const total = Object.keys(RULES).length;
export const L = r => r.paper?.language;
export const limited = r => L(r)?.level === 'basic';
export const where = l => l.code === 'und' ? 'this language' : l.name;
export const ran = l => Object.keys(RULES).filter(id => !l.not_run.includes(id));
// two or three plain sentences, used on the page, in the downloads and in the batch list
export function languageNote(r) {
  const l = L(r); if (!l || l.level === 'full') return null; const k = total - l.not_run.length;
  const also = l.also ? ` Part of the text is in ${NAMES2(l.also)}.` : '';
  if (l.level === 'trial') return { label: `This paper is in ${l.name}.`, text: `${k} of ${total} checks were used, with ${l.name} wordings. They are new, and no ${l.name}-speaking scholar has reviewed them yet, so compare each finding with the page.${l.not_run.length ? ` Not checked: ${l.not_run.map(id => RULES[id].title.toLowerCase()).join('; ')}.` : ''}${also}` };
  return { label: l.code === 'und' ? 'We could not tell which language this paper is in.' : `This paper is in ${l.name}.`, text: `${l.code === 'und' ? 'The text may be in an old font that turns into scrambled letters, or in a language we do not know yet. ' : ''}Most of our checks look for English words, so only ${k} of ${total} were used. The other ${l.not_run.length} did not run. A short list of findings here does not mean the paper is sound.${also}` };
}
const NAMES2 = c => NAMES[c] || 'another language';
export const languageLine = r => { const l = L(r); return !l || l.level === 'full' ? null : `${l.code === 'und' ? 'Not identified' : l.name}: ${total - l.not_run.length} of ${total} checks used`; };
export const notRunList = r => limited(r) ? L(r).not_run.map(id => RULES[id].title) : [];
export const checksWord = r => limited(r) ? `ran the ${total - L(r).not_run.length} checks that work in ${where(L(r))}` : L(r)?.level === 'trial' ? `ran ${total - L(r).not_run.length} of ${total} checks with ${L(r).name} wordings` : 'ran all twelve checks';
