import { getStories, storyUrl } from '../lib/content';
import { SITE } from '../site';

// Story list read by netlify/functions/deploy-succeeded.mjs to send Housewatch Daily.
export async function GET() {
  const stories = await getStories();
  const items = stories.map((s) => ({
    slug: s.id,
    title: s.data.title,
    dek: s.data.dek,
    date: s.data.date.toISOString().slice(0, 10),
    beat: s.data.beats[0],
    short: s.data.short,
    url: new URL(storyUrl(s), SITE.url).toString(),
  }));
  return new Response(JSON.stringify({ stories: items }), { headers: { 'Content-Type': 'application/json' } });
}
