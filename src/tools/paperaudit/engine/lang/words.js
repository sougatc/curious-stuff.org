// The wordings in use for the paper being read. English patterns stay beside the rules; another language replaces them by name.
// An audit runs from start to end without a pause, so one shared setting is safe. It is set again at the start of every audit.
let cur = null;
export const NO = /(?!)/, NONE = new Set();
export const setWords = s => { cur = s || null; };
// the language's own pattern, or the English one
export const W = (k, en) => cur && k in cur ? cur[k] : en;
// either of the two: used where a paper may state something in its own language or in English
export const either = (k, en) => cur && k in cur ? { test: t => cur[k].test(t) || en.test(t), exec: t => cur[k].exec(t) || en.exec(t) } : en;
