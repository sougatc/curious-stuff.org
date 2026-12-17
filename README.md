# curios-stuff.org (`curios-stuff-web`)

> **Independent research, deep-dives, and open resources. Built in India, looking everywhere.**

- **Build Version:** see `content/site.json` and [Releases](https://github.com/sougatc/curious-stuff.org/releases) (tagged automatically on every merge)
- **Rules:** read `CLAUDE.md` and `docs/STYLE_GUIDE.md` before changing anything.
- **Design Language:** Strict White & Black Monochrome (Swiss Editorial × Open Research Lab)
- **Accessibility:** WCAG AAA contrast, all-age Reader Comfort Bar (`A` / `A+` / `A++`, `Atkinson Hyperlegible` Easy-Read toggle, Invert Polarity Dark Mode, `44px+` touch targets)
- **Live Domain:** `https://curios-stuff.org/` (www redirects here)

## On the site

| Section | Link | What it is |
| :--- | :--- | :--- |
| **Deep-Dives** | [curios-stuff.org/deep-dives](https://curios-stuff.org/deep-dives/) | Long-form, data-led investigations with downloadable graphics |
| **Resources** | [curios-stuff.org/resources](https://curios-stuff.org/resources/) | Open tools, repositories and datasets |
| **Notes** | [curios-stuff.org/notes](https://curios-stuff.org/notes/) | The story of each launch, update and method, with links to the numbers |

**Latest launch: ScholarSky**, a free 3D atlas of 1,523 research topics in the humanities and social sciences, from OpenAlex data.
- [Open the atlas](https://curios-stuff.org/resources/scholarsky/)
- [Overview and launch page](https://curios-stuff.org/resources/scholarsky/overview/)
- [Launch story: "We mapped the social sciences and humanities as a sky"](https://curios-stuff.org/notes/scholarsky-launch/)
- [Code, API and MCP server](https://github.com/sougatc/scholarsky)

Follow new work on Instagram: [@curios.stuff](https://www.instagram.com/curios.stuff).

---

## 1. Technology Stack Used

This repository is engineered to be **ultra-lightweight (<100KB initial payload)**, database-free, and fast to update from a laptop, iPad, or phone.

| Layer | Technology | Why It Was Chosen |
| :--- | :--- | :--- |
| **Core Framework** | **Astro 5 (Static Site Generator)** | Zero-JS by default; compiles Markdown/MDX essays into pure, instant-loading HTML/CSS. |
| **Content Format** | **MDX + JSON (`content/`)** | 100% separation of content and code. Adding a Deep-Dive requires dropping one folder, with zero layout edits. |
| **Styling & Tokens** | **Vanilla CSS Custom Properties** | Strict monochrome tokens (`tokens.css`) and accessibility overrides (`accessibility.css`) without heavy runtime CSS frameworks. |
| **Typography** | **Newsreader + Plus Jakarta Sans + JetBrains Mono + Atkinson Hyperlegible** | Publication-grade serif reading, crisp geometric UI, tabular monospace metadata, and low-vision Easy-Read override. |
| **Editorial QA** | **cSpell + Vale + remark-lint** | Automated code-level spell checking, grammar/house-style linting, and Markdown hierarchy verification in CI. |
| **Mobile/iPad Editing** | **Pages CMS (`.pages.yml`)** | Free, open-source Git-backed editor so you can draft or fix typos from an iPad or phone without Git CLI commands. |
| **Hosting & CI/CD** | **Cloudflare (Workers static assets or Pages) + GitHub Actions** | Fully static output served from Cloudflare's edge; `wrangler.jsonc`, `public/_headers` and a deploy workflow are included. |
| **4K Mockups & Deck** | **WeasyPrint + Poppler (`pdftoppm`)** | Pixel-exact 4K UHD (`3840×2160`) PNGs and vector PDF presentation decks included in `docs/mockups/`. |

---

## 2. Project Directory Structure

```text
curios-stuff-web/
├── .github/
│   ├── styles/CuriosStuff/       # Custom Vale editorial style rules (capitalization, bold/italic rules)
│   └── workflows/
│       ├── checks.yml            # Site checks on every pull request: house style, build, links
│       ├── benchmarks.yml        # Monthly benchmark re-test (opens a pull request)
│       └── release.yml           # Tags and publishes each release after a merge to main
├── content/                      # 100% of your editable writing & site copy lives here
│   ├── deep-dives/
│   │   ├── culture/              # Routes to /deep-dives/culture/[slug]
│   │   ├── systems/              # Routes to /deep-dives/systems/[slug]
│   │   └── technology/           # Routes to /deep-dives/technology/[slug]
│   ├── notes/<slug>/index.mdx    # Notes: launch stories, updates, methods (routes to /notes/[slug])
│   ├── pages/about.mdx           # Editable About page copy
│   ├── resources/index.json      # Open-source repos, datasets, prototypes, SHA-256 hashes
│   └── site.json                 # Single-source nav, themes, tagline, and metadata
├── docs/                         # Governance, specs, FAQs, and 4K high-fidelity mockups
│   ├── mockups/                  # 7× 4K UHD PNGs + consolidated 7-page Vector PDF deck
│   ├── CHANGELOG.md
│   ├── DESIGN_LANGUAGE_FAQ_v1.2.0.md
│   ├── DESIGN_SYSTEM_v1.2.0.md
│   ├── EDITORIAL_QA_SPEC_v1.2.0.md
│   ├── GITHUB_ARCHITECTURE_v1.2.0.md
│   └── SVG_ASSET_SPEC_v1.2.0.md
├── public/
│   └── images/                   # <--- DEDICATED FOLDER FOR YOUR MANUAL IMAGES & SVGs
│       ├── about/                # Researcher portrait or lab photos
│       ├── brand/                # Drop your final logo-lockup.svg & favicon.svg here
│       ├── deep-dives/           # Essay illustrations, diagrams, and photography
│       ├── og/                   # 1200×630 Open Graph social share cards
│       └── README.md             # Exact dimensions & SVG currentColor contract
├── src/
│   ├── components/               # Header (with mobile menu drawer), Footer
│   ├── layouts/                  # BaseLayout (with a `head` slot), DeepDiveLayout, NoteLayout
│   ├── lib/deep-dives.ts         # Registry of all Deep-Dives (MDX essays + interactive pages)
│   ├── lib/notes.ts              # Notes list and front matter (NoteFrontmatter)
│   ├── lib/channel.ts            # Instagram follow blocks (footer, end of deep-dives and notes)
│   ├── pages/                    # Routing: /, /deep-dives, /deep-dives/[theme], /deep-dives/[theme]/[slug], /resources, /resources/scholarsky/overview, /notes, /notes/[slug], /about, 404
│   │   └── deep-dives/systems/who-profits-from-public-science/   # Interactive Deep-Dive
│   ├── scripts/deep-dives/       # Page scripts for interactive Deep-Dives
│   └── styles/                   # tokens.css, accessibility.css, global.css, deep-dives/*.css
├── benchmark/                    # Design-language benchmark (Playwright) + latest report
├── .cspell.json                  # Spell checker config + custom dictionary
├── .pages.yml                    # Pages CMS config for iPad/mobile editing
├── .vale.ini                     # Grammar & house style linter config
├── astro.config.mjs
├── wrangler.jsonc                # Cloudflare Workers static-assets config
├── CITATION.cff                  # Enables GitHub's native "Cite this repository" button
├── LICENSE                       # MIT (code) / CC-BY-ND-4.0 (content from 12-12-2026; earlier content CC-BY-4.0)
└── package.json
```

---

## 3. Adding Your Images & Final SVG Logo Manually

All manual visual assets belong inside **`public/images/`**. See `public/images/README.md` for exact dimensions.

1. **Final Brand Logo:** Replace `public/images/brand/logo-lockup.svg` and `public/images/brand/favicon.svg`.
   - **Rule:** Use `fill="currentColor"` and `stroke="currentColor"` (no hardcoded `#000000` hex values) so the logo automatically inverts cleanly in Dark Mode.
2. **Essay Figures & Photos:** Place images in `public/images/deep-dives/<slug>/` (e.g., `public/images/deep-dives/the-guru-is-dead/fig-01.svg`) and reference them in MDX as `/images/deep-dives/the-guru-is-dead/fig-01.svg`.
3. **Open Graph Share Cards:** Place `1200×630px` monochrome share cards in `public/images/og/`.

---

## 4. Quickstart & Local Development

```bash
# 1. Install dependencies
npm install

# 2. Run local dev server (http://localhost:4321)
npm run dev

# 3. Run automated Spell, Grammar & Markdown QA checks
npm run check:content

# 4. Build static production bundle (outputs to dist/)
npm run build
```

---

## 5. Publishing a New Deep-Dive (Under 45 Seconds)

1. Create a folder under `content/deep-dives/<theme>/<your-slug>/index.mdx` (where `<theme>` is `systems`, `culture`, or `technology`).
2. Add the required frontmatter:
   ```yaml
   ---
   title: "Your Essay Title in Title Case"
   theme: "culture"
   slug: "your-essay-slug"
   date: "09-12-2026"
   updated: "09-12-2026 | 19:03 IST"
   status: "live"
   readingTime: "10 min"
   summary: "A concise two-line takeaway for cards and search."
   featured: false
   toc: true
   ---
   ```
3. Commit and push to `main` (or save via **Pages CMS** on your iPad). GitHub Actions runs QA checks and deploys automatically in ~30 seconds.

---

## 6. Deployment on Cloudflare

The site is **fully static** (`output: 'static'`): `astro build` writes plain HTML, CSS and JS to `dist/`, so no Cloudflare adapter or server code is needed. Choose one of two routes.

### Option A: Cloudflare Workers (static assets), recommended

`wrangler.jsonc` is already configured to serve `./dist`, use `404.html` for missing pages, and handle trailing slashes.

```bash
npm install
npx wrangler login          # once
npm run deploy              # astro build && wrangler deploy
npm run cf:preview          # optional: preview locally on the Workers runtime
```

For automatic deploys on every push to `main`, add two repository secrets, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. `.github/workflows/deploy.yml` then builds and deploys with `cloudflare/wrangler-action`.

### Option B: Cloudflare Pages (Git integration)

In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**, then set:

- **Framework preset:** Astro
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node version:** 22 (from `.nvmrc`; or set `NODE_VERSION=22`)

You don't need `wrangler.jsonc` for Pages. The deploy step in `deploy.yml` is skipped automatically if the Cloudflare secrets aren't set.

`public/_headers` (security headers, long caching for `/_astro/*`) works on both options.

### Custom domain

Add `curios-stuff.org` and `www.curios-stuff.org` under the Worker's or Pages project's **Custom domains**. If DNS is still at Namecheap, either move the nameservers to Cloudflare or add the CNAME records Cloudflare shows.

### Lockfile

There is no `package-lock.json` yet. Run `npm install` once locally and commit the lockfile for reproducible builds; the workflows use `npm ci` when it exists.

---

## 7. Interactive Deep-Dive: Who Profits from Public Science?

- **Route:** `/deep-dives/systems/who-profits-from-public-science` (listed on the Public Systems hub).
- **Page:** `src/pages/deep-dives/systems/who-profits-from-public-science/index.astro`
- **Styles:** `src/styles/deep-dives/who-profits.css`, scoped under `.wp` so nothing leaks into the site chrome.
- **Script:** `src/scripts/deep-dives/who-profits.js` (nine figures, the interactive flow diagram, calculator, footnotes, zoom, and 4K PNG / SVG / CSV / ZIP downloads).
- **Static downloads:** `public/images/deep-dives/who-profits-from-public-science/` (`figures/`, `svg/`, `data/`).
- **Reader comfort:** uses the site's Reader Comfort bar (`data-text-size`, `data-easy-read`, `data-theme`); the page's A−/A+ buttons drive the same attribute.
- **External dependency:** JSZip 3.10.1 from cdnjs, used only by "Download all figures (ZIP)".

To add another interactive Deep-Dive, create its page under `src/pages/deep-dives/<theme>/<slug>/` and add an entry to `interactiveDeepDives` in `src/lib/deep-dives.ts` so its theme hub lists it. MDX essays in `content/deep-dives/<theme>/<slug>/index.mdx` are routed and listed automatically.

---

## 8. Design-language benchmark

`benchmark/run_benchmark.py` checks a page against every testable rule in the Design Language FAQ and SVG Asset Spec. It runs at 390 / 768 / 1440 px in light, dark, A++ and easy-read modes. Run it before merging UI changes:

```bash
pip install playwright && playwright install chromium
npm run build && npm run preview
python benchmark/run_benchmark.py http://localhost:4321/deep-dives/systems/who-profits-from-public-science
```

It writes `benchmark/report.md`, `report.json` and screenshots, and exits non-zero on any failure. The latest report is included: **86 / 86 checks passed**.

---

*Built with strict adherence to `curios-stuff.org` Design System `v1.2.0` · release `v1.3.0` · `09-12-2026` · `19:10 IST`.*
