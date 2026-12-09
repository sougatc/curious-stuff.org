---
project: curios-stuff.org
document: Manual Images & SVG Drop-In Guide
version: v1.2.0
updated_date: 09-12-2026
updated_time: 19:03 IST
---

# Manual Images & Visual Assets (`public/images/`)

Drop all your custom logos, essay photography, diagrams, and social share cards into the subfolders below. Files placed here are served directly from `/images/...` with zero build-step friction.

## Subfolder Directory

| Folder | What Goes Here | Target Dimensions | Format & Rules |
| :--- | :--- | :--- | :--- |
| **`brand/`** | Header logo lockup & favicon | Lockup: height `32px`, max-width `180px`; Favicon: `32×32px` | **SVG only** using `fill="currentColor"` / `stroke="currentColor"` so Dark Mode auto-inverts cleanly. |
| **`deep-dives/`** | Essay figures, charts, & photos | `16:9` (`1200×675`) or `4:3` (`1200×900`) | **SVG** for diagrams (transparent bg, `currentColor`), **WebP/AVIF** (<250KB) for photos. Organize by slug: `deep-dives/<slug>/fig-01.svg`. |
| **`og/`** | Open Graph / X / LinkedIn cards | `1200×630px` | High-contrast monochrome PNG/JPG with title, theme tag, and brand mark. |
| **`about/`** | Researcher portrait or lab visuals | `800×800px` (`1:1`) or `1200×800px` | Monochrome or high-contrast WebP/JPG. |

## Strict Quality Rules
1. Always declare explicit `width` and `height` (or `aspect-ratio`) in MDX/HTML so Cumulative Layout Shift (CLS) remains `0`.
2. Every image **must** include descriptive `alt` text (enforced by `remark-lint` in CI).
3. Run `npm run check:svg` after dropping new SVGs to verify no hardcoded black/white hex fills break Inverted Polarity mode.
