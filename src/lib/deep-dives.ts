/**
 * Single source for every Deep-Dive on the site.
 *
 * Two kinds of Deep-Dive exist:
 *  1. MDX essays in content/deep-dives/<theme>/<slug>/index.mdx
 *     → rendered by src/pages/deep-dives/[theme]/[slug].astro with DeepDiveLayout.
 *  2. Interactive Deep-Dives (custom figures, calculators, scripts)
 *     → hand-built .astro pages under src/pages/deep-dives/<theme>/<slug>/,
 *       registered in `interactiveDeepDives` below so theme hubs can list them.
 */
export interface DeepDiveFrontmatter {
  title: string;
  theme: string;
  slug?: string;
  date: string;
  updated?: string;
  status?: 'live' | 'draft' | 'archived';
  readingTime?: string;
  summary?: string;
  featured?: boolean;
  toc?: boolean;
}

export interface DeepDiveCard {
  title: string;
  theme: string;
  slug: string;
  date: string;
  readingTime?: string;
  summary: string;
  status: 'live' | 'draft' | 'archived';
  href: string;
  interactive: boolean;
}

interface MdxModule {
  frontmatter: DeepDiveFrontmatter;
  // MDX default export: an Astro component rendered as <Content />.
  Content: (props?: Record<string, unknown>) => unknown;
}

const modules = import.meta.glob<MdxModule>('../../content/deep-dives/*/*/index.mdx', { eager: true });

/** Status shapes from the design language: ● live, ○ in progress, ◧ archive. */
export const statusShape = (s: DeepDiveCard['status']): string =>
  s === 'live' ? '●' : s === 'draft' ? '○' : '◧';

export function getMdxDeepDives() {
  return Object.entries(modules).map(([path, mod]) => {
    const parts = path.split('/');
    const slug = mod.frontmatter.slug ?? parts[parts.length - 2];
    const theme = mod.frontmatter.theme ?? parts[parts.length - 3];
    return { theme, slug, frontmatter: mod.frontmatter, Content: mod.Content };
  });
}

export const interactiveDeepDives: DeepDiveCard[] = [
  {
    title: "The patients India doesn't count",
    theme: 'systems',
    slug: 'patients-india-doesnt-count',
    date: '14-12-2026',
    readingTime: '10 min · 13 exhibits',
    summary:
      'Britain counted about 22,000 trips to India for medical treatment in 2024. India counted 785 medical visas for UK nationals. Why the counts differ.',
    status: 'live',
    href: '/deep-dives/systems/patients-india-doesnt-count',
    interactive: true,
  },
  {
    title: 'Who profits from public science?',
    theme: 'systems',
    slug: 'who-profits-from-public-science',
    date: '09-12-2026',
    readingTime: '10 min · 10 exhibits',
    summary:
      'Public money and unpaid academic labour feed a publishing system whose largest firms keep up to 41% of revenue: $3.7 billion in adjusted profit on $10.2 billion of revenue in their latest year.',
    status: 'live',
    href: '/deep-dives/systems/who-profits-from-public-science',
    interactive: true,
  },
];

/** Every Deep-Dive card for a theme hub, newest first (dates are DD-MM-YYYY). */
export function getDeepDivesByTheme(theme: string): DeepDiveCard[] {
  const essays: DeepDiveCard[] = getMdxDeepDives()
    .filter((d) => d.theme === theme && d.frontmatter.status !== 'draft' && d.frontmatter.published !== false)
    .map((d) => ({
      title: d.frontmatter.title,
      theme: d.theme,
      slug: d.slug,
      date: d.frontmatter.date,
      readingTime: d.frontmatter.readingTime,
      summary: d.frontmatter.summary ?? '',
      status: d.frontmatter.status ?? 'live',
      href: `/deep-dives/${d.theme}/${d.slug}`,
      interactive: false,
    }));
  const key = (date: string) => date.split('-').reverse().join('');
  return [...interactiveDeepDives.filter((d) => d.theme === theme), ...essays].sort((a, b) =>
    key(b.date).localeCompare(key(a.date)),
  );
}

/** Every published Deep-Dive across all themes, newest first. */
export function getAllDeepDives(): DeepDiveCard[] {
  const themes = [...new Set([...interactiveDeepDives.map((d) => d.theme), ...getMdxDeepDives().map((d) => d.theme)])];
  const key = (date: string) => date.split('-').reverse().join('');
  return themes.flatMap((t) => getDeepDivesByTheme(t)).sort((a, b) => key(b.date).localeCompare(key(a.date)));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "09-12-2026" (DD-MM-YYYY, as stored) → "9 Dec 2026", which reads the same everywhere. */
export function formatDate(date?: string): string {
  if (!date) return '';
  const [d, m, y] = date.split(' ')[0].split('-');
  const month = MONTHS[Number(m) - 1];
  return month ? `${Number(d)} ${month} ${y}` : date;
}

/**
 * Places the byline in an interactive deep-dive's hero, under the standfirst (`.lead`), as newsrooms do.
 * The build's HTML is not edited: the byline is inserted when the page is rendered. It carries
 * data-noexport so the hero PNG stays as built. Returns placed: false if the hero has no standfirst,
 * so the page can fall back to a byline above the deep-dive.
 */
export function withHeroByline(html: string, date: string): { html: string; placed: boolean } {
  const [d, m, y] = date.split(' ')[0].split('-');
  const byline =
    `<p class="dd-hero-byline" data-noexport>By <a href="/card/">Sougat Chakraborty</a>, founder and curator` +
    ` <span aria-hidden="true">·</span> <span class="nw">Published <time datetime="${y}-${m}-${d}">${formatDate(date)}</time></span></p>`;
  const out = html.replace(/(<section class="hero"[\s\S]*?<p class="lead">[\s\S]*?<\/p>)/, `$1\n        ${byline}`);
  return { html: out, placed: out !== html };
}
