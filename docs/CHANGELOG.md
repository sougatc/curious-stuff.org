# Changelog: curios-stuff.org

All versions follow Semantic Versioning (`vMAJOR.MINOR.PATCH`) stamped in `DD-MM-YYYY | HH:MM IST`.

## `v2.1.0 | 02-01-2027 | 09:50 IST`
- **New tool: PaperAudit (first draft)** at `/resources/paperaudit/`: checks a humanities or social science paper for gaps anyone can verify, and shows the page, the quote and how to check each one. It runs in the browser; papers are never uploaded. Page in `src/pages/resources/paperaudit/`, code in `src/tools/paperaudit/`, reference data in `public/data/paperaudit/`, pdf.js 6.5.438 (Apache-2.0) self-hosted in `public/vendor/paperaudit/` and loaded on this page only, after the page has finished, so a first audit also works offline. New builds are copied in with `scripts/port-paperaudit.sh`.
- **PaperAudit page:** a home page that explains the checks and the method, a guide on every screen, section navigation that stays in view, journal details (looked up only when asked), a PDF report with page numbers, checking of several papers at once with live progress, reading of scanned papers on the device, a clear notice on papers that are not in English, and a feedback dialog that sends nothing by itself. `https://doaj.org` joins the allowed connections for the journal lookup.
- **Resources:** a PaperAudit card, marked as a draft. Share image and square twin: `paperaudit.jpg`.
- **Content-Security-Policy:** `api.crossref.org` added to the allowed connections, for live checks the reader asks for. `'wasm-unsafe-eval'` (WebAssembly only, not eval of text) is allowed on `/resources/paperaudit/` and its own files under `/vendor/paperaudit/`, for the reader of scanned papers; every other page keeps the stricter policy.
- **Analytics:** PaperAudit hides the addresses of outside links from Google Analytics, because they can be a cited paper's DOI or the text of a feedback message.
- **Privacy policy and About:** what PaperAudit does with papers and what a live check sends.

## `v2.0.17 | 23-12-2026 | 06:15 IST`
- **ScholarSky 3.4.3** (scholarsky PR 14): "Check in Scilit" links are on. 5,840 journal cards and 10,567 scholar cards link to the same record on Scilit (run by MDPI), from `public/data/scholarsky/scilit-links.json` (page ids only, not CC0). No Scilit figures are shown or used in any number, list or order.
- **"What's new in ScholarSky":** a 23 Dec entry for the links, moved out of Coming next, which is now empty.
- **ScholarSky overview:** version 3.4.3 in the kicker and changelog; the credits name Scilit. Resources card version v3.4.3 beta.
- No new outside scripts, images or connections: the links are plain links, so the Content-Security-Policy is unchanged.

## `v2.0.16 | 18-12-2026 | 18:50 IST`
- **ScholarSky overview hero: the sky now moves.** The night sky turns slowly in 3D (a 56-second loop of tilt, swing and spin in perspective, transform only) and 34 of the brightest real stars glint one after another with a soft glow and a thin cross flare. The glints are placed on real stars found in the sky frames, so no dot is added; they stay on their stars at every screen size and in every year on the slider. Transform and opacity only, paused off screen, and fully off with the OS reduce-motion setting or the Motion toggle.
- **Stars glow more as the years go by:** the hero uses new frames (`sky-glow-YYYY.webp`, made by `scripts/scholarsky-sky-glow.py` from the plain sky frames) with a soft white glow around each star that grows from 2000 to 2025, so the sky lights up as the slider plays. Brightest stars glow most; still monochrome. The plain frames stay for the launch note cover and the cards.
- **The years glide by themselves:** the year slider moves smoothly from 2000 to 2025 (about 13 seconds), each year's sky fading gradually into the next, rests on 2025, then starts again, so readers see the sky fill up without touching anything. It stops for good the moment the reader touches the slider, pauses off screen or in a background tab, never runs with reduced motion or the Motion toggle off, and the year readout is not announced while it plays. The hero stays black and white (Sougat's call, 18 Dec): colour remains inside the atlas.

## `v2.0.15 | 18-12-2026 | 18:55 IST`
- **ScholarSky 3.4.2** (scholarsky PR 13): in keyword cards, the "Topics where it is used most" list no longer lets long topic names overlap the subject names beside them (both columns can shrink, long words wrap, the subject name is right-aligned and capped in width). An automatic text-overlap check of every atlas card type and every site page at 1,280 or 1,400 px and 390 px found no other overlaps.
- "What's new in ScholarSky": a 3.4.2 entry. Overview kicker and Resources card: version 3.4.2.

## `v2.0.13 | 18-12-2026 | 18:50 IST`
- **ScholarSky 3.4.1** (scholarsky PR 12): "Verify in OpenAlex" links and the retraction note open OpenAlex's readable search page (papers and a chart by year) instead of raw API data, which looked like a broken link; atlas short links (`#s=t10`) open their card when the atlas is already open in the tab.
- "What's new in ScholarSky": a 3.4.1 entry. Overview kicker and Resources card: version 3.4.1.

