// Live lookup, only when the reader asks. Sends DOIs to Crossref and OpenAlex, never the paper's text. Results are pinned and hashed.
import { sha256, stableJson, fold, deaccent, uniq, plural } from './text.js';
import { finish } from './audit.js';
export const HOSTS = ['https://api.crossref.org', 'https://api.openalex.org'];
const clean = d => String(d || '').toLowerCase().replace(/^https?:\/\/(?:dx\.)?doi\.org\//, '');
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export function fromCrossref(m) {
  const up = (m['updated-by'] || []).filter(u => /retract|withdraw|removal/i.test(u.type || '')), yr = k => m[k]?.['date-parts']?.[0]?.[0];
  return { title: strip(m.title?.[0]), years: uniq(['issued', 'published-print', 'published-online', 'published'].map(yr).filter(Boolean)).sort(), authors: (m.author || []).map(a => a.family || a.name).filter(Boolean).slice(0, 12), retracted: up.length > 0 || /^(?:retracted|withdrawn)\b/i.test(strip(m.title?.[0])), notice: up[0]?.DOI ? clean(up[0].DOI) : null, funders: uniq((m.funder || []).map(f => f.name).filter(Boolean)), awards: uniq((m.funder || []).flatMap(f => f.award || [])), refs: (m.reference || []).map(r => clean(r.DOI)).filter(Boolean) };
}
export function fromOpenAlex(w) {
  return { oa: String(w.id || '').split('/').pop(), title: strip(w.title), years: w.publication_year ? [w.publication_year] : [], retracted: !!w.is_retracted, funders: uniq([...(w.funders || []).map(f => f.display_name), ...(w.awards || []).map(a => a.funder_display_name)].filter(Boolean)), cites: (w.referenced_works || []).map(x => String(x).split('/').pop()) };
}

export async function lookup(res, { fetchImpl = (...a) => fetch(...a), key = '', onProgress = () => {}, signal, wait = 220, limit = 12000 } = {}) {
  const alt = new Map(res.references.filter(r => r.doi && r.doi_alt).map(r => [r.doi, r.doi_alt])), own = res.paper.doi, dois = uniq([own, ...res.references.map(r => r.doi)].filter(d => d && /^10\.\d{4,9}\/\S{2,}$/.test(d))), rec = {}, log = { crossref: { asked: 0, found: 0, missing: 0, failed: 0 }, openalex: { asked: 0, found: 0, failed: 0 } };
  const total = dois.length + Math.ceil(dois.length / 40); let done = 0;
  const pause = ms => new Promise(r => { if (signal?.aborted) return r(); const t = setTimeout(r, ms); signal?.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true }); });
  // one request with a time limit that also covers reading the answer
  const ask = async u => { const c = new AbortController(), stop = () => c.abort(), t = setTimeout(stop, limit); signal?.addEventListener('abort', stop, { once: true }); try { const r = await fetchImpl(u, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }), body = r.ok ? await r.json() : null; return { ok: r.ok, status: r.status, after: Number(r.headers?.get?.('retry-after')) || 0, body }; } catch (e) { if (c.signal.aborted && !signal?.aborted) throw Object.assign(new Error('slow'), { slow: true }); throw e; } finally { clearTimeout(t); signal?.removeEventListener('abort', stop); } };
  for (let i = 0; i < dois.length; i += 40) { // OpenAlex takes many DOIs in one request
    const part = dois.slice(i, i + 40).filter(d => !/[|,]/.test(d)); if (signal?.aborted) break; log.openalex.asked += part.length;
    try {
      const u = `${HOSTS[1]}/works?filter=doi:${part.map(encodeURIComponent).join('|')}&per-page=50&select=id,doi,title,publication_year,is_retracted,referenced_works,funders,awards${key ? '&api_key=' + encodeURIComponent(key) : ''}`;
      const r = await ask(u); if (!r.ok) throw new Error(String(r.status));
      for (const w of r.body.results || []) { const d = clean(w.doi); if (part.includes(d)) { (rec[d] ||= {}).openalex = fromOpenAlex(w); log.openalex.found++; } }
    } catch (e) { if (e.slow || signal?.aborted) { log.openalex.failed += part.length; onProgress(++done, total); continue; } // the shared daily allowance may be used up; single records are free
      let miss = 0; for (const d of part) { if (signal?.aborted) break; try { const r = await ask(`${HOSTS[1]}/works/doi:${encodeURIComponent(d)}?select=id,doi,title,publication_year,is_retracted,referenced_works,funders,awards${key ? '&api_key=' + encodeURIComponent(key) : ''}`); if (r.status === 404) continue; if (!r.ok) throw new Error(String(r.status)); (rec[d] ||= {}).openalex = fromOpenAlex(r.body); log.openalex.found++; miss = 0; await pause(wait / 2); } catch { if (++miss < 2) { log.openalex.failed++; await pause(wait); continue; } log.openalex.failed += part.length - part.indexOf(d); break; } }
    }
    onProgress(++done, total);
  }
  let refused = 0; for (const [n, d] of dois.entries()) { // Crossref allows five single lookups a second, one at a time
    if (signal?.aborted) break; if (refused >= 3) { log.crossref.failed += dois.length - n; log.crossref.stopped = true; break; } log.crossref.asked++; const was = log.crossref.failed;
    for (let t = 0, form = d; t < 2; t++) try {
      const r = await ask(`${HOSTS[0]}/works/${encodeURIComponent(form)}`);
      if (r.status === 404 && alt.has(d) && form === d) { form = alt.get(d); t = -1; await pause(wait); continue; } // broken over a line: try it with the hyphen
      if (r.status === 404 && alt.has(d)) { log.crossref.unsure = (log.crossref.unsure || 0) + 1; break; } // never called missing
      if (r.status === 404) { (rec[d] ||= {}).missing = true; log.crossref.missing++; break; }
      if (r.status === 429 && !t) { await pause(Math.min(r.after * 1000 || 3000, 10000)); continue; }
      if (!r.ok) throw new Error(String(r.status));
      (rec[d] ||= {}).crossref = { ...fromCrossref(r.body.message || {}), ...(form !== d ? { doi: form } : {}) }; log.crossref.found++; break;
    } catch (e) { if (t || e.slow || signal?.aborted) { log.crossref.failed++; break; } await pause(wait); }
    refused = log.crossref.failed > was ? refused + 1 : 0;
    onProgress(++done, total); await pause(wait);
  }
  return { records: rec, log, asked_at: new Date().toISOString(), dois };
}

