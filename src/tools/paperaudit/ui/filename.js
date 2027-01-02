// Names for everything that is saved. One place, so every download reads the same way:
// PaperAudit_Nath-2026_Title-in-a-few-words_PA-2027-0102-XXXXXXXX_report.pdf
// No page needed, so tests can use it too. Nothing here is part of the result ID.
export const TOOL = 'PaperAudit'; // the only place to change if the tool is renamed
const PARTICLE = /^(?:de|del|della|di|da|dos|van|von|der|den|ter|la|le|bin|al|el)$/i;
// letters and digits of any script; accents are dropped from Latin letters only, so Hindi or Chinese words stay whole
const words = t => String(t ?? '').normalize('NFKD').replace(/(\p{Script=Latin})[\u0300-\u036f]+/gu, '$1').normalize('NFC').replace(/['\u2019\u02bc]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
// whole words only, up to k characters; one very long word is cut
const some = (t, k) => { let s = ''; for (const w of words(t)) { const n = s ? s + '-' + w : w; if ([...n].length > k) break; s = n; } return s || [...(words(t)[0] || '')].slice(0, k).join('').normalize('NFC'); };
const SMALL = /-(?:a|an|the|and|or|of|in|on|to|for|from|with|by|at|as|is)$/i; // a short title should not stop on one of these
const title = (t, k) => { let s = some(t, k); while (words(t).join('-') !== s && SMALL.test(s)) s = s.replace(SMALL, ''); return s; };
const surname = a => { const w = String(a || '').split(',')[0].trim().split(/\s+/); let i = w.length - 1; while (i > 0 && PARTICLE.test(w[i - 1])) i--; return some(w.slice(i).join(' '), 24); };

// "Nath-2026", "Cerioli-Formozov-2024", "OBrien-et-al"; empty when no author was read
export function who(paper) {
  const a = (paper?.authors || []).map(surname).filter(Boolean); if (!a.length) return '';
  return (a.length > 2 ? a[0] + '-et-al' : a.join('-')) + (paper.year ? '-' + paper.year : '');
}
const titleOf = (paper, file, k) => title(/^untitled paper$/i.test(paper?.title || '') ? '' : paper?.title, k) || title(String(file || '').replace(/\.[a-z0-9]{1,5}$/i, ''), k) || 'paper';

// kind: 'report' or 'data'; leave out kind and type for a name without an ending (the print window)
export function fileName(app, kind, type) {
  const p = app.res.paper, parts = [TOOL, app.sample && 'SAMPLE', who(p), titleOf(p, app.name, 40), app.res.result_id, kind];
  return parts.filter(Boolean).join('_') + (type ? '.' + type : '');
}
// folder for one paper inside the download for several papers; short, because Windows limits the whole path
export const folderName = (n, paper, file) => `${String(n).padStart(2, '0')}_${who(paper) || titleOf(paper, file, 30)}`;
// the day is the reader's India date, as on the report itself
export const batchName = (n, when = Date.now()) => `${TOOL}_${n}-${n === 1 ? 'paper' : 'papers'}_${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(when))}.zip`;
