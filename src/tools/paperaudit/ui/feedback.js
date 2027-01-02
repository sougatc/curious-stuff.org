// "Report a problem" and "Send feedback". Nothing is sent from here: the reader sees the exact message,
// then opens it in their own email program, opens it as a GitHub issue, or copies it.
//   openFeedback()                                                   general feedback
//   openFeedback({ result_id, rule_id, tier, page, gap, quote })     one finding
//   openFeedback({ result_id }, 'missed')                            something the checks missed
import { h } from './dom.js';
export const MAIL = 'help@curios-stuff.org';
export const ISSUES = 'https://github.com/sougatc/curious-stuff.org/issues/new';
const MAIL_MAX = 1900, WEB_MAX = 7000; // longer links are cut by some email programs and by GitHub
const ONE = [['wrong', 'The finding is wrong'], ['tier', 'Right, but too strong or too weak'], ['page', 'Wrong page or wrong words'], ['unclear', 'I do not understand it']];
const ANY = [['missed', 'It missed something'], ['broken', 'Something did not work'], ['idea', 'An idea or a request'], ['other', 'Something else']];
const ASK = {
  wrong: ['Why is it wrong?', 'For example: the other three people are counted in the next sentence.'],
  tier: ['What would be fairer?', 'For example: this is a question, not a clear mismatch.'],
  page: ['What does the page show?', 'For example: the table on that page has two header rows.'],
  unclear: ['Which part is unclear?', 'For example: I do not know what this term means.'],
  missed: ['What should it have found?', 'Describe the kind of gap. You do not have to name the paper.'],
  broken: ['What happened, and what did you expect?', 'For example: the download button did nothing on my phone.'],
  idea: ['What would help you?', 'For example: check all the papers of one issue together.'],
  other: ['Your message', '']
};
const clean = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// The message, as plain text. Exactly this, and nothing else, goes into the email, the issue or the clipboard.
export function compose({ kind, text, finding: f, withId, withPaper }) {
  const label = [...ONE, ...ANY].find(k => k[0] === kind)?.[1] || 'Feedback', L = [`PaperAudit feedback: ${label}`];
  if (f?.rule_id) L.push(`Rule: ${clean(f.rule_id, 30)}${f.tier ? ` (Tier ${clean(f.tier, 1)})` : ''}`);
  if (f?.rule_id && f.page != null && f.page !== '') L.push(`Page: ${clean(f.page, 20)}`);
  if (withId && f?.result_id) L.push(`Result ID: ${clean(f.result_id, 30)}`);
  if (withPaper && f?.gap) L.push(`Finding: ${clean(f.gap, 400)}`);
  if (withPaper && f?.quote) L.push(`Words from the paper: "${clean(f.quote, 300)}"`);
  L.push('', text.trim() || '(no comment added)');
  return { subject: `PaperAudit: ${label}${f?.rule_id ? ` (${clean(f.rule_id, 30)})` : ''}`, body: L.join('\n') };
}
export function links(m) {
  const e = encodeURIComponent, paste = '(The message was too long for a link. It has been copied: paste it here.)';
  const mail = b => `mailto:${MAIL}?subject=${e(m.subject)}&body=${e(b.replace(/\n/g, '\r\n'))}`, web = b => `${ISSUES}?title=${e(m.subject)}&body=${e(b)}`;
  const mLong = mail(m.body).length > MAIL_MAX, wLong = web(m.body).length > WEB_MAX;
  return { mail: mail(mLong ? paste : m.body), web: web(wLong ? paste : m.body), mLong, wLong };
}