const toks = s => new Set(deaccent(s).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3));
const share = (a, b) => { const A = toks(a), B = toks(b); if (!A.size || !B.size) return 1; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size); };
const same = (a, b) => { const x = fold(a), y = fold(b); return x.length > 3 && y.length > 3 && (x.includes(y) || y.includes(x)) || share(a, b) >= 0.6; };

// Turns the pinned records into findings and a revision 2 result. Same records, same result.
export function applyLookup(res, net) {
  const x = res._x, { refs, doc } = x, R = net.records, F = [], byRef = {}, sha = sha256(stableJson(R));
  const q = r => ({ page: r.page, quote: r.raw.replace(/\s+/g, ' ').split(' ').slice(0, 24).join(' ') });
  const add = (rule_id, tier, o) => F.push({ rule_id, tier, title: o.title, dimension: o.dim || 9, band: 1, confidence: 'live_record', pages: uniq((o.occ || []).map(e => e.page).filter(v => v != null)), snippet_verbatim: o.occ?.[0]?.quote || '', evidence: o.occ || [], evidence_total: (o.occ || []).length, observed_gap: o.gap, schema_comparison: o.std, verify_step: o.verify, source: o.source || null, key: o.key });
  const dead = [];
  for (const r of refs.list) if (r.doi) {
    const k = R[r.doi]; if (!k) continue; const c = k.crossref, o = k.openalex, t = c?.title || o?.title || '', v = byRef[r.n] = { title: t, years: uniq([...(c?.years || []), ...(o?.years || [])]), retracted: !!(c?.retracted || o?.retracted), missing: !c && !o && !!k.missing, match: null };
    if (v.missing) { dead.push(r); continue; }
    if (t && r.title) { const s = share(r.title, t), who = (c?.authors || []).some(a => r.keys.includes(fold(a)) || fold(r.raw).includes(fold(a))); v.match = s >= 0.5 || who ? 'same' : 'different'; if (s < 0.3 && c?.authors?.length && !who) add('REF-05', 'A', { title: 'DOI leads to a different work', occ: [q(r)], gap: `The entry is "${r.title.slice(0, 110)}". The DOI is registered to "${t.slice(0, 110)}".`, std: 'The DOI, title and author in an entry describe one work.', verify: `Open https://doi.org/${r.doi}`, source: { label: 'Crossref record', url: 'https://doi.org/' + r.doi }, key: r.doi }); }
    if (v.retracted) add('REF-06', r.cites?.length ? 'A' : 'B', { title: 'Retracted work cited', occ: [q(r), ...(r.cites || []).slice(0, 3).map(z => ({ page: doc.pageOf(z.p, z.idx), quote: z.text }))], gap: `${r.label} has a retraction notice${c?.notice ? ` (${c.notice})` : ''}.`, std: 'A retracted work is cited only with a note that says so.', verify: `Open https://doi.org/${r.doi} and look for the notice. Then read how the paper uses it.`, source: { label: 'Retraction notice', url: 'https://doi.org/' + (c?.notice || r.doi) }, key: r.doi });
  }
  if (dead.length) add('DOI-01', 'B', { title: 'DOI not found in Crossref or OpenAlex', occ: dead.slice(0, 12).map(q), gap: `${plural(dead.length, 'DOI has', 'DOIs have')} no record: ${dead.slice(0, 6).map(r => r.doi).join(', ')}.`, std: 'Each DOI opens at https://doi.org/.', verify: 'Open the DOI. Some are registered with DataCite or another agency and still work.', key: 'dead' });
  const me = R[doc.doi || ''], filed = uniq([...(me?.crossref?.funders || []), ...(me?.openalex?.funders || [])]), f = x.stats.funding, extra = filed.filter(n => !f.names.some(m => same(m, n)) && !doc.mainText.toLowerCase().includes(n.toLowerCase()));
  if (extra.length) add('FUND-02', 'B', { title: 'Funder in the DOI record, not in the paper', dim: 2, occ: f.evidence ? [f.evidence] : [], gap: `The DOI record names ${extra.join(', ')}. The paper ${f.state === 'named' ? 'does not name them' : f.state === 'declared_none' ? 'says there was no funding' : 'has no funding statement'}.`, std: 'The paper and its DOI record name the same funders.', verify: `Open https://api.crossref.org/works/${doc.doi} and look for "funder".`, source: { label: 'Crossref record', url: 'https://doi.org/' + doc.doi }, key: 'fund' });
  // who cites whom inside the list
  const id = new Map(refs.list.filter(r => R[r.doi]?.openalex).map(r => [R[r.doi].openalex.oa, r])), edges = [], loops = [];
  for (const [a, r] of id) for (const b of R[r.doi].openalex.cites) if (id.has(b) && b !== a) edges.push([r.n, id.get(b).n]);
  for (const [a, b] of edges) if (a < b && edges.some(([p, s]) => p === b && s === a)) loops.push([a, b]);
  const lab = n => refs.list.find(r => r.n === n).label;
  if (loops.length) add('CITE-05', 'C', { title: 'Sources that cite each other', occ: loops.slice(0, 6).map(([a]) => q(refs.list.find(r => r.n === a))), gap: `${plural(loops.length, 'pair', 'pairs')} of listed works cite each other: ${loops.slice(0, 5).map(([a, b]) => `${lab(a)} and ${lab(b)}`).join('; ')}.`, std: 'Key claims rest on sources that reached them separately.', verify: 'Look at whether each source brings its own evidence or repeats the other.', key: 'loop' });
  return finish({ ...x, meta: { sha256: sha, findings: F, byRef, network: { asked_at: net.asked_at, log: net.log, edges, loops, filed_funders: filed, matched: id.size, records: R } } });
}
