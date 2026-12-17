import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://curios-stuff.org',
  output: 'static',
  integrations: [mdx(), sitemap()],
  markdown: {
    // House style uses straight quotes (CLAUDE.md, Writing rules), so Markdown and MDX keep them as written.
    smartypants: false,
    shikiConfig: {
      theme: 'github-dark-high-contrast',
    },
  },
});
