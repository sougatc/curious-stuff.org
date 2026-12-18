# CLAUDE.md: rules for curios-stuff.org

Read this before changing anything. It applies to people and to AI assistants (Claude, Claude Code) alike. The detail behind each rule is in `docs/STYLE_GUIDE.md`.

## What this repo is
**curios-stuff.org** publishes independent deep-dives and open resources. It is an **Astro 5** static site (MDX + JSON content) served by the Cloudflare Worker `curious-stuff-org` (static assets, Workers Builds). **DataFix** lives in its own repo (`sougatc/datafix`) and Worker, mounted at `/resources/datafix`; its own `CLAUDE.md` governs it.

## How changes ship
1. `main` is protected (GitHub rulesets): every change goes through a **branch + pull request**. Never push to `main`.
2. **The owner approves every change** before it is committed for deployment, and merges the pull request. Merging deploys within about a minute.
3. Each pull request gets a Cloudflare preview link (posted on the pull request) and must pass **Site checks** (`.github/workflows/checks.yml`): house style, build, links, unpublished pages. Run `npm run check` locally first.
4. Every release gets a `docs/CHANGELOG.md` entry and a version bump in `content/site.json` and `package.json`. The git tag (`vX.Y.Z`) and GitHub Release are made automatically after the merge by `.github/workflows/release.yml` (`scripts/release-tags.mjs`), with that version's changelog section as the notes; nobody tags by hand. Semantic versions: **major** = redesign or new section, **minor** = new deep-dive, theme or tool, **patch** = fixes and wording.
5. **Restore points:** the public launch is `v1.4.0` (commit `030098a`, branch `baseline/v1.4.0-launch`). Roll back code with git; roll back the live site in Cloudflare › Workers & Pages › curious-stuff-org › Deployments.

