import fs from 'node:fs';
import path from 'node:path';

const targetDir = path.resolve('public/images/brand');
let hasError = false;

if (fs.existsSync(targetDir)) {
  for (const file of fs.readdirSync(targetDir)) {
    if (!file.endsWith('.svg') || file === 'favicon.svg') continue;
    const raw = fs.readFileSync(path.join(targetDir, file), 'utf8');
    if (/#[0-9a-fA-F]{3,6}/.test(raw)) {
      console.error(`[SVG HYGIENE ERROR] ${file} contains hardcoded hex colors. Use "currentColor" so Dark Mode inverts cleanly.`);
      hasError = true;
    }
  }
}
if (hasError) process.exit(1);
console.log('[SVG HYGIENE PASS] All brand SVGs comply with currentColor monochrome contract.');
