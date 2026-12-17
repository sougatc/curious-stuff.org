/**
 * RSS feed of every published Deep-Dive and Note: /rss.xml
 * Built at build time with no extra package. Linked from the essay "Stay updated" box and the footer.
 */
import site from '../../content/site.json';
import { getAllDeepDives } from '../lib/deep-dives';
import { getNotes } from '../lib/notes';

const SITE = 'https://curios-stuff.org';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rfc822 = (ddmmyyyy: string) => {
  const [d, m, y] = ddmmyyyy.split(' ')[0].split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 6, 30)).toUTCString(); // 12:00 IST
};

export function GET() {
  const toTime = (d: string) => new Date(rfc822(d)).getTime();
  const entries = [
    ...getAllDeepDives().map((d) => ({ title: d.title, href: d.href, date: d.date, summary: d.summary })),
    ...getNotes().map((n) => ({ title: n.frontmatter.title, href: n.href, date: n.frontmatter.date, summary: n.frontmatter.summary })),
  ].sort((a, b) => toTime(b.date) - toTime(a.date));
  const items = entries.map((d) => `
    <item>
      <title>${esc(d.title)}</title>
      <link>${SITE}${d.href}</link>
      <guid>${SITE}${d.href}</guid>
      <pubDate>${rfc822(d.date)}</pubDate>
      <description>${esc(d.summary)}</description>
    </item>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(site.siteTitle)}: deep-dives and notes</title>
    <link>${SITE}/deep-dives</link>
    <description>${esc(site.tagline)}</description>
    <language>en-in</language>${items}
  </channel>
</rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