## `v2.0.11 | 18-12-2026 | 18:15 IST`
- **ScholarSky 3.4 live in the atlas** (scholarsky PRs 10 and 11): journal cards show the Norwegian Register level as a badge linking to the register (4,172 journals), a note where OpenAlex flags papers as retracted (from the Retraction Watch database, 1,082 journals) and an OpenAIRE link (4,998 journals); institution cards link to ROR (type, founding year, parent) and OpenAIRE (2,303 institutions); topic cards add searches in SocArXiv, Zenodo and Open Library. The extras load from `public/data/scholarsky/extras.json` (not CC0: the Norwegian Register and OpenAIRE parts are CC BY 4.0) and sit beside the numbers, which stay OpenAlex-only. "Check in Scilit" links are in the code and appear once Scilit issues data access.
- **"What's new in ScholarSky":** a dated 18 Dec entry for these; only the Scilit links stay under Coming next.
- **ScholarSky overview:** version 3.4 in the kicker and changelog; the credits name the card extras' sources and licences. Resources card version v3.4 beta.
- No new outside scripts, images or connections: the extras are plain links, so the Content-Security-Policy is unchanged.

## `v2.0.9 | 18-12-2026 | 17:55 IST`
- **"What's new in ScholarSky", Coming next:** brought in line with ScholarSky 3.4 as merged (scholarsky PRs 10 and 11). Retraction notes come from OpenAlex's retracted flag (from the Retraction Watch database), not Crossref. "Check in Scilit" links will be on scholar cards as well as journal cards, and OpenAIRE links on journal and institution cards. The items stay under Coming next until the 3.4 data is ported to this site.

