#!/usr/bin/env node
/**
 * After `astro build`: every internal link and asset in dist/ must resolve to a built file,
 * and pages that are unpublished (drafts, `published: false`) must not have been built.
 * Usage: node scripts/check-links.mjs [distDir]
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = process.argv[2] || new URL('../dist', import.meta.url).pathname;
const walk = (p) => (statSync(p).isFile() ? [p] : readdirSync(p).flatMap((f) => walk(join(p, f))));
const pages = walk(DIST).filter((f) => f.endsWith('.html'));
const broken = [];

// Paths answered by other Cloudflare Workers on this domain, not by files in dist/.
const WORKER_ROUTES = ['/api/scholarsky/'];

const resolves = (url) => {
  const path = decodeURIComponent(url.split(/[?#]/)[0]);
  if (WORKER_ROUTES.some((r) => path === r.slice(0, -1) || path.startsWith(r))) return true;
  if (!path || path === '/') return existsSync(join(DIST, 'index.html'));
  const p = join(DIST, path);
  return existsSync(p) && statSync(p).isFile() ? true : existsSync(join(p, 'index.html')) || existsSync(`${p}.html`);
};

for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  for (const m of html.matchAll(/\s(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
    if (!resolves(m[1])) broken.push(`${relative(DIST, page)} → ${m[1]}`);
  }
}

// Unpublished content keeps its source but must not ship as a page.
const content = new URL('../content/deep-dives', import.meta.url).pathname;
const hidden = [];
if (existsSync(content)) {
  for (const f of walk(content).filter((f) => f.endsWith('index.mdx'))) {
    const fm = (readFileSync(f, 'utf8').match(/^---\n([\s\S]*?)\n---/) || [])[1] || '';
    if (/^published:\s*false/m.test(fm) || /^status:\s*['"]?draft/m.test(fm)) {
      const [theme, slug] = relative(content, f).split('/');
      if (existsSync(join(DIST, 'deep-dives', theme, slug))) hidden.push(`/deep-dives/${theme}/${slug}/ was built but is unpublished`);
    }
  }
}

// Notes follow the same rule.
const notes = new URL('../content/notes', import.meta.url).pathname;
if (existsSync(notes)) {
  for (const f of walk(notes).filter((f) => f.endsWith('index.mdx'))) {
    const fm = (readFileSync(f, 'utf8').match(/^---\n([\s\S]*?)\n---/) || [])[1] || '';
    if (/^published:\s*false/m.test(fm) || /^status:\s*['"]?draft/m.test(fm)) {
      const slug = (fm.match(/^slug:\s*['"]?([^'"\n]+)/m) || [])[1] || relative(notes, f).split('/')[0];
      if (existsSync(join(DIST, 'notes', slug))) hidden.push(`/notes/${slug}/ was built but is unpublished`);
    }
  }
}

const all = [...broken.map((b) => `broken link: ${b}`), ...hidden];
if (all.length) {
  console.error(`Link check: ${all.length} problem(s)\n` + all.join('\n'));
  process.exit(1);
}
console.log(`Link check: ${pages.length} pages, every internal link resolves; no unpublished pages built.`);
