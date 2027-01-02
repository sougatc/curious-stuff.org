// The panel on figures in "Data and maths", with the button that reads charts kept as pictures.
import { h, plural } from './dom.js';
import { panel, none, ruleTip, pageBtn } from './parts.js';
const SAY = {
  'CHART-01': 'Scales that do not say what they show', 'CHART-02': 'Scales with no unit', 'CHART-03': 'Bars that do not start at zero', 'CHART-04': 'Parts that do not make 100%', 'CHART-05': 'Bars that do not match their number',
  'CHART-06': 'Uneven scales', 'CHART-07': 'Colours with no key', 'CHART-08': 'Figures the text never mentions', 'CHART-09': 'Numbers that differ from the text'
};
const WHAT = { chart: 'chart, checked', pie: 'pie chart, checked', picture: 'picture, not read yet', table: 'a table, not checked as a chart', other: 'not recognised as a chart', none: 'caption found, no drawing found' };
export const charts = app => {
  const c = app.res.stats.charts; if (!c) return panel('Do the charts say what they show?', 'charts', none(app.input?.kind === 'pdf' ? 'No numbered figure was found in the paper.' : 'Charts can be checked only in a PDF.'));
  const bad = id => c.found[id] || 0, off = app.res.paper.language?.not_run || [];
  const say = h('p', { class: 'pa-small pa-muted', role: 'status' }), kids = [h('p', { class: 'pa-small' }, `${plural(c.total, 'numbered figure')} found, ${c.checked} checked as ${c.checked === 1 ? 'a chart' : 'charts'}.`)];
  if (c.checked) kids.push(h('div', { class: 'pa-facts' }, Object.entries(SAY).filter(([id]) => !off.includes(id)).map(([id, t]) => { const n = bad(id); return h('p', null, h('span', { tip: ruleTip(id) }, t), h('b', null, n ? `${n} found` : !c.drawn && ['CHART-06', 'CHART-07'].includes(id) ? 'Not checked in pictures' : 'None found')); })));
  if (c.waiting) {
    kids.push(h('p', { class: 'pa-small' }, `${c.waiting === 1 ? 'One figure is' : `${c.waiting} figures are`} kept as ${c.waiting === 1 ? 'a picture' : 'pictures'}, so ${c.waiting === 1 ? 'it was' : 'they were'} not read.`));
    if (app.pdf && app.pictures) { const b = h('button', { type: 'button', class: 'btn-secondary', on: { click: () => app.pictures(b, say) } }, c.waiting === 1 ? 'Read this picture' : 'Read these pictures'); kids.push(h('div', { class: 'pa-chartbtn' }, b), h('p', { class: 'pa-small pa-muted' }, 'This fetches a reading tool of about 10 MB, once, and takes some seconds for each picture. Your paper stays on this device. Small print in a picture is often missed, so fewer faults are found than in drawn charts. The result ID changes.'), say); }
    else kids.push(h('p', { class: 'pa-small pa-muted' }, 'To read them, add this paper on its own.'));
  }
  kids.push(h('details', { class: 'pa-more' }, h('summary', null, 'See every figure'), h('div', { class: 'pa-facts' }, c.list.map(f => h('p', null, h('span', null, h('b', null, f.label), h('span', { class: 'pa-muted' }, ` ${f.read && !['chart', 'pie'].includes(f.kind) ? 'picture, no chart recognised' : f.read ? 'chart in a picture, checked in part' : WHAT[f.kind] || WHAT.other}`)), pageBtn(app, f.page, f.quote))))));
  return panel('Do the charts say what they show?', 'charts', kids);
};
