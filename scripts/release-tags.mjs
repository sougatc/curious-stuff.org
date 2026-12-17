// Tags every release on main and publishes a GitHub Release for it, so nobody has to do it by hand.
// Run by .github/workflows/release.yml after each push to main.
//
// How it decides: it walks main's history (first parent, oldest to newest) reading `version` in
// content/site.json. A version's tag goes on the newest commit that still carries that version, which
// with squash merges is that release's merge. Versions that already have a tag are left alone, and
// nothing older than FROM is touched. The release notes are that version's section of docs/CHANGELOG.md.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const FROM = [2, 0, 0]; // releases before v2.0.0 were tagged by hand (or not at all); leave them as they are
const DRY = process.argv.includes('--dry-run');

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const parse = (v) => v.replace(/^v/, '').split('.').map(Number);
const atLeast = (v, min) => { for (let i = 0; i < 3; i++) { if (v[i] !== min[i]) return v[i] > min[i]; } return true; };

const existing = new Set(git('tag', '--list', 'v*').split('\n').filter(Boolean));
// The newest commit on main carrying each version (squash merges: that release's merge).
const head = git('rev-parse', 'HEAD');
const lastFor = new Map();
for (const sha of git('log', '--first-parent', '--reverse', '--format=%H', 'HEAD').split('\n').filter(Boolean)) {
  let version;
  try { version = JSON.parse(git('show', `${sha}:content/site.json`)).version; } catch { continue; }
  if (version) lastFor.set(version, sha);
}

const changelog = git('show', `${head}:docs/CHANGELOG.md`);
const notesFor = (v) => {
  const start = changelog.indexOf(`## \`${v} `);
  if (start < 0) return `See docs/CHANGELOG.md for ${v}.`;
  const next = changelog.indexOf('\n## `', start + 1);
  return changelog.slice(start, next < 0 ? undefined : next).trim();
};

const latest = [...lastFor.keys()].filter((v) => /^v\d+\.\d+\.\d+$/.test(v)).sort((a, b) => {
  const x = parse(a), y = parse(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}).at(-1);

let made = 0;
for (const [version, sha] of lastFor) {
  if (!/^v\d+\.\d+\.\d+$/.test(version) || !atLeast(parse(version), FROM) || existing.has(version)) continue;
  console.log(`${DRY ? '[dry run] ' : ''}tag ${version} -> ${sha.slice(0, 7)}`);
  if (DRY) continue;
  git('tag', '-a', version, sha, '-m', `curios-stuff.org ${version}`);
  git('push', 'origin', `refs/tags/${version}`);
  const file = `/tmp/notes-${version}.md`;
  writeFileSync(file, notesFor(version));
  execFileSync('gh', ['release', 'create', version, '--title', `curios-stuff.org ${version}`, '--notes-file', file,
    ...(version === latest ? ['--latest'] : ['--latest=false'])], { stdio: 'inherit' });
  made++;
}
console.log(DRY ? 'Dry run: nothing was tagged.' : made ? `Tagged and released ${made} version(s).` : 'Every release is already tagged.');
