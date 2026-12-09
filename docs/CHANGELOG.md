# Changelog — curios-stuff.org

All versions follow Semantic Versioning (`vMAJOR.MINOR.PATCH`) stamped in `DD-MM-YYYY | HH:MM IST`.

## `v1.3.0 | 09-12-2026 | 19:10 IST`
- Added interactive Deep-Dive **Who Profits from Public Science?** at `/deep-dives/systems/who-profits-from-public-science` (9 figures, flow diagram, calculator, 4K/SVG/CSV/ZIP downloads, footnote popovers, zoom lightbox).
- Added `/deep-dives/[theme]/[slug]` route: MDX essays in `content/deep-dives/` now render with `DeepDiveLayout`.
- Theme hubs now list their Deep-Dives via `src/lib/deep-dives.ts`.
- Cloudflare deployment: `wrangler.jsonc` (Workers static assets), `public/_headers`, `deploy`/`cf:preview` scripts, `.nvmrc` (Node 22), deploy workflow with `wrangler-action`.
- Header: mobile `☰ MENU` button now opens a full-screen drawer; inline nav kept at 768px (iPad) per the Design Language FAQ.
- `BaseLayout`: `head` slot for page-specific meta; build-version meta now reads `content/site.json`.
- Added `404` page and the Playwright design-language benchmark (`benchmark/`).
- Workflows use `npm ci` only when a lockfile exists.

## `v1.2.0 | 09-12-2026 | 19:03 IST`
- Packaged complete `curios-stuff-web` Astro 5 + MDX static starter repository.
- Created dedicated `public/images/` drop-in folder (`brand/`, `deep-dives/`, `og/`, `about/`) with `README.md` guidelines.
- Added code-level QA configs (`.cspell.json`, `.vale.ini`, `check-svg-hygiene.mjs`, GitHub Actions `ci-qa.yml` and `deploy.yml`).
- Added `.pages.yml` for iPad/mobile browser editing via Pages CMS.
- Bundled 4K high-fidelity mockup pack (`docs/mockups/`).

## `v1.1.0 | 09-12-2026 | 17:59 IST`
- Generated 7× 4K UHD (`3840×2160`) high-fidelity PNG mockups and consolidated 7-page vector PDF deck across Desktop, iPad (`768px`), and Mobile (`390px`).

## `v1.0.0 | 09-12-2026 | 17:33 IST`
- Locked Strict White & Black Monochrome Design System (Swiss Editorial × Open Research Lab).
- Finalized 4-item primary routing: `Home`, `Deep-Dives > Themes > Specific Deep-Dive`, `Resources`, `About`.
- Published SVG Asset Spec, Design Language FAQ, Editorial Typography Spec, and GitHub Repository Architecture.
