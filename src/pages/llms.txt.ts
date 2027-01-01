// A plain-text guide to the site for AI assistants and answer engines (the llms.txt
// convention): what Housewatch is, how it reports, and every story with its summary.
// It rebuilds with the site, so new stories appear as soon as they go live.
import { getStories, storyUrl, mainBeat, formatDate } from '../lib/content';
import { BEATS, SITE } from '../site';

export async function GET() {
  const stories = await getStories();
  const abs = (path: string) => new URL(path, SITE.url).href;
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.description}`,
    '',
    'Housewatch covers the fire service for the people on the rig: career, volunteer, paid-on-call and wildland firefighters. It reports from public records and published sources, such as contracts, budgets, bills, court filings, studies and other outlets\' reporting. It does not run its own interviews. Every quote comes from a named public source, and every story lists its sources at the bottom. Mistakes are fixed and noted on the story.',
    '',
    '## Sections',
    '',
    ...BEATS.map((b) => `- [${b.name}](${abs(`/${b.slug}/`)}): ${b.about}`),
    '',
    '## About',
    '',
    `- [About Housewatch](${abs('/about/')}): who we are and how we report`,
    `- [Corrections policy](${abs('/corrections/')})`,
    `- [RSS feed](${abs('/rss.xml')})`,
    '',
    '## Stories',
    '',
    ...stories.map((s) => `- [${clean(s.data.title)}](${abs(storyUrl(s))}): ${clean(s.data.dek)} (${mainBeat(s)}, ${formatDate(s.data.date)})`),
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
