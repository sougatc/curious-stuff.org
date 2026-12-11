#!/usr/bin/env node
/**
 * House-style check for curios-stuff.org (no dependencies).
 * Runs in CI on every pull request and locally with `npm run check:style`.
 * The rules live in CLAUDE.md and docs/STYLE_GUIDE.md; this script enforces the mechanical ones.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SCAN = ['src', 'content', 'public/_headers'];
const TEXT = /\.(astro|ts|js|mjs|css|md|mdx|json|html)$/;
const problems = [];

function walk(p) {
  if (!existsSync(p)) return [];
  if (statSync(p).isFile()) return [p];
  return readdirSync(p).flatMap((f) => walk(join(p, f)));
}
const files = SCAN.flatMap((d) => walk(join(ROOT, d))).filter((f) => TEXT.test(f) || f.endsWith('_headers'));

const report = (file, line, rule, text) =>
  problems.push(`${relative(ROOT, file)}:${line}  ${rule}  ${text.trim().slice(0, 90)}`);

for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const rel = relative(ROOT, file);
  const isStyle = file.endsWith('.css');
  lines.forEach((l, i) => {
    const n = i + 1;
    // 1. No em dashes anywhere in the site (use a colon, comma, brackets or a new sentence).
    if (l.includes('—')) report(file, n, 'em-dash', l);
    // 2. Fonts are self-hosted: no Google Fonts or other font CDNs.
    if (/fonts\.(googleapis|gstatic)\.com|use\.typekit|fonts\.bunny/.test(l)) report(file, n, 'font-cdn', l);
    // 3. No text smaller than 13px in the site's own stylesheets.
    if (isStyle) {
      for (const m of l.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)(px|rem)/g)) {
        const px = m[2] === 'rem' ? Number(m[1]) * 16 : Number(m[1]);
        if (px < 13 && !/max\(\s*1[23]px/.test(l)) report(file, n, `text-under-13px (${px}px)`, l);
      }
    }
    // 4. "Coming Soon..." is written one way, and is never a link.
    if (/coming soon/i.test(l) && !/Coming Soon\.\.\./.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l) && !rel.startsWith('content/deep-dives'))
      report(file, n, 'coming-soon-wording', l);
    if (/<a\b[^>]*>\s*Coming Soon/.test(l)) report(file, n, 'coming-soon-is-a-link', l);
    // 5. External links open safely.
    if (/target="_blank"/.test(l) && !/rel="[^"]*noopener/.test(l)) report(file, n, 'blank-without-noopener', l);
  });
}

// 6. Every deep-dive page carries the standard it was built to.
for (const f of walk(join(ROOT, 'src/pages/deep-dives'))) {
  if (!f.endsWith('index.astro') || f.includes('[')) continue;
  const depth = relative(join(ROOT, 'src/pages/deep-dives'), f).split('/').length;
  if (depth === 3 && !readFileSync(f, 'utf8').includes('deep-dive-standard'))
    report(f, 1, 'missing-deep-dive-standard-meta', 'add <meta name="deep-dive-standard" content="X.Y" />');
}

if (problems.length) {
  console.error(`House-style check: ${problems.length} problem(s)\n` + problems.join('\n'));
  process.exit(1);
}
console.log(`House-style check: ${files.length} files clean.`);