let uid = 0;
export function openFeedback(finding = null, start) {
  const root = document.getElementById('paperaudit') || document.body, back = document.activeElement, id = 'pf-' + ++uid, one = !!finding?.rule_id, kinds = one ? ONE : ANY;
  let kind = kinds.some(k => k[0] === start) ? start : kinds[0][0];
  const say = h('p', { class: 'pf-say', role: 'status' }), pre = h('pre', { class: 'pf-msg', id: id + '-m', tabindex: 0, 'aria-label': 'The exact message' });
  const lab = h('label', { class: 'pf-lab', for: id + '-t' }), box = h('textarea', { id: id + '-t', rows: 4, maxlength: 1500, on: { input: () => draw() } });
  const check = (label, note, on) => { const c = h('input', { type: 'checkbox', checked: on, on: { change: () => draw() } }); return [c, h('label', { class: 'pf-chk' }, c, h('span', null, label, h('small', null, note)))]; };
  const [cId, lId] = check('Include the result ID', 'A code for this paper and these rules. Nobody can turn it back into the paper, but someone who has the same paper could match it.', true);
  const [cPaper, lPaper] = check('Include the finding and the words quoted from the paper', 'Helps us repeat the problem. Leave it off if the paper is confidential or unpublished.', false);
  const mail = h('a', { class: 'btn-primary', on: { click: () => go('mail') } }, 'Open in my email'), web = h('a', { class: 'btn-secondary', target: '_blank', rel: 'noopener noreferrer', referrerpolicy: 'no-referrer', on: { click: () => go('web') } }, 'Open as a GitHub issue ↗');
  let msg, L;
  async function copy(done) {
    const t = `${msg.subject}\n\n${msg.body}`;
    try { await navigator.clipboard.writeText(t); say.textContent = done; }
    catch { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); say.textContent = 'Copying is blocked in this browser. The message is selected: copy it by hand.'; }
  }
  function go(how) {
    if (how === 'mail' ? L.mLong : L.wLong) copy('This message is too long for a link, so it has been copied. Paste it into the page that opens.');
    else say.textContent = how === 'mail' ? `If no email window opens, copy the message and send it to ${MAIL}.` : 'GitHub opens in a new tab. Nothing is public until you submit it there.';
  }
  function draw() {
    msg = compose({ kind, text: box.value, finding, withId: cId.checked, withPaper: cPaper.checked }); L = links(msg);
    pre.textContent = msg.body; mail.href = L.mail; web.href = L.web; lab.textContent = ASK[kind][0]; box.placeholder = ASK[kind][1];
  }
  const shut = h('button', { type: 'button', class: 'pf-x', 'aria-label': 'Close', on: { click: () => d.close() } }, '✕');
  const d = h('dialog', { class: 'pf-box', 'aria-labelledby': id + '-h' },
    h('div', { class: 'pf-head' }, h('h2', { class: 'serif', id: id + '-h' }, one ? 'Report a problem with this finding' : 'Send feedback'), shut),
    h('div', { class: 'pf-body' },
      one && h('p', { class: 'pf-sub' }, h('span', { class: 'mono' }, finding.rule_id), ` · Tier ${finding.tier}`, finding.page != null && finding.page !== '' ? ` · page ${finding.page}` : ''),
      h('fieldset', null, h('legend', { class: 'pf-lab' }, 'What is it about?'), h('div', { class: 'pf-kinds' }, kinds.map(([k, l]) => h('label', { class: 'pf-kind' }, h('input', { type: 'radio', name: id + '-k', value: k, checked: k === kind, on: { change: () => { kind = k; draw(); } } }), h('span', null, l))))),
      lab, box, finding?.result_id && lId, (finding?.gap || finding?.quote) && lPaper,
      h('p', { class: 'pf-lab' }, 'This exact message, and nothing else'), pre,
      h('div', { class: 'pf-acts' }, mail, web, h('button', { type: 'button', class: 'btn-secondary', on: { click: () => copy('Copied.') } }, 'Copy the message')), say,
      h('p', { class: 'pf-note' }, `PaperAudit sends nothing by itself. Email goes to ${MAIL} when you press send, and shows us your address. The GitHub button passes this message to GitHub, and the issue is public once you submit it there. It needs a GitHub account.`)));
  d.addEventListener('click', e => { if (e.target === d && !box.value.trim()) d.close(); }); // a stray click must not lose what was typed
  d.addEventListener('close', () => { d.remove(); if (back?.isConnected) back.focus({ preventScroll: true }); });
  draw(); root.append(d); d.showModal(); d.querySelector('input[type=radio]:checked')?.focus(); return d;
}
// Ready-made buttons, so the page needs one line for each place.
export const reportButton = (finding, label = 'Report a problem') => h('button', { type: 'button', class: 'btn-secondary', on: { click: () => openFeedback(finding) } }, label);
export const feedbackLink = (label = 'Send feedback', finding = null, start) => h('button', { type: 'button', class: 'pa-link', on: { click: () => openFeedback(finding, start) } }, label);
