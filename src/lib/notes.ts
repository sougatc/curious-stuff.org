/**
 * Notes: launches, updates and how things are made.
 * Each note is content/notes/<slug>/index.mdx, rendered by src/pages/notes/[slug].astro with NoteLayout.
 * A note can point to what it is about (a tool's overview page, a deep-dive) with `about`.
 */
import { formatDate } from './deep-dives';

export type NoteType = 'Launch' | 'Behind the build' | 'Update' | 'Method' | 'Milestone';
export const NOTE_TYPES: NoteType[] = ['Launch', 'Behind the build', 'Update', 'Method', 'Milestone'];

export interface NoteFrontmatter {
  title: string;
  slug?: string;
  type: NoteType;
  /** DD-MM-YYYY */
  date: string;
  updated?: string;
  summary: string;
  readingTime?: string;
  /** Share image under public/ (1200×630). */
  image?: string;
  imageAlt?: string;
  /** Small picture on the Notes index card (under public/). */
  cover?: string;
  /** What the note is about: shown as links at the top of the note. */
  about?: { label: string; href: string }[];
  /** Sections for the reading-progress constellation: [id, label]. */
  sections?: [string, string][];
  /** Corrections, newest last: [DD-MM-YYYY, what was corrected]. Shown at the foot of the note; never silent. */
  corrections?: [string, string][];
  status?: 'live' | 'draft';
  published?: boolean;
}

interface MdxModule {
  frontmatter: NoteFrontmatter;
  Content: (props?: Record<string, unknown>) => unknown;
}

const modules = import.meta.glob<MdxModule>('../../content/notes/*/index.mdx', { eager: true });

const toTime = (d: string) => {
  const [dd, mm, yy] = d.split(' ')[0].split('-').map(Number);
  return Date.UTC(yy, mm - 1, dd);
};

/** Every note that has a page, newest first (by `updated` when a living note sets it, otherwise `date`). Drafts and `published: false` keep their content but get no page. */
export function getNotes() {
  return Object.entries(modules)
    .map(([path, mod]) => {
      const parts = path.split('/');
      const slug = mod.frontmatter.slug ?? parts[parts.length - 2];
      return { slug, href: `/notes/${slug}/`, frontmatter: mod.frontmatter, Content: mod.Content };
    })
    .filter((n) => n.frontmatter.published !== false && n.frontmatter.status !== 'draft')
    .sort((a, b) => toTime(b.frontmatter.updated ?? b.frontmatter.date) - toTime(a.frontmatter.updated ?? a.frontmatter.date));
}

export { formatDate };
