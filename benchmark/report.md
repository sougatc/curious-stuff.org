# Design-language benchmark report

Page: http://localhost:4321/deep-dives/systems/who-profits-from-public-science/

**Result: 86/86 checks passed**

Specs: curios-stuff.org Design Language FAQ v1.0 and SVG Asset Specification v1.0. Viewports 390 / 768 / 1440 px; modes light, dark, A++ (125%), easy-read.


## 0 Runtime

| Result | Check | Detail |
|---|---|---|
| PASS | No JavaScript errors on load |  |

## 1 Colour & polarity

| Result | Check | Detail |
|---|---|---|
| PASS | Six core tokens resolve correctly in light mode | {'--bg-canvas': '#FFFFFF', '--bg-surface': '#F7F7F7', '--ink-primary': '#0A0A0A', '--ink-secondary': '#525252', '--border-hairline': '#E5E5E5', '--border-strong': '#0A0A0A'} |
| PASS | UI chrome uses only monochrome tokens (light); colour confined to figures |  |
| PASS | Six core tokens resolve correctly in dark mode | {'--bg-canvas': '#0A0A0A', '--bg-surface': '#161616', '--ink-primary': '#FAFAFA', '--ink-secondary': '#A3A3A3', '--border-hairline': '#262626', '--border-strong': '#FAFAFA'} |
| PASS | UI chrome uses only monochrome tokens (dark); colour confined to figures |  |
| PASS | Dark mode driven by <html data-theme> token swap (no hard-coded per-component colours) | [] |
| PASS | Status shown by geometric shape (● Live) with monospace label | {'shape': True, 'mono': '"JetBrains Mono", ui-monospace, monospace'} |

## 2 Typography

