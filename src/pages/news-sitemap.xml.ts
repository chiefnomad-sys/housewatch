// Google News sitemap: only stories from the last two days, as Google asks.
// The site rebuilds whenever a story is published, so this list refreshes with it.
import { getStories, storyUrl } from '../lib/content';
import { publishedAt, publishedIso } from '../lib/published';
import { SITE } from '../site';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export async function GET() {
  const cutoff = Date.now() - 2 * 24 * 60 * 60 * 1000;
  const recent = (await getStories()).filter((s) => (publishedAt(s.id, s.data.date) ?? s.data.date).getTime() >= cutoff);
  const urls = recent.map((s) => `  <url>
    <loc>${new URL(storyUrl(s), SITE.url).href}</loc>
    <news:news>
      <news:publication><news:name>${SITE.name}</news:name><news:language>en</news:language></news:publication>
      <news:publication_date>${publishedIso(s.id, s.data.date)}</news:publication_date>
      <news:title>${esc(s.data.title)}</news:title>
    </news:news>
  </url>`).join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
