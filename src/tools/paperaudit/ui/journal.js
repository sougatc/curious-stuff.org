// The journal card: what the paper prints, then what open records add when the reader asks. Context only; it never raises a finding.
import { h, fill, info, ext, num, short } from './dom.js';
import { readJournal, lookupJournal, journalRows, makeTable, issnOk, nameKey } from '../journal/journal.js';
const mem = new WeakMap(); let table = null, loading = null;
const loadTable = base => (loading ||= fetch(new URL('journals.json', new URL(base.replace(/\/?$/, '/'), document.baseURI))).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(j => (table = makeTable(j))).catch(() => { loading = null; return null; }));
const stateOf = res => { const d = res?._x?.doc; if (!d) return null; if (!mem.has(d)) mem.set(d, { facts: readJournal(d), rec: null }); return mem.get(d); };

const TIP = {
  card: ['The journal', 'Where and when the paper came out, and what open records say about the journal.', 'Read from the paper first. Open records are asked only when you press the button.'],
  volume: ['Volume', 'The yearly or running set that this paper belongs to.', 'Read from the title page or the running head. Papers published online early often have none yet.'],
  issue: ['Issue (edition)', 'The single edition of the journal within that volume.', 'Read from the title page or the running head.'],
  received: ['Submitted', 'The day the journal first received the paper.', 'Read from a "Received" or "Submitted" line, or from the date the publisher gave Crossref.'],
  accepted: ['Accepted', 'The day the editors agreed to publish it.', 'Read from an "Accepted" line, or from the date the publisher gave Crossref.'],
  online: ['Published online', 'The day the paper first appeared on the web.', 'Read from a "Published online" line, or from Crossref.'],
  wait: ['Submission to acceptance', 'How long the journal took to accept the paper. Fields and journals differ widely, so it is not a verdict.', 'The days between the two dates above.'],
  chief: ['Editor-in-chief', 'The person who leads the journal.', 'Shown only when the paper names them. Open records do not hold this reliably, so we link to the journal and never guess.'],
  age: ['Age of the journal', 'Roughly how long the journal has been publishing.', 'This year minus the year of its first paper in OpenAlex. Older issues may be missing from that record.'],
  quartile: ['Quartile, our calculation', 'Q1 is the most-cited quarter of journals in a subject and Q4 the least. It is not the Scimago or Clarivate quartile.', 'ScholarSky ranks the journals most active in each subject by OpenAlex citations per paper over two years, then splits them into four equal groups.'],
  official: ['Official Scimago quartile', 'The quartile most universities quote. Scimago owns it, so we link to it and do not copy it.', 'Opens a search for this journal\u2019s ISSN on scimagojr.com.'],
  c2: ['Citations per paper, 2 years', 'How often the journal\u2019s recent papers are cited, on average. It is close to an impact factor but is not the official one.', 'OpenAlex\u2019s figure on the day shown. It can jump in January, when a new year starts to count.'],
  h: ['h-index', 'A journal with an h-index of 50 has 50 papers cited at least 50 times each. Older and bigger journals score higher.', 'Calculated by OpenAlex.'],
  lists: ['Listed in', 'Open lists and national registers that include this journal. Being absent proves nothing.', 'From the journal\u2019s OpenAlex record.'],
  issn: ['ISSN', 'The journal\u2019s own number, like an ISBN for a book.', 'Read from the paper and checked with its last digit.']
};
const tip = k => { const t = TIP[k]; return t && { title: t[0], meaning: t[1], calc: t[2] }; };

const source = r => r.source && h('span', { class: 'pj-src' }, r.quote ? h('span', { class: 'pa-ht', tip: { title: 'Printed in the paper', meaning: '\u201c' + r.quote + '\u201d', calc: 'These words were read from the paper on this device.' } }, r.source.label) : r.source.url ? ext(r.source.url, r.source.label) : r.source.label, r.also && `, and ${r.also} agrees`);
function value(r) {
  if (r.quartiles) return h('div', { class: 'pj-qs' }, r.quartiles.slice(0, 4).map(q => h('div', { class: 'pj-q' }, h('b', { class: 'mono' }, q.q), h('span', null, q.subject, h('small', null, `${num(q.rank)} of ${num(q.of)}`)))), r.quartiles.length > 4 && h('p', { class: 'pa-muted' }, `and ${r.quartiles.length - 4} more subjects in the report`));
  const v = r.link && r.key !== 'chief' ? ext(/^https?:/i.test(r.link) ? r.link : 'https://' + r.link, r.key === 'homepage' ? r.value.replace(/^https?:\/\/(?:www\.)?/, '').replace(/\/$/, '') : r.value) : r.value;
  return h('span', { class: r.state === 'none' ? 'pj-none' : null }, v);
}
const row = r => h('div', { class: 'pj-row' }, h('dt', null, TIP[r.key] ? h('span', { class: 'pa-ht', tip: tip(r.key) }, r.label) : r.label), h('dd', null, value(r), source(r),
  r.other && h('span', { class: 'pj-src' }, `The record says ${r.other.value} (`, r.other.source.url ? ext(r.other.source.url, r.other.source.label) : r.other.source.label, ')'),
  r.note && h('span', { class: 'pj-src' }, r.note), r.key === 'chief' && r.link && h('span', { class: 'pj-src' }, ext(r.link, 'Editorial board'))));

