#!/usr/bin/env node
/**
 * Re-run the public benchmarks and update content/benchmarks.json.
 * Used by .github/workflows/benchmarks.yml (monthly), which opens a pull request with the result,
 * so the owner approves every change to the published numbers.
 *
 * - Google PageSpeed Insights API v5 (mobile, four categories) for each page in benchmarks.json.
 *   Set PSI_API_KEY (repository secret) for a reliable quota; without it the API may refuse (HTTP 429).
 * - MDN HTTP Observatory API v2.
 * Plain Node 20 (global fetch). Exits non-zero, changing nothing, if any test fails.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../content/benchmarks.json', import.meta.url);
const SITE = 'https://curios-stuff.org';
const KEY = process.env.PSI_API_KEY || '';
const data = JSON.parse(readFileSync(FILE, 'utf8'));

async function pagespeed(path) {
  const q = new URLSearchParams({ url: SITE + path, strategy: 'mobile' });
  for (const c of ['performance', 'accessibility', 'best-practices', 'seo']) q.append('category', c);
  if (KEY) q.set('key', KEY);
  for (let attempt = 1; attempt <= 3; attempt++) {
    const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${q}`);
    if (r.ok) {
      const j = await r.json();
      const cat = j.lighthouseResult.categories;
      const s = (k) => Math.round(cat[k].score * 100);
      return { version: j.lighthouseResult.lighthouseVersion, performance: s('performance'), accessibility: s('accessibility'), bestPractices: s('best-practices'), seo: s('seo') };
    }
    console.warn(`PageSpeed ${path}: HTTP ${r.status} (attempt ${attempt})`);
    await new Promise((res) => setTimeout(res, 20000 * attempt));
  }
  throw new Error(`PageSpeed failed for ${path}`);
}

async function observatory() {
  const r = await fetch('https://observatory-api.mdn.mozilla.net/api/v2/scan?host=curios-stuff.org', { method: 'POST' });
  if (!r.ok) throw new Error(`Observatory: HTTP ${r.status}`);
  const j = await r.json();
  if (j.error) throw new Error(`Observatory: ${j.error}`);
  return { grade: j.grade, score: j.score, passed: j.tests_passed, total: j.tests_quantity };
}

const istDate = () => {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000);
  return `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`;
};

try {
  let version = '';
  for (const p of data.pagespeed.pages) {
    const res = await pagespeed(p.path);
    version = res.version;
    Object.assign(p, { performance: res.performance, accessibility: res.accessibility, bestPractices: res.bestPractices, seo: res.seo });
    console.log(`${p.name}: ${res.performance} / ${res.accessibility} / ${res.bestPractices} / ${res.seo}`);
  }
  data.pagespeed.tool = `Google PageSpeed Insights (Lighthouse ${version}), mobile`;
  Object.assign(data.observatory, await observatory());
  console.log(`Observatory: ${data.observatory.grade} (${data.observatory.score})`);
  data.tested = istDate();
  writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
} catch (e) {
  console.error(String(e));
  process.exit(1);
}
