---
project: curios-stuff.org
document: Style guide (design language and publishing standard)
version: v2.1.0
updated_date: 18-12-2026
supersedes: DESIGN_SYSTEM_v1.2.0.md
---

# curios-stuff.org style guide

This is the design language every page, deep-dive and tool follows, as launched on 10 December 2026 (site v1.4.0). `CLAUDE.md` has the short list of rules; this file has the detail. When this file and the code disagree, fix one of them in the same pull request.

## 1. Colour
| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg-canvas` | `#FFFFFF` | `#0A0A0A` | page background, cards |
| `--bg-surface` | `#F7F7F7` | `#161616` | quiet panels, code, quotes |
| `--ink-primary` | `#0A0A0A` | `#FAFAFA` | text, primary buttons |
| `--ink-secondary` | `#525252` | `#A3A3A3` | summaries, labels |
| `--border-hairline` | `#E5E5E5` | `#262626` | card borders, rules |
| `--border-strong` | `#0A0A0A` | `#FAFAFA` | emphasis borders, secondary buttons |

The site itself is monochrome. Colour belongs to data: a deep-dive brings its own palette for its exhibits (Who profits uses money red, labour purple and prestige amber), scoped under its wrapper class, with a darker "ink" shade of any colour used for small text so it passes 4.5:1.

## 2. Type
| Role | Font | Size | Notes |
|---|---|---|---|
| Home title | Newsreader 700 | `clamp(2rem, 5vw, 3rem)` | Title Case, no full stop |
| Card title | Newsreader 600 | 1.3 to 1.4rem | Title of a deep-dive or resource |
| Reading text | Newsreader 400 | 1.1875rem / 1.72 | `.prose`, max 680px wide |
| Prose heading | Plus Jakarta Sans | 1.5rem | sentence case |
| Interface text | Plus Jakarta Sans | 1rem (16px) | base size |
| Summary text | Plus Jakarta Sans | 0.9 to 0.92rem | `--ink-secondary` |
| Buttons | Plus Jakarta Sans 600 | 0.9rem | |
| Labels and kickers | JetBrains Mono | 0.8125rem (13px) | upper case, 0.06em tracking, `--ink-secondary` |
| Easy-read mode | Atkinson Hyperlegible | | swapped in by the reader setting |

Nothing renders below 13px. Numbers in tables and labels use tabular figures (`.mono`).

## 3. Components
- **Buttons:** `.btn-primary` (filled ink) for the main action, `.btn-secondary` (outlined) for the rest; an arrow `<span class="arrow">→</span>` when the button moves you somewhere. Minimum 44px tall on touch screens.
- **Coming Soon...:** `<span class="btn-primary btn-soon" aria-disabled="true">Coming Soon...</span>` for a tool; for a theme tile, a `<div>` (not a link) with `Coming Soon...` in the read-link position. Never a link, never a 404.
- **Cards:** `.card` (hairline border, 20px padding); `.card-strong` for emphasis; `.lift` adds the hover lift (hover devices only). Card order: meta label, title, summary, action.
- **Meta label:** `●  9 Dec 2026 · 10 min · 10 exhibits · Interactive`, separated by ` · `.
- **Section head:** `.section-head` with a `.meta-label` on the left and a `.see-all` link (`All resources →`) on the right.
- **Deep-dive exhibits (interactive):** a chart sits under a strong 1px rule, not in a box; key takeaways are a 2px rule in the act colour above the line; corners are 2px at most and data bars have square ends; reading text is ragged right, never justified. The port script's `EDITORIAL` layer applies this to every build.
- **Grids:** `.grid-2`, `.grid-3`; one column below 820px.
- **Breadcrumbs:** `Home / Deep-Dives / Public Systems`, each link with a 44px tap area.
- **Scroll buttons and skip link:** on every page (added by `site.js`).