## Non-negotiable design rules
- **Monochrome.** Only the tokens in `src/styles/tokens.css` (`--bg-canvas`, `--bg-surface`, `--ink-primary`, `--ink-secondary`, `--border-hairline`, `--border-strong`), inverted in dark mode. Colour appears only inside deep-dive exhibits, from that deep-dive's own palette.
- **Fonts are self-hosted** (`public/fonts`, `src/styles/fonts.css`): Newsreader (headlines, reading), Plus Jakarta Sans (interface), JetBrains Mono (labels, numbers), Atkinson Hyperlegible (easy-read). **No Google Fonts or any font CDN.** New weights: subset with fontTools and add an `@font-face`.
- **Logo:** Classic Aperture, `public/images/brand/`. Black lockup in light mode, white in dark mode (both images in the header, swapped with `:global([data-theme="dark"])`). Don't redraw, recolour or stretch it.
- **Phones first:** check at 390px and 360px wide. No text under **13px**, inputs 16px, tap targets at least **44px**, nothing scrolls sideways, hover effects only inside `@media (hover:hover)`.
- **Motion:** transform and opacity only; content already on screen never animates in; loops pause off screen; everything respects reduced motion (`src/styles/motion.css`, `src/scripts/site.js`).
- **Performance budget:** PageSpeed mobile 95 or more on Home and every deep-dive (launch: 100). No new third-party scripts or render-blocking requests. The one approved exception is Google Analytics 4 (`src/components/Analytics.astro`), which loads only on the live host, after the page has loaded and the browser is idle.
- **Analytics and privacy:** GA4 property "curios-stuff.org", measurement ID `G-YE2FNHTKR3`. Consent Mode v2: denied by default in the EU, EEA, UK and Switzerland until the reader accepts (`ConsentNotice.astro`); advertising features always off. Engagement events: `chapter_view` (`section.act[data-act]` or `data-ga-chapter`), `tile_download` (`[data-dl]` or `data-ga-tile`), `read_progress` (25/50/75/100, deep-dive pages only; the 75% mark is the `deep_read` key event in GA4), `social_click` (`data-ga-social`, header and menu, and the Instagram follow links with `data-ga-location` `footer`, `story` or `note`), `support_click` (`data-ga-support`, the Buy me a coffee link), on the visiting card page `save_contact` and `share_card` (`data-ga-card`), and `web_vital` on every page (real-visitor speed: `metric_name` LCP, INP, CLS, FCP or TTFB, `metric_value`, `metric_rating`; measured with the browser's own timing APIs, no library). The Buy me a coffee page (buymeacoffee.com/sougatc91) reports to the same property through its own Google Analytics integration. New deep-dives get these for free if they keep the port's `data-act` and `data-dl` hooks. The About page's "Analytics and privacy" section must stay true to what is collected.
- **Security headers:** `public/_headers` sets HSTS (one year), Permissions-Policy, Cross-Origin-Opener-Policy, X-Frame-Options, nosniff and Referrer-Policy. The **Content-Security-Policy** is generated after every build by `scripts/csp.mjs`: it fingerprints each inline script and inline handler in `dist/` and allows only those, plus the outside hosts listed in its `HOSTS` (Google Analytics, and cdnjs for the PNG downloads). A new outside script, image or connection must be added to `HOSTS` in the same pull request or browsers will block it. Target: A or better on the MDN HTTP Observatory.
- **Benchmarks:** the Home stamp (`src/components/BenchmarkStamp.astro`, at the bottom of Home, above the footer) and `/benchmarks/` show only numbers from `content/benchmarks.json`. They are updated by `scripts/benchmarks.mjs` (the monthly **Benchmarks** workflow opens a pull request), never by hand. Claims stay specific, dated and checkable (no "best in the world"). A PageSpeed score under 95 is a performance-budget failure to fix, not to hide.
- **Contrast:** WCAG AA at least (4.5:1 for small text, 3:1 for large), in light and dark mode.

## Writing rules
- **Capitalisation:**
  - Home page title, home theme descriptions and theme names: **Title Case** (the home page applies `titleCase()`; theme names are written in Title Case in `site.json`: "Public Systems", "Culture & Media", "Technology").
  - Small labels and kickers (`.meta-label`, `.see-all`): monospace, upper case (`LATEST DEEP-DIVES`).
  - Deep-dive titles, exhibit headings, buttons and body copy: **sentence case** ("Who profits from public science?", "Download PNG").
  - Product and section names keep their capitals: curios-stuff.org (always lower case), Deep-Dives, Resources, Notes, About, DataFix, ScholarSky.
- **No em dashes** anywhere. Use a colon, comma, brackets or a new sentence. (CI fails on one.)
- Indian (British) English spelling: labour, organisation, catalogue. Straight quotes. Numbers: `$3.7B`, `$910m`, `47%`.
- Dates are stored `DD-MM-YYYY` and shown as `9 Dec 2026` (`formatDate()`). Times are IST.
- Status shapes: `●` live, `○` in progress, `◧` archive or dataset.
- Name no single Indian language when describing tools; say "Indian regional languages".

## Publishing states (no code changes needed)
| State | How | Result |
|---|---|---|
| Live | default | listed and routed |
| **Coming Soon...** (theme) | `"comingSoon": true` on the theme in `content/site.json` | tile shown, not clickable, no hub link |
| **Coming Soon...** (tool) | `"comingSoon": true` on the resource in `content/resources/index.json` | button shown as an unclickable `<span class="btn-primary btn-soon" aria-disabled="true">` |
| Draft | `status: "draft"` in front matter | content kept, not listed, **no page** |
| Unpublished | `published: false` in front matter | content kept, not listed, **no page** |
| Hidden from home only | add the slug to `hiddenFromHome` in `src/pages/index.astro` | still listed on Deep-Dives |

The label is always exactly `Coming Soon...` and it is never a link.

## Adding a deep-dive
- Build it with the **curios-deep-dive** skill (current standard 1.6). It produces the pilot HTML and passes its own gates first.
- **Interactive deep-dive:** port with `python scripts/port-deep-dive.py` (scopes the CSS under `.wp`, adds the site's phone, touch and contrast layer, writes `_content.ts`). Register it in `interactiveDeepDives` in `src/lib/deep-dives.ts`. From Healthcare Part 3 on, wrap the build HTML with `withStoryFollow()` (`src/lib/channel.ts`) and pass `storyFollow` to `BaseLayout`, so the Instagram follow card sits after the story. Its page passes `type="article"` and a 1200×630 share image to `BaseLayout`, and keeps `<meta name="deep-dive-standard">`.
- **Essay:** add `content/deep-dives/<theme>/<slug>/index.mdx` with the front matter fields in `DeepDiveFrontmatter`.
- Share image: 1200×630 JPEG in `public/images/og/<slug>.jpg`, dark card in the site style, with what must be read inside the centre 630×630 square, plus a 600×600 twin in `public/images/og/square/<slug>.jpg` for WhatsApp Desktop (see `docs/STYLE_GUIDE.md`, section 6).
- Never edit the generated CSS (`src/styles/deep-dives/*.css`) or `_content.ts` by hand: change the pilot or the port script's `extra` layer, then re-port.

## Standards for every publication
The full version is in the curios-stuff.org operating manual (Standards for every deep-dive) and the curios-deep-dive skill (references/18). Keep all three in step: change them in the same sitting and log it in each one's version log with the IST time.
- **AI:** cite only sources opened and archived; a person does one pass of the triple-pass number check for every headline number; no invented quotes, images or data; disclose AI use in Proof.
- **Editorial and legal check** before publishing: defamation, right of reply, copyright, personal data (Digital Personal Data Protection Act, 2023), sensitive topics, neutral language. Allegations of wrongdoing get a legal read.
- **Funding and Independence:** every deep-dive's Proof section carries a "Funding and Independence" note (who funded it; nobody named saw it before publication).
- **Stop rules:** park a piece when the lead angle can't reach 75, the central claim has no primary source, the Arc Score stays under 85 after three rounds, or a legal read advises against it.
- **Licence:** new deep-dives, graphics and essays are CC BY-ND 4.0 (work published before 12-12-2026 stays CC BY 4.0). The name and logo are excluded; source data stays under each source's terms; code is MIT (site) or the tool's own licence. Every exported graphic carries the credit strip (logo, title, publication date, licence, link) and PNG metadata. Before publishing, run a two-layer attribution check: read each source's own licence or terms, then confirm the page, references and exported graphics meet it; record it in the Proof note "Licences and data credits". Never host a source's PDF or copy its charts or text.
- **Corrections** within 48 hours, logged on the page with the date; never silent. A substantial update is a new version of the piece.
- **Accounts:** two-factor sign-in on every account; recovery codes offline; monthly backups.

## Adding a resource or tool
Add an entry to `content/resources/index.json` (`slug`, `title`, `type`, `status`, `statusShape`, `license`, `version`, `summary`, optional `toolUrl`, `overviewUrl`, `quickstart`, `comingSoon`, `listedIn` (a plain-text "Available in" line with a link; never a third-party logo or badge image, and never wording that implies endorsement)). A tool's launch and overview page lives at `/resources/<slug>/overview/` (ScholarSky's is the model) and links to its launch note. A tool with its own app (like DataFix) runs as a separate Worker on a route under `/resources/<slug>`; keep its look in line with this guide.

## Adding a note
Notes (`/notes/`) tell the story of each launch, update or method: every new tool and deep-dive gets a Launch note. Add `content/notes/<slug>/index.mdx` with the fields in `NoteFrontmatter` (`src/lib/notes.ts`): `title`, `type` (Launch, Behind the build, Update, Method or Milestone), `date`, `summary`, and optionally `readingTime`, `image` (1200×630 share image), `cover`, `about` (links to the tool or deep-dive), `sections` (`[id, label]` pairs for the contents rail; give each `<h2>` the same `id` and a matching `data-ga-chapter`) and `corrections` (`[date, text]` pairs, shown at the foot). Numbers in a note link, as a small "receipt", to the page or tool view that shows them (for ScholarSky, an atlas short link such as `/resources/scholarsky/#s=t233`); never to a raw API address. `status: "draft"` or `published: false` keeps a note off the site.
- **Living notes:** a note that keeps growing (such as `/notes/scholarsky-whats-new/`) sets `updated` to the day of its newest entry, which also moves it to the top of the Notes index. Every ScholarSky change readers can see gets a dated entry there, newest first, in the same pull request that ships it on this site (or the next one, for a change made only in the scholarsky repo). Work that is built but not live goes only under "Coming next"; never list unmerged work as live.

## Single sources of truth
- Navigation, themes, tagline, version: `content/site.json`
- Resources: `content/resources/index.json`
- Deep-dive list: `src/lib/deep-dives.ts` + `content/deep-dives/`
- Notes: `src/lib/notes.ts` + `content/notes/`
- Tokens: `src/styles/tokens.css`; fonts: `src/styles/fonts.css`; motion: `src/styles/motion.css`
- Page head (title, canonical, link previews, structured data): `src/layouts/BaseLayout.astro`. Deep-dive pages pass `article` (headline, dates) so search engines get the author, dates and licence; essays get this from `DeepDiveLayout`. The canonical host is `https://curios-stuff.org` (www redirects to it).
- Benchmarks: `content/benchmarks.json` (results), `src/components/BenchmarkStamp.astro` (Home), `src/pages/benchmarks.astro` (page), `scripts/benchmarks.mjs` + `.github/workflows/benchmarks.yml` (monthly re-test). Optional repository secret `PSI_API_KEY` (free Google API key) makes the PageSpeed re-test reliable.
- Publisher identity: `public/trust.txt` (social accounts, contact). Keep it in step with the header links.
- Instagram follow blocks (footer row, end-of-story card, end-of-note card, QR code): the address is `instagram` in `content/site.json`; the markup is in `src/lib/channel.ts` with styles in `src/styles/follow.css`. If the address changes, regenerate `IG_QR_PATH` and check it scans. The WhatsApp channel address stays as `whatsappChannel` in `site.json` but is no longer shown.
- Visiting card: `src/pages/card.astro` (the page), `public/card/sougat-chakraborty.vcf` (Save contact) and `public/_redirects` (the short addresses `/c/p` printed card, `/c/d` PDF card, `/c/n` NFC tag). Printed QR codes point at these short addresses, so never rename them; change the details on the page and in the contact file together. The page is linked from About (section 06), not from Home.

## Commands
- `npm run dev` · `npm run build`
- `npm run check` (house style, build, links) · `npm run check:style` · `npm run check:links`