| Result | Check | Detail |
|---|---|---|
| PASS | Newsreader for prose and titles | {'prose': 'Newsreader, Georgia, serif', 'h1': 'Newsreader, Georgia, serif', 'ui': '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif', 'btn': '"Plus Jakarta Sans", system-u |
| PASS | Plus Jakarta Sans for navigation, buttons and UI | {'prose': 'Newsreader, Georgia, serif', 'h1': 'Newsreader, Georgia, serif', 'ui': '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif', 'btn': '"Plus Jakarta Sans", system-u |
| PASS | JetBrains Mono for dates, reading time, breadcrumbs and the comfort bar | {'prose': 'Newsreader, Georgia, serif', 'h1': 'Newsreader, Georgia, serif', 'ui': '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif', 'btn': '"Plus Jakarta Sans", system-u |
| PASS | Easy-read overrides serif and sans with Atkinson Hyperlegible | ['"Atkinson Hyperlegible", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif', '"Atkinson Hyperlegible", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif', '"Atkin |
| PASS | A / A+ / A++ scale root font 16 → 18 → 20px | ['16px', '18px', '20px'] |
| PASS | No fixed pixel heights on text containers or buttons (min-height used) | [] |
| PASS | Body prose capped at 680px column (19px serif) | {'p': 680, 'fig': 840, 'fs': '19px'} |
| PASS | Wide figures break out no further than 840px | {'p': 680, 'fig': 840, 'fs': '19px'} |

## 3 Layout & elevation

| Result | Check | Detail |
|---|---|---|
| PASS | No drop shadows anywhere | [] |
| PASS | All Deep-Dive spacing on the 8px scale (8, 16, 24, 32, 48, 64) |  |
| PASS | Overlays use 1.5px solid strong border (+ scrim for modals) | ['.wp #tip:1.5px solid var(--border-strong)', '.wp #drw:1.5px solid var(--border-strong)', '.wp #mod .box:1.5px solid var(--border-strong)', '.wp #lb .box:1.5px solid var(--border- |
| PASS | Sticky site header (64px desktop per site design; 56px on mobile, checked below) | {'h': 65, 'pos': 'sticky'} |
| PASS | Hub container max-width 1160px on desktop | 1160 |

## 4 Navigation

| Result | Check | Detail |
|---|---|---|
| PASS | Header locked to exactly Home, Deep-Dives, Resources, About | [['Home', '/'], ['Deep-Dives', '/deep-dives'], ['Resources', '/resources'], ['About', '/about']] |
| PASS | Breadcrumb Home / Deep-Dives / [Theme] follows routing hierarchy | [['Home', '/'], ['Deep-Dives', '/deep-dives'], ['Public Systems', '/deep-dives/systems']] |
| PASS | Performance budget: HTML+CSS+JS < 100KB gzipped | page assets 31.5KB + JSZip 27.0KB = 58.5KB (3 files) |
| PASS | No heavy client-side frameworks or animation libraries | [] |

## 5 Editorial

| Result | Check | Detail |
|---|---|---|
| PASS | Sticky 2px reading progress bar that advances on scroll | {'h': '2px', 'pos': 'fixed', 'top': '0px', 'w': 295.578} |
| PASS | Action bar: Like, Discussion, Share, Listen, A− / A+ | [True, True, True, True, True, True] |
| PASS | Like / Appreciate toggles state |  |
| PASS | A+ in action bar scales text | 18px |
| PASS | Collapsible table of contents built on <details> (zero JS) | 13 entries |
| PASS | Every figure has a click-to-zoom control | [9, 9] |
| PASS | Zoom controls are compact (44–48px) and never overlap figure content | [[44, 44, False], [44, 44, False], [44, 44, False]] |

## 6 Logo & assets

| Result | Check | Detail |
|---|---|---|
| PASS | UI icons render at their specified sizes (no icon wider than 64px) | [] |

## 5 Editorial

| Result | Check | Detail |
|---|---|---|
| PASS | Zoom opens a monochrome lightbox with the figure | {'on': True, 'svg': True, 'border': 'solid'} |
| PASS | Footnote [n] opens bottom-anchored popover with Close ✕ and Jump link | 5 triggers; {'on': True, 'bottomGap': 16, 'close': True, 'jump': True, 'text': 34} |
| PASS | Full numbered footnotes rendered at the end of the essay | 4 notes |
| PASS | External links use target=_blank rel=noopener noreferrer | 0 violations |
| PASS | External links: 1px underline, 3px offset, trailing ↗ | {'line': 'underline', 'off': '3px', 'arrow': '" ↗"'} |
| PASS | External links invert on hover/focus |  |
| PASS | Subscribe & Reader Discussion block at end of essay |  |

## 6 Logo & assets

| Result | Check | Detail |
|---|---|---|
| PASS | Brand slot: 28px tall, ≤180px wide, alt text, logo SVG uses currentColor with no hex fills | {'h': 28, 'w': 148, 'alt': 'curios-stuff.org', 'src': '/images/brand/logo-lockup.svg'} |
| PASS | UI SVGs: viewBox, currentColor only, stroke ≥1.5, aria-hidden or <title>, no background |  |

## 1 Colour & polarity

| Result | Check | Detail |
|---|---|---|
| PASS | Secondary ink meets WCAG AA (≥4.5:1) on canvas and surface, both modes | lowest 7.17:1 |

## 7 Viewports × modes

| Result | Check | Detail |
|---|---|---|
| PASS | mobile-390 · light: zero horizontal page scroll | overflow 0px |
| PASS | mobile-390 · light: no clipped button text | [] |
| PASS | mobile-390 · light: touch targets ≥ 44×44px (site chrome + Deep-Dive) |  |
| PASS | mobile-390 · light: monochrome UI chrome |  |

## 4 Navigation

| Result | Check | Detail |
|---|---|---|
| PASS | Mobile 390px: 56px header, nav collapses to a working full-screen drawer (Esc closes) | {'nav': 'none', 'menu': 'flex', 'h': 57} {'w': 390, 'h': 900, 'links': 4} closed=True |

## 7 Viewports × modes

| Result | Check | Detail |
|---|---|---|
| PASS | mobile-390 · dark: zero horizontal page scroll | overflow 0px |
| PASS | mobile-390 · dark: no clipped button text | [] |
| PASS | mobile-390 · dark: touch targets ≥ 44×44px (site chrome + Deep-Dive) |  |
| PASS | mobile-390 · dark: monochrome UI chrome |  |
| PASS | mobile-390 · a++: zero horizontal page scroll | overflow 0px |
| PASS | mobile-390 · a++: no clipped button text | [] |
| PASS | mobile-390 · a++: touch targets ≥ 44×44px (site chrome + Deep-Dive) |  |
| PASS | mobile-390 · easy-read: zero horizontal page scroll | overflow 0px |
| PASS | mobile-390 · easy-read: no clipped button text | [] |
| PASS | mobile-390 · easy-read: touch targets ≥ 44×44px (site chrome + Deep-Dive) |  |
| PASS | ipad-768 · light: zero horizontal page scroll | overflow 0px |
| PASS | ipad-768 · light: no clipped button text | [] |
| PASS | ipad-768 · light: touch targets ≥ 44×44px (site chrome + Deep-Dive) |  |
| PASS | ipad-768 · light: monochrome UI chrome |  |

## 4 Navigation

| Result | Check | Detail |
|---|---|---|
| PASS | iPad 768px: full inline nav bar on one row (no menu button) | {'visible': True, 'oneRow': True, 'menu': 'none'} |

## 7 Viewports × modes

| Result | Check | Detail |
|---|---|---|
| PASS | ipad-768 · dark: zero horizontal page scroll | overflow 0px |
| PASS | ipad-768 · dark: no clipped button text | [] |
| PASS | ipad-768 · dark: touch targets ≥ 44×44px (site chrome + Deep-Dive) |  |
| PASS | ipad-768 · dark: monochrome UI chrome |  |
| PASS | ipad-768 · a++: zero horizontal page scroll | overflow 0px |
| PASS | ipad-768 · a++: no clipped button text | [] |
| PASS | ipad-768 · a++: touch targets ≥ 44×44px (site chrome + Deep-Dive) |  |
| PASS | ipad-768 · easy-read: zero horizontal page scroll | overflow 0px |
| PASS | ipad-768 · easy-read: no clipped button text | [] |
| PASS | ipad-768 · easy-read: touch targets ≥ 44×44px (site chrome + Deep-Dive) |  |
| PASS | desktop-1440 · light: zero horizontal page scroll | overflow 0px |
| PASS | desktop-1440 · light: no clipped button text | [] |
| PASS | desktop-1440 · light: touch targets ≥ 44×44px (Deep-Dive; site enforces 44px on touch only) |  |
| PASS | desktop-1440 · light: monochrome UI chrome |  |
| PASS | desktop-1440 · dark: zero horizontal page scroll | overflow 0px |
| PASS | desktop-1440 · dark: no clipped button text | [] |
| PASS | desktop-1440 · dark: touch targets ≥ 44×44px (Deep-Dive; site enforces 44px on touch only) |  |
| PASS | desktop-1440 · dark: monochrome UI chrome |  |
| PASS | desktop-1440 · a++: zero horizontal page scroll | overflow 0px |
| PASS | desktop-1440 · a++: no clipped button text | [] |
| PASS | desktop-1440 · a++: touch targets ≥ 44×44px (Deep-Dive; site enforces 44px on touch only) |  |
| PASS | desktop-1440 · easy-read: zero horizontal page scroll | overflow 0px |
| PASS | desktop-1440 · easy-read: no clipped button text | [] |
| PASS | desktop-1440 · easy-read: touch targets ≥ 44×44px (Deep-Dive; site enforces 44px on touch only) |  |

## Scope notes

- Figures keep colour because it carries meaning (FAQ §1 permits colour strictly inside figures); their UI chrome, borders and controls are monochrome.
- The site chrome (Header, Reader Comfort bar, Footer) is the existing curios-stuff.org design; it is checked for tokens, fonts, navigation, overflow and touch targets, but its own spacing values are not re-graded against the 8px scale.
- The benchmark verifies declared font stacks, not rendered glyphs, so it gives the same result with or without network access to Google Fonts.