## 4. Layout and pages
- Widths: hubs 1160px (`--max-hub`), reading 680px (`--max-read`), 24px side padding.
- Home order: hero (label, title, buttons) → Latest Deep-Dives → Curated Themes → Pinned Open Resources → footer with "Curated by Sougat Chakraborty".
- Header: logo, Home, Deep-Dives, Resources, Notes, About, reader settings (text size, read mode, dark mode, motion).
- **Notes** (`/notes/`, `NoteLayout`): a contents rail on the left whose stars light as each section is read, then the reading column. Two deliberate differences from deep-dive prose: note body text is **justified with hyphenation** (the owner's choice for Notes), and note section headings (`h2`) are **Newsreader 400 at 1.9rem** with a mono section number, not the sans prose heading. Corrections sit at the foot of the note from the `corrections` field, with dates. Every number links to its source as a small mono "receipt".
- **Tool overview and launch pages** (`/resources/<slug>/overview/`, ScholarSky's is the model): the hero may be an **always-dark band** (a night sky in both themes). It must re-declare the dark-mode tokens on the hero itself (`--bg-canvas`, `--bg-surface`, `--ink-primary`, `--ink-secondary`, `--border-hairline`, `--border-strong`) so text, buttons and focus rings follow them; no other hard-coded colours. The picture in it is the tool's own data, never decoration.
- Every page gets a title (`<Page> · curios-stuff.org`), a description, a canonical URL on `https://curios-stuff.org` and link-preview tags from `BaseLayout`.

## 5. Motion
- Transform and opacity only; 160 to 520ms; ease-out.
- Items reveal once as they scroll in, staggered by 70ms; anything already on screen at load is shown at once.
- Looping motifs pause when off screen and stop under reduced motion or the motion toggle.
- Deep-dive motion carries meaning, runs once and finishes within 1.6s (curios-deep-dive standard).

## 6. Share images
1200×630 JPEG, about 100KB, in `public/images/og/`. Dark card (`#0A0A0A` with a faint dot grid), white logo lockup top left, a mono upper-case kicker, the headline in Newsreader 700, a hairline rule, and a footer with `INDEPENDENT DEEP-DIVES · FREE TO READ` and a `curios-stuff.org` pill. A deep-dive card adds its hero number and chart on the right. Pass it to `BaseLayout` with `image` and `imageAlt`.
Keep the title and anything that must be read inside the middle 630×630 square: WhatsApp and some other apps show a square thumbnail cut from the centre. When a card changes, give it a new file name, because apps cache previews by image address.
Every share card also has a 600×600 square twin in `public/images/og/square/` with the same file name (logo, kicker, title and, for a deep-dive, its hero number; no small print). A Cloudflare URL rewrite rule serves the twin only to WhatsApp Desktop and Web's link previewer (user agent `WhatsApp/… W` or `… N`), which always shows a small square thumbnail. A new card needs its twin in the same pull request, or Desktop previews of it get no image.

## 7. Words
- Title Case: home title, home theme descriptions, theme names. Sentence case: everything else (deep-dive titles, headings, buttons, captions). Upper case: mono labels.
- No em dashes. Indian (British) spelling. Straight quotes.
- Dates `DD-MM-YYYY` in content, `9 Dec 2026` on screen, IST for times.
- Say "Indian regional languages", not one language by name, when describing tools.

## 8. Checklist for every new publication
1. Built to the current curios-deep-dive standard; its validator is clean.
2. Content flags set (`comingSoon`, `status`, `published`) and nothing else hard-coded.
3. Share image added and passed to the layout.
3a. Licence: graphics carry the credit strip and CC BY-ND 4.0; Proof has "Licences and data credits" after the two-layer attribution check.
4. `npm run check` passes (house style, build, links).
5. Checked at 390px and 360px, light and dark, with reduced motion on.
6. PageSpeed mobile 95+ after deploy; contrast AA.
7. Changelog entry, version bump, tag after merge.