## `v2.0.8 | 18-12-2026 | 14:30 IST`
- **New living note: "What's new in ScholarSky"** (`/notes/scholarsky-whats-new/`, type Update): every change readers can see since launch, newest first, by date and ScholarSky version (16 Dec launch, 17 Dec overview, receipts, Find your field and fair-use limits, 18 Dec Claude's connector directory, MCP Registry, clearer tool descriptions and the privacy policy). A "Coming next" section lists built work that is not live yet (journal levels from the Norwegian Register, "Check in Scilit" links, retraction notes, ROR and OpenAIRE links, topic links to SocArXiv, Zenodo and Open Library) and says the numbers still come from OpenAlex alone. Share image: the existing overview card.
- **Notes index order:** a note that sets `updated` is sorted by that date, so a living note rises to the top when it gets a new entry.
- **ScholarSky overview:** the hero kicker now says version 3.3.3 and links to "What's new".
- **CLAUDE.md:** a "Living notes" rule: each visible ScholarSky change gets a dated entry in the note in the release that ships it; unmerged work only under "Coming next".

## `v2.0.7 | 18-12-2026 | 11:50 IST`
- **Square share cards for WhatsApp Desktop:** WhatsApp Desktop and Web always show a link as a small square thumbnail, which shrank the wide cards into an unreadable crop. Every share card now has a 600×600 twin in `public/images/og/square/` (same file name) with the logo, kicker, title and, for deep-dives, the hero number. A Cloudflare URL rewrite rule serves the twin only to WhatsApp's Desktop and Web previewer; phones, other apps and search engines still get the wide card.
- The style guide and CLAUDE.md say every new share card needs its square twin.

## `v2.0.6 | 18-12-2026 | 11:25 IST`
- **Share image for "ScholarSky is now in Claude's directory" redrawn for chat apps:** WhatsApp showed the note's link with a small square thumbnail cut from the middle of the wide card, which sliced the title. The new card (`public/images/og/scholarsky-in-claude-2.jpg`) centres the logo, title, summary, example question and site pill inside the middle 630×630 square, so it reads in a square crop and as a full-width card. New file name so apps that cached the old card fetch the new one.

## `v2.0.5 | 18-12-2026 | 02:45 IST`
- **New note: "ScholarSky is now in Claude's directory"** (`/notes/scholarsky-in-claude/`, type Update): ScholarSky's MCP server is listed in Claude's connector directory and the official MCP Registry, and its Claude Code plugin is in the directory too. The note says how to add it in Claude, Claude Code and other apps, gives example questions with a receipt, says what it does and does not do (read-only, no account, privacy link, coverage gaps) and where else it appears. It states plainly that a listing is not an endorsement by Anthropic and that curios-stuff.org is not affiliated with Anthropic.
- **mcptry score:** the note's "Other places" section adds mcptry's 100 out of 100 score for ScholarSky (18 Dec 2026), with a receipt and a dated, self-hosted screenshot of the score panel that links to the live page.
- **Share image** for the note (`public/images/og/scholarsky-in-claude.jpg`, 1200×630, house card style): the title, a one-line summary and an example question about Law with ScholarSky's answer and source line, so links to the note no longer fall back to the site's general card.
- **"Available in" line:** the ScholarSky overview hero and the Resources card carry a small monochrome line, "● Available in Claude's connector directory and the MCP Registry", linking to the note (new optional `listedIn` field in `content/resources/index.json`). No outside logos or badge images. The overview's API card now points to the note, its "Open by default" entry and changelog mention the listings, and its credits add Anthropic to the not-affiliated line.

## `v2.0.4 | 18-12-2026 | 01:15 IST`
- **Privacy policy page** (`/privacy/`): one place that says what the website, the ScholarSky atlas, its API and its MCP server collect, why, who else sees it (Cloudflare, Google, OpenAlex), how long it is kept and how to reach us. It adds what the About page did not say: the fair-use rate limiter sees the IP address for a minute and never stores it, short-lived server logs keep the same anonymous fields for up to seven days, Google Analytics keeps detailed data for 14 months (the property's setting, checked 18-12-2026) and Google signals and user IDs are off, and what happens to email. The opening and the Google Analytics section are in plain words, and body text is justified. Needed for the ScholarSky listing in Anthropic's connector directory.
- **About, section 04** links to the full policy, and the footer has a Privacy link.

## `v2.0.3 | 18-12-2026 | 00:05 IST`
- **Releases tag themselves:** after every merge to main, the **Release tags** workflow (`.github/workflows/release.yml`, `scripts/release-tags.mjs`) tags each new version from `content/site.json` on its merge commit and publishes a GitHub Release with that version's changelog section. It also catches up v2.0.0 to v2.0.2. Versions before v2.0.0 are left as they are. It can be run by hand from the Actions tab.
- **README:** an "On the site" section linking Deep-Dives, Resources and Notes, the ScholarSky atlas, its overview page and launch story; the directory map now lists Notes, the new layouts and the workflows that exist.

## `v2.0.2 | 18-12-2026 | 00:00 IST`
- **Follow on Instagram instead of WhatsApp, everywhere:** the footer pill and its QR code, the card at the end of every deep-dive and the card at the end of every note now say "Follow @curios.stuff on Instagram" and carry a QR code to https://www.instagram.com/curios.stuff (made with segno, checked by decoding it). The address is `instagram` in `content/site.json`; the markup is `src/lib/channel.ts`. Clicks count as `social_click` (platform Instagram, link_location footer, story or note).
- The WhatsApp channel link is gone from the header and menu, `public/trust.txt` and the publisher's structured data. Its address stays in `site.json` (`whatsappChannel`) in case it comes back. The WhatsApp share button inside deep-dives is a share option, not a follow link, and stays.
- **ScholarSky receipts fixed:** the launch note's receipts and the overview's "Ask the sky" now open the atlas view that shows each number, instead of raw API addresses that did not open as pages. The overview's number strip drops its per-number receipt links and the `curl` code line for one plain source line (OpenAlex, CC0, pulled 16 Dec 2026, with links to the atlas and the API guide).
- **Home, Pinned Open Resources:** the cards now match the Resources page: version on the right of the label, justified summaries, and ScholarSky's "Overview and launch story" button next to Open.
- **Find your field:** matches word starts across the topic and its subject ("urban history" finds Historical Architecture and Urbanism), and a search with no match now hides the old card.
- The follow cards no longer offer "Subscribe via RSS" (the feed itself stays at `/rss.xml`), and the Notes index drops its RSS and WhatsApp line.

## `v2.0.1 | 17-12-2026 | 23:40 IST`
- **Launch note:** the Use of AI line now says the numbers were checked against the live data and the API, without claiming a person pass that had not yet happened.
- v2.0.0 went live on 17-12-2026 at 23:32 IST.

## `v2.0.0 | 17-12-2026 | 23:32 IST`
- **Notes, a new section** (`/notes/`, in the top menu between Resources and About): launches, updates, behind-the-build, method and milestone posts. Notes are MDX files in `content/notes/<slug>/index.mdx` (fields in `NoteFrontmatter`, `src/lib/notes.ts`), rendered by `src/layouts/NoteLayout.astro`. Each note has a contents rail whose stars light up as each section is read (transform and opacity only; all lit when motion is off), justified text with hyphenation, a Share button and the WhatsApp follow card. The index lists every note newest first with type filters. Notes are in the RSS feed alongside deep-dives.
- **First note: "We mapped the social sciences and humanities as a sky"** (`/notes/scholarsky-launch/`), the ScholarSky launch story, with the 72-second launch film hosted on the site (`public/media/scholarsky/`, 720p, about 10 MB, loads only on play) and receipts that link each number to the ScholarSky API.
- **ScholarSky overview** (`/resources/scholarsky/overview/`): the tool's front door and launch page. The atlas itself stays at `/resources/scholarsky/`, so every shared link keeps working.
  - **Hero:** an always-dark sky drawn from the atlas data (each dot is one of the 1,523 topics). A year slider cross-fades it from 2000 to 2025; the earlier skies load only when the slider is touched.
  - **Ask the sky:** five questions answered from the data, each opening the view that shows it, plus Surprise me drawing from the atlas's facts. Every headline number has a receipt.
  - **What it shows and how it's made:** two tabs, including what the data doesn't cover.
  - **The 16 Dec build day** from this changelog, the launch film, and **Find your field**, which finds a topic and shares a link that opens the atlas there.
  - Data file `public/data/scholarsky/overview.json`, made by `scripts/scholarsky-overview-data.py`; re-run it after every ScholarSky data update.
- **Resources:** a tool can have an `overviewUrl`; ScholarSky's card now has "Overview and launch story" next to "Open ScholarSky".
- **Straight quotes:** Markdown and MDX no longer turn straight quotes into curly ones (`smartypants: false`), in line with the house style.
- Share images: `public/images/og/scholarsky-overview.jpg` and `scholarsky-launch.jpg` (1200×630), in the house card style.
- **ScholarSky lens count:** the Resources card now says 14 lenses, matching the atlas menu.
- **Style guide v2.1.0:** Notes in the header list; the Notes layout (justified text, serif section headings) and always-dark overview heroes recorded as deliberate patterns.

## `v1.15.1 | 16-12-2026 | 17:50 IST`
- **ScholarSky share preview:** links to `/resources/scholarsky/` now show the 4K title frame from the launch film (3840×2160, `public/images/og/scholarsky-4k.jpg`) in WhatsApp, X and other link previews. `BaseLayout` takes optional `imageWidth` and `imageHeight` so the `og:image` size tags match; every other page keeps 1200×630.

## `v1.15.0 | 16-12-2026 | 13:58 IST`
- **ScholarSky API and MCP server (3.3):** a free, read-only API at `/api/scholarsky/v1` and an MCP server at `/api/scholarsky/mcp`, served by a separate Cloudflare Worker (`scholarsky-api`, source in github.com/sougatc/scholarsky `worker/`) that reads about 6,000 small pre-split files published here under `public/data/scholarsky/api/v1/`. Every response carries the required credit to ScholarSky and OpenAlex.
- **Usage metrics:** anonymous counts (endpoint or tool, client family, country, status, time; no IP addresses or search words) in Workers Analytics Engine and Workers Observability. The About page's "Analytics and privacy" section says so.
- ScholarSky short links `#s=t123` open a topic card.

## `v1.14.1 | 16-12-2026 | 13:53 IST`
- **Resources:** card descriptions are justified with hyphenation, so their right edges line up evenly.

## `v1.14.0 | 16-12-2026 | 12:56 IST`
- **ScholarSky 3.2:** fixes from a six-part usability, accessibility, data and end-to-end review.
  - **Search** now covers about 63,000 names: topics, about 34,000 keywords, and the journals, scholars, institutions, publishers and funders in the atlas. It ignores accents, punctuation and word order, corrects small typos and groups results by type. Searches the atlas cannot answer are looked up live in OpenAlex (free API, no key; `api.openalex.org` added to the CSP `connect-src`), and the About page's "Analytics and privacy" section says so. The search lists load only when someone first uses the search box.
  - **Data:** one-off bulk additions (such as 282,897 Oxford University Press eBooks records in Lexicography in 2023) no longer drive growth, open access or Surprise me facts; citations per paper use the same papers as the counts; the country lens divides by papers with a known affiliation; journals with too few recent papers are left unranked instead of Q4; 661 false keyword zeros restored; publisher lists count journal papers. Scholar lists drop organisations, placeholders, historical writers and duplicate profiles and are refilled towards ten. New totals: 8,603 journals, 14,067 scholars, 2,777 institutions, 1,752 publishers, 1,410 funders, 321 facts.
  - **Controls:** active filters as removable chips with "Clear all"; an empty-map message with one-tap clearing; Undo and "Share this fact" for Surprise me; extra measures under "More measures…"; "Re-centre" and "Start over"; titled, framed and exactly sized image downloads (4K is 3840×2160) with a preview; "Journals in this filter" with side-by-side compare; tap and pinch wording on touch screens.
  - **Layout:** a tablet layout up to 1,000px; the Time and zoom tab no longer covers panels; map labels measured and kept clear of each other and of panels; the colour key wraps instead of clipping; all six card tabs visible; panels stay on screen; long names clamped with "Show full name"; data links reachable at every size.
  - **Colour:** scales run the right way on light themes, dots get a rim on light backgrounds, "Match device" follows the device, the two largest fields are clearly distinct, four palettes made colour-blind safe, hollow rings and a key entry for "No data", a growth key with −80% · 0 · +80% marks; all UI text meets WCAG AA in every theme.
  - **Feedback:** a guide entry, a Feedback section in Method and a line at the foot of Explore › Start invite bugs, layout or display problems, feature requests and data corrections to help@curios-stuff.org.
  - **Licences and disclaimer:** Method gains a Licences section (data CC0, images and text CC BY-ND 4.0, code MIT, fonts OFL, three.js MIT, names and logo not licensed) and lines on personal data, no warranty and not using the lists to evaluate people; full texts in the scholarsky repository (LICENSES/, NOTICE.md, DISCLAIMER.md).
  - **Bugs:** broken share links no longer stop the page loading (new links also carry OpenAlex ids); every Surprise me fact now shows something; the publisher lens uses the chosen publisher; Back works across views; plus 28 smaller fixes.

## `v1.13.1 | 16-12-2026 | 10:50 IST`
- **The SSH Atlas is now ScholarSky**, "a global atlas for the humanities and social sciences", named like DataFix:
  - Address `/resources/scholarsky/`. The old `/resources/ssh-atlas/` redirects there (301), so shared links and saved views (`#v=...`) keep working.
  - Resources card: ScholarSky, type Tool, still ○ Beta, with the new one-line description.
  - In the tool: the masthead reads "ScholarSky" with the tagline, and its kicker links to Home and Resources; the loading screen, guide, share title, image credit strip, PNG metadata and download file names (`scholarsky-...png`) use the new name.
  - **Scholars are recognised, not ranked:** lists carry no rank numbers or league-table wording; a scholar's card says "Recognised in ScholarSky" and where they are among the most active voices (naming the topic, and noting when their work bridges fields), with "See their map" (lights up their topics) and "Download their card" (a 2160 x 2160 PNG with their name, institution, topics and the credit strip, for sharing). An "Is this you?" note explains how to claim and correct an OpenAlex profile and how to ask to be left out. Ranking bars everywhere drop "Bottom N%" wording. The guide and the method page explain the approach.
  - **Full data:** every one of the 1,523 topics and 58 subjects now has journals, publishers, scholars, institutions, funders and lens data (8,600 journals, 12,432 scholars, 2,777 institutions, 973 publishers, 11,382 funders). The Publisher lens is on. Records named after institutions or projects are no longer listed as scholars.
  - **Data coverage note:** a "Data coverage" button at the foot of the page, a FAQ entry and a section in Method list what the data covers and what it does not (scope, years, top-10 lists, lenses, known OpenAlex gaps, unofficial quartile, freshness). Topic counts now read 1,523 everywhere (the 50 OpenAlex topics with no papers are left out).
  - **Scholar card, redesigned:** name, institution and country, works, citations and h-index, up to four topics with their paper counts, a note when their work bridges fields, and their topics circled on the map.
  - Files moved to `src/tools/scholarsky/`, `public/data/scholarsky/`, `src/pages/resources/scholarsky/` and `public/images/og/scholarsky.jpg`.

## `v1.13.0 | 16-12-2026 | 04:10 IST`
- **SSH Atlas (beta)** at `/resources/ssh-atlas/`, listed first on Resources (type Atlas, status ○ Beta). An interactive 3D atlas of research in the social sciences and humanities from OpenAlex data (CC0):
  - Universe, Topics (1,523) and Keywords views; nine starting points; colour by field, subject, growth, citations, open access or size; filters; a 2000 to 2025 timeline; Surprise me (322 facts); search; list view; a how-to guide and a method, sources and disclaimer page.
  - Each topic and subject opens a card with ranking bars, a trend chart and a research profile, plus Journals, Publishers, Scholars, Institutions and Funders tabs. Journals, scholars, institutions and publishers open their own cards with a Back trail. Journal quartiles are calculated by the atlas from OpenAlex citations, labelled as such, with a link to the official Scimago ranking.
  - 15 lenses (author country, Global South, international collaboration, industry and government authors, non-English, books, diamond open access, single-author share, authors per paper, top 10% and top 1% cited, UN Sustainable Development Goals, publisher).
  - Time and zoom live in a drawer that slides in from a tab on the right edge (key T): year, play and timeline; zoom slider, steps, levels (25% to 800%) and Fit. The main screen keeps only a slim colour key at the bottom. Scroll, pinch and the + - 0 keys zoom without opening it.
  - Share links that reopen the exact view (`#v=...`), and 4K, HD and square PNG downloads with the credit strip, CC BY-ND 4.0 and PNG metadata (counted as `tile_download`).
  - Floating, movable panels; ten themes including colour-blind-safe and high-contrast ones; focus mode; keyboard shortcuts; reduced motion respected.
  - **Built to the site rules:** site fonts, monochrome chrome (colour only in the data), no text under 13px, 44px touch targets, hover only where hover exists. three.js 0.170 is vendored in `src/tools/ssh-atlas/vendor/` (MIT) and bundled with the page: no CDN and no new outside requests, so the security policy is unchanged. Data (about 7 MB) loads after first paint; the deep layers load only when opened.
- **BaseLayout:** new `app` option for full-screen tools (no site header or footer).
- Data retrieved 16 Dec 2026; journals, scholars and institutions cover all 58 subjects and 568 topics so far, lenses 1,441 topics; the rest follow in the next data update.

## `v1.12.1 | 15-12-2026 | 22:39 IST`
- **WhatsApp follow, placement:**
  - **Footer:** the "Follow on WhatsApp" pill and QR code now sit on the right on tablets and computers, in line with the licence link below. On phones the pill spans the column.
  - **Header:** "WhatsApp" joins the top-right links, in the order Instagram, WhatsApp, X (X last as the curator's personal handle) on computers (hidden on tablets, like the others), and appears as "WhatsApp Channel" in the phone menu.
  - **Phone menu:** the social links are now a list, one network per row: the name on the left, the handle on the right, with hairlines like the menu links above (they used to run together, "Instagram@curios.stuff").

## `v1.12.0 | 15-12-2026 | 22:31 IST`
- **WhatsApp channel** (https://whatsapp.com/channel/0029VbEvDcaEawdyHWxkN31J), set once in `content/site.json` (`whatsappChannel`):
  - **Footer, every page:** a row above the footer links with a "Follow on WhatsApp" pill in the header pill's style. On screens 900px and wider a small QR code sits beside it for readers on a computer.
  - **End of a deep-dive:** a follow card after the story ("Get the next deep-dive on WhatsApp"), with a larger QR code on wide screens. Essays get it in place of the old "Stay updated" box, which keeps its RSS link as a second button. Interactive deep-dives get it from Part 3 of the Healthcare series onward with `withStoryFollow()` (inserted before Proof, the build unchanged); pages published before 15-12-2026 are not changed apart from the footer. A page with the card leaves out the footer's QR code so it shows one.
  - One source for the markup: `src/lib/channel.ts`; styles in `src/styles/follow.css` (global, so they also work inside `.wp`). Site tokens only; the WhatsApp glyph is drawn in the site ink (Simple Icons, CC0). The QR code is an inline SVG generated from the channel address and checked by decoding it; it always sits on a white plate so phone cameras read it in dark mode. No new outside requests, so the security policy is unchanged.
  - **Analytics:** clicks count as `social_click` with platform `WhatsApp` and `link_location` `footer` or `story`.
  - **trust.txt** and the publisher's `sameAs` list now include the channel.

## `v1.11.4 | 15-12-2026 | 19:55 IST`
- **Editorial finish for interactive deep-dives** (both pages), so they read like a newsroom piece rather than an app template. A site layer in `scripts/port-deep-dive.py` (`EDITORIAL`), mirrored at the end of each generated stylesheet exactly as a re-port writes it. The builds are unchanged.
  - Reading text is ragged right: no more justified, hyphenated paragraphs in narrow columns (The patients India doesn't count).
  - Mono kickers and "Key takeaway" labels are upper case, as the style guide asks.
  - Square corners (2px) on buttons, chips, inputs, panels and share tiles; square ends on data bars.
  - Exhibits sit under a strong rule instead of inside a rounded box. Key takeaways are a coloured rule and a line of text, no grey card (Who profits already did this). The "Four questions" tiles lose their boxes and keep the coloured act rule.
  - Chapter bar: square strip with a light shadow instead of a floating pill. Share tiles: line icons without black discs. Support note: a rule and left-aligned text instead of a grey card.
  - Who profits: the headline starts at the top of the hero instead of below an empty space.
  - Fixed the "Part 2" buttons touching the rule below them.
- **Byline in the hero:** "By Sougat Chakraborty, founder and curator · Published 14 Dec 2026" now sits under the standfirst (`withHeroByline()` in `src/lib/deep-dives.ts`, inserted at render time, left out of the hero PNG). The upper-case byline above the page is kept only as a fallback.
- **Scroll buttons:** outlined on the page background, without the drop shadow, on every page.

## `v1.11.3 | 14-12-2026 | 22:13 IST`
- **The patients India doesn't count** (build "healthcare-part-1 1.0.3"): faster PNG downloads.
  - Removed a fixed 2.6-second pause before each image was drawn. The drawn copy already has animation switched off, so it is in its final state at once (counters included).
  - The image library (html2canvas, from cdnjs, already allowed by the security policy) now starts loading when a reader points at or taps a Download button, or opens the download window, instead of after the PNG click. Readers who never download do not load it.

## `v1.11.2 | 14-12-2026 | 20:29 IST`
- **The patients India doesn't count** (build "healthcare-part-1 1.0.2"), fixes found on phones:
  - **Chapters:** one centred bar at the bottom on every screen, desktop included, in place of the side rail on wide screens. It keeps one width as you scroll (440px; on phones the width between the edge and the jump-to-bottom button), long chapter names shorten with an ellipsis, and it never overlaps the site's back-to-top and jump-to-bottom buttons.
  - **Instagram share button:** on phones it now shares the story image (`public/images/share/patients-india-doesnt-count-story.jpg`, 1080×1920), so Instagram appears in the share sheet, and copies the link for a Link sticker. Instagram does not accept a plain link from a web page.
  - **Telegram share:** the sentence now comes first and the link below it.

## `v1.11.1 | 14-12-2026 | 20:09 IST`
- **The patients India doesn't count** (build "healthcare-part-1 1.0.1"), fixes found on the live page:
  - **Download options and help tips** were unstyled: the page added them at the end of the document, outside the deep-dive's scoped styles. They now sit inside the deep-dive container, so the download window, the credit text and the "?" tips look as designed.
  - **Chapter rail** (wide screens) was centred on the whole window, so on shorter screens it ran under the site header and its down key sat behind the back-to-top buttons. It is now centred between the reading bar and those buttons, with a tighter layout under 900px tall (act numbers hide under 700px). Text stays at 13px or more.
  - **Replay** button added to the opening graphic (22,000 trips and 785 visas), like every exhibit.

## `v1.11.0 | 14-12-2026 | 19:55 IST`
- **New deep-dive:** "The patients India doesn't count" (Healthcare series, Part 1) at `/deep-dives/systems/patients-india-doesnt-count`, listed on the Public Systems hub, with the byline and Article structured data (CC BY-ND 4.0). Built to Deep-Dive standard 1.6 (build "healthcare-part-1 1.0"): 13 exhibits, guess-the-count opener, PNG downloads with the credit strip, share section, Proof with methods, data annex, references, AI use, Funding and Independence, and licences and data credits. Works under the generated Content Security Policy (one inline handler, hashed; html2canvas from the allowed host).
- **Port script:** `scripts/port-deep-dive.py` now takes a slug (`python scripts/port-deep-dive.py <build.html> . <slug>`); each deep-dive's stylesheet and site layer are listed in `PIECES`. Who profits re-ports byte for byte as before.
- **Link previews:** article pages also emit `article:published_time` (IST) from the `article` prop.
- **Share image:** `public/images/og/patients-india-doesnt-count.jpg` (1200×630).
- **Rules:** `CLAUDE.md` names Deep-Dive standard 1.6 as current.

## `v1.10.2 | 14-12-2026 | 18:51 IST`
- **Benchmarks page:** removed the "Real visitors" and "Accuracy standards" sections; "Check it yourself" is now section 03. The page title is now "Benchmarks". Real-visitor timings are still collected (`web_vital`); they are just no longer mentioned on this page.

## `v1.10.1 | 14-12-2026 | 18:42 IST`
- **Home:** the benchmarks stamp moves from below the hero to the bottom of the page, just above the footer.

## `v1.10.0 | 14-12-2026 | 18:03 IST`
- **Benchmarks stamp on Home** (`src/components/BenchmarkStamp.astro`, design option D "dark band"): "Fast. Accessible. Secure." with PageSpeed, Accessibility and Security results and the test date, below the hero. An inverse band in site tokens: black on the light theme, white on the dark theme (logo mark swaps to match).
- **New page `/benchmarks/`:** PageSpeed results per page with a link to re-run each test, the Observatory security grade, real-visitor speed (published once there is enough data), our accuracy standards, and links to check everything yourself.
- **Single source:** `content/benchmarks.json` (tested 14 Dec 2026: PageSpeed mobile 100/100/100/100 on Home and "Who profits from public science?"; MDN HTTP Observatory A+, 125/100, 12 of 12 tests).
- **Monthly re-test:** `scripts/benchmarks.mjs` and `.github/workflows/benchmarks.yml` re-run both tests on the 1st of each month (09:00 IST) and open a pull request with the new numbers for the owner to approve.
- **CLAUDE.md:** benchmarks rules.

## `v1.9.3 | 14-12-2026 | 15:50 IST`
- **Real-visitor speed** (`Analytics.astro`): each page view sends one `web_vital` event per Core Web Vital (LCP, INP, CLS, FCP, TTFB) with its value and Google's rating (good, needs improvement, poor), when the reader leaves or hides the page. Measured with the browser's own timing APIs (no library, nothing extra downloaded); paint timings are skipped for pages opened in a background tab, as Google's own library does. Consent rules are unchanged.
- **About:** the analytics section now says page load and response timings are collected.
- **CLAUDE.md:** `web_vital` added to the analytics events.

## `v1.9.2 | 14-12-2026 | 14:23 IST`
- **Structured data** (schema.org JSON-LD, `BaseLayout.astro`) on every page: the publisher (curios-stuff.org, logo, email, Instagram and X), the founder (Sougat Chakraborty, Founder and Curator) and the website. Deep-dives add an Article record: headline, description, share image, published and updated dates, author, publisher, licence (CC BY 4.0 before 12 Dec 2026, CC BY-ND 4.0 after) and free access.
- **Bylines:** essays show "By Sougat Chakraborty, Founder and Curator" beside the date; "Who profits from public science?" gets a byline line above its masthead (the pilot itself is unchanged).
- **Search:** the home page title is now "curios-stuff.org: independent deep-dives and open research" (was "Home · curios-stuff.org"); every indexed page allows large image previews (`max-image-preview:large`).
- **trust.txt** (`public/trust.txt`): the publication's social accounts and contact page, in the JournalList format.

## `v1.9.1 | 14-12-2026 | 14:02 IST`
- **Security headers** (MDN HTTP Observatory was C, 55/100: no CSP, no HSTS):
  - `Strict-Transport-Security: max-age=31536000` (one year; no subdomain rule or preload yet).
  - **Content-Security-Policy**, generated after each build by `scripts/csp.mjs` (now part of `npm run build`): only the site's own scripts (each inline script fingerprinted), Google Analytics and cdnjs (html2canvas for PNG downloads) may run; no plugins; forms and frames limited to this site.
  - `Permissions-Policy` (camera, microphone, location, payment and USB off) and `Cross-Origin-Opener-Policy: same-origin`.
- **CLAUDE.md:** new security-headers rule: add any new outside host to `HOSTS` in `scripts/csp.mjs`.

## `v1.9.0 | 12-12-2026 | 23:21 IST`
- **Visiting card page** at `/card/`: the card in its print colours (Smoke), which turns over when tapped, then the same details at reading size. "Save contact" adds Sougat Chakraborty to the phone's contacts (`public/card/sougat-chakraborty.vcf`), plus email, share, Instagram, X, Buy me a coffee and the latest deep-dive (picked automatically).
- **Short addresses** for the QR codes and NFC tag (`public/_redirects`): `/c/p` printed card, `/c/d` PDF card, `/c/n` NFC tag. Each lands on `/card/` with its own campaign tag (`visiting-card`).
- **Analytics:** `save_contact` and `share_card` events; card-page social and support clicks carry `link_location: card`.
- **Analytics fix:** `read_progress` (and so the `deep_read` key event at 75%) now counts on deep-dive pages only. It also fired on short pages such as Home, where 75% is reached at once, which overstated deep reads.
- **About:** new section "06. Contact and visiting card" (`/about#contact`) with a link to the card (a small picture of it beside the name); the analytics section mentions the visiting card. Not linked from Home.

## `v1.8.0 | 12-12-2026 | 22:59 IST`
- **Licence:** new deep-dives, graphics and essays are licensed under Creative Commons Attribution-NoDerivatives 4.0 (CC BY-ND 4.0). Work published before 12-12-2026, including "Who profits from public science?", stays under CC BY 4.0 (Creative Commons licences cannot be withdrawn). Code stays MIT; DataFix stays Apache-2.0.
- **About:** new section "05. Licence and reuse" (`/about#licence`): what readers may do, how to credit, what is not covered (name, logo, source data, code) and how to ask permission.
- **Footer:** "Content CC BY-ND 4.0 · Code MIT", linking to the licence section, on every page.
- **LICENSE and README:** updated to match.
- **Rules:** `CLAUDE.md` standards and `docs/STYLE_GUIDE.md` checklist add the licence and the two-layer attribution check.

## `v1.7.0 | 12-12-2026 | 17:49 IST`
- **Header, top right:** links to Instagram (@curios.stuff) and X (@sougat18) and a "Buy me a coffee" pill (buymeacoffee.com/sougatc91), in site tokens with 44px targets. Phones: in the menu. Tablets: the pill only. No third-party script.
- **Analytics:** `social_click` (platform, link location) and `support_click` (link location) events.
- **Consent notice:** link text "More" is now "How we use analytics" (the only failed PageSpeed SEO check).
- **About:** the analytics section now mentions clicks on social and support links.

## `v1.6.0 | 12-12-2026 | 12:11 IST`
- **Google Analytics 4** (`src/components/Analytics.astro`, in `BaseLayout`): property "curios-stuff.org", measurement ID `G-YE2FNHTKR3`. Loads only on `curios-stuff.org` (not localhost or preview links), after the page has loaded and the browser is idle, so it adds no render-blocking request.
- **Reader-engagement events:** `chapter_view` (each act reached, from the existing `data-act` hooks), `tile_download` (each graphic download, from the existing `data-dl` buttons), `read_progress` (25/50/75/100%). Page views carry a content group (home, deep-dives, resources, about). No change to generated deep-dive files.
- **Consent:** Consent Mode v2, analytics denied by default in the EU, EEA, UK and Switzerland; a notice (`src/components/ConsentNotice.astro`, site tokens, 44px buttons) asks readers in European time zones. Advertising storage and personalisation always denied.
- **About:** new section "04. Analytics and privacy" (`/about#analytics`).
- **Rules:** `CLAUDE.md` performance budget names GA4 as the one approved third-party script and records the analytics setup.

## `v1.5.1 | 11-12-2026 | 13:50 IST`
- **Funding and Independence:** the Who profits deep-dive's Proof section now states that the investigation is self-funded and that no company, funder or organisation named in it paid for it, reviewed it or saw it before publication (re-ported from pilot 1.3, Deep-Dive standard 1.5).
- **Standards in `CLAUDE.md`:** AI use, editorial and legal check, Funding and Independence, stop rules, corrections, accounts; kept in step with the operating manual and the curios-deep-dive skill.

## `v1.5.0 | 11-12-2026 | 12:44 IST`
- **Rules written down:** `CLAUDE.md` (how changes ship, design and writing rules, publishing states) and `docs/STYLE_GUIDE.md` v2.0.0 (supersedes `DESIGN_SYSTEM_v1.2.0.md`).
- **Pull request checks:** `.github/workflows/checks.yml` runs `scripts/check-house-style.mjs` (em dashes, font CDNs, text under 13px, Coming Soon... wording, safe new-tab links, deep-dive standard stamp), the build, and `scripts/check-links.mjs` (internal links resolve, unpublished pages not built). `npm run check` runs all three.
- **Coming Soon... is now a content flag:** `comingSoon` on themes (`content/site.json`) and resources (`content/resources/index.json`) replaces five hard-coded checks. Pages look the same.
- **Drafts get no page:** `status: "draft"` now works like `published: false` (Open Metadata is no longer reachable by direct link).
- **Link previews:** canonical URL, Open Graph and X card tags on every page; share images in `public/images/og/` (site card and the Who profits card); the 404 page is `noindex`.
- **One host:** sitemap and citation use `https://curios-stuff.org` (www redirects there); added `robots.txt` with the sitemap.
- **Contrast (deep-dive):** the prestige labels use a darker amber for text and the hero's source link is light on the dark tile (both in the port script's site layer).

## `v1.4.0 | 10-12-2026 | public launch`
- Public launch. Restore point: commit `030098a`, branch `baseline/v1.4.0-launch`. Home, Deep-Dives, Resources and About live; Who profits from public science? (standard 1.1, pilot 1.2); Culture & Media, Technology and DataFix Coming Soon...; self-hosted fonts; PageSpeed mobile 100.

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