// what a closed group shows on a phone
const hint = (g, list) => { const v = k => list.find(r => r.key === k); return g === 'This paper' ? [v('volume') && 'Vol. ' + v('volume').value, (v('online') || v('published') || v('issued'))?.value].filter(Boolean).join(', ') : g === 'The journal' ? v('name')?.value || '' : v('quartile')?.quartiles ? v('quartile').quartiles[0].q : v('h') ? 'h-index ' + v('h').value : ''; };

export function mountJournal(el, res, { base = 'data/', fetchImpl } = {}) {
  const st = stateOf(res); if (!el || !st) return; el.classList.add('pj');
  const say = h('p', { class: 'pj-say pa-muted', role: 'status', 'aria-live': 'polite' }, st.say || ''), tell = t => { st.say = say.textContent = t; };
  const draw = () => {
    const rows = journalRows(st.facts, st.rec, table), open = r => r.key === 'official' ? !r.link : r.state === 'none' && !(st.rec && ['chief', 'quartile'].includes(r.key)), shown = rows.filter(r => !open(r)), wait = rows.filter(open), small = matchMedia('(max-width: 620px)').matches, groups = ['This paper', 'The journal', 'Standing'], can = st.facts.doi || st.facts.issn?.length;
    const box = h('input', { type: 'text', class: 'pj-in', 'aria-label': 'ISSN or DOI', placeholder: 'ISSN or DOI, such as 1234-5679', autocomplete: 'off', spellcheck: 'false' });
    // the running lookup belongs to the paper, so leaving this section and coming back cannot start a second one
    const btn = h('button', { type: 'button', class: 'btn-secondary', on: { click: () => st.busy ? st.busy.abort() : go(box) } }, st.busy ? 'Stop' : st.rec ? 'Look it up again' : 'Look up this journal');
    fill(el, h('div', { class: 'pj-head' }, h('h2', { class: 'serif' }, 'The journal ', info(tip('card'), 'the journal')), h('div', { class: 'pj-act' }, !can && !st.rec && !st.busy && box, btn)),
      h('p', { class: 'pj-lead pa-muted' }, can || st.rec ? 'The button sends only the DOI and the ISSN to Crossref, OpenAlex and DOAJ. The paper itself stays on this device.' : 'We could not read a DOI or an ISSN in this paper. Type one to look up the journal.'), say,
      h('div', { class: 'pj-grid' }, groups.filter(g => shown.some(r => r.group === g)).map(g => {
        const list = shown.filter(r => r.group === g), dl = h('dl', null, list.map(row)); if (!small) return h('section', null, h('h3', { class: 'meta-label' }, g), dl);
        return h('details', { open: st.open?.[g], on: { toggle: e => { (st.open ||= {})[g] = e.target.open; } } }, h('summary', null, h('span', { class: 'meta-label' }, g), h('span', { class: 'pj-hint' }, hint(g, list))), dl);
      })),
      wait.length > 0 && h('p', { class: 'pj-wait' }, h('b', null, st.rec ? 'Not found: ' : 'Not known yet: '), wait.map(r => r.key === 'issn' ? r.label : r.label.charAt(0).toLowerCase() + r.label.slice(1)).join(', ') + (st.rec ? '.' : '. The lookup may find some of these.')),
      h('p', { class: 'pj-foot pa-muted' }, 'This is background. A journal\u2019s rank does not show whether a paper is sound, so nothing here adds a finding or changes the result ID.'));
  };
  const go = async box => {
    if (st.busy) return; const t = box.value.trim(), f = { ...st.facts };
    if (!f.doi && !f.issn?.length && !st.rec) { const d = t.match(/10\.\d{4,9}\/\S+/), i = t.toUpperCase().match(/\b(\d{4})-?(\d{3}[\dX])\b/); if (d) st.facts.doi = f.doi = d[0].toLowerCase(); else if (i && issnOk(i[1] + '-' + i[2])) { f.issn = [{ v: i[1] + '-' + i[2], kind: '', quote: '' }]; st.typed = f.issn[0].v; } else { tell('That is not a valid ISSN or DOI. An ISSN has eight characters, such as 1234-5679.'); box.focus(); return; } }
    else if (st.typed && !f.issn?.length) f.issn = [{ v: st.typed, kind: '', quote: '' }];
    const ctl = st.busy = new AbortController(), before = st.rec, show = text => { st.say = text; st.redraw?.(); }; show('Asking Crossref, OpenAlex and DOAJ\u2026');
    const load = loadTable(base).then(() => { if (st.busy === ctl) st.redraw?.(); }), hit = () => f.name && table?.nm.get(nameKey(f.name.v)) || null;
    if (!f.doi && !f.issn?.length) await load;
    const rec = await lookupJournal(f, { signal: ctl.signal, ...(fetchImpl ? { fetchImpl } : {}), issnHint: hit()?.[3] || null, onPart: r => { if (r.ok && st.busy === ctl) { st.rec = r; st.redraw?.(); } } });
    await load; const names = s => [...new Set(rec.log.filter(l => l.state === s).map(l => l.who))].join(' and '), busy = names('busy'), lost = names('no answer'), halted = ctl.signal.aborted; st.busy = null; st.rec = rec.ok ? rec : before;
    const gaps = [busy && `${busy} ${busy.includes(' and ') ? 'were' : 'was'} busy`, lost && `${lost} did not answer`].filter(Boolean).join(', and ');
    show(halted ? (rec.ok ? 'Stopped. What had arrived is shown.' : 'Stopped. Nothing was changed.') : rec.ok ? (gaps ? `Done, but ${gaps}, so some lines may be missing.` : 'Done. Each line shows where it came from.') : rec.busy ? 'The services are busy. Your connection is fine. Try again in a minute.' : !rec.reached ? 'The records could not be reached. Check your connection and try again.' : gaps ? `No record of this journal yet: ${gaps}. Try again in a minute.` : 'None of the three records knows this journal. What the paper prints is unchanged.');
    st.el?.dispatchEvent(new CustomEvent('pj-change', { bubbles: true }));
  };
  // whichever copy of the card is on screen gets the redraw, and keyboard focus stays on the button
  st.el = el; st.redraw = () => { const had = el.contains(document.activeElement); say.textContent = st.say || ''; draw(); st.name?.(); if (had) el.querySelector('.pj-act button')?.focus({ preventScroll: true }); };
  draw();
  // the 400 KB ranking table is fetched only when the card is about to be seen and the paper names a journal it could match
  if (!table && worth(st.facts) && typeof IntersectionObserver === 'function') { const io = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); loadTable(base).then(t => { if (t && st.el === el) st.redraw(); }); }, { rootMargin: '200px' }); io.observe(el); }
}
const worth = f => !/^10\.5555\//.test(f.doi || '') && !!(f.name || f.issn?.length); // 10.5555 is the prefix for invented test papers
// Await this before writing a report, so the quartile is in it even if the reader never scrolled to the card.
export async function journalReady(res, base = 'data/') { const st = stateOf(res); if (st && !table && (worth(st.facts) || st.rec)) await loadTable(base); }
// The journal's name for the line under the title, with a link down to the card. It only scrolls; nothing is sent until the card's own button is pressed.
export function journalLink(res) {
  const st = stateOf(res); if (!st) return null;
  const el = h('span', { class: 'pj-line' }), go = () => { const c = document.getElementById('pa-journal'); if (!c) return; c.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); (c.querySelector('.pj-in') || c.querySelector('.pj-act button'))?.focus({ preventScroll: true }); };
  st.name = () => { const r = journalRows(st.facts, st.rec, table).find(x => x.key === 'name'), had = el.contains(document.activeElement); fill(el, r.state !== 'none' && short(r.value, matchMedia('(max-width: 620px)').matches ? 34 : 60) + ' \u00b7 ', h('button', { type: 'button', class: 'pj-jump', on: { click: go } }, st.rec ? 'Journal details \u2193' : 'Look up this journal \u2193')); if (had) el.querySelector('button').focus({ preventScroll: true }); };
  st.name(); return el;
}
// For the report and the data file: [label, value, source] rows, plus when the records were read.
export function journalForReport(res) {
  const st = stateOf(res); if (!st) return null;
  return { note: 'Background only. Not part of the result ID, and never a finding.', looked_up_at: st.rec?.asked_at || null, rows: journalRows(st.facts, st.rec, table).map(r => [r.label, r.value + (r.other ? ` (the record says ${r.other.value}, ${r.other.source.label})` : ''), r.source?.label || (r.link && r.key === 'official' ? r.link : '')]) };
}
