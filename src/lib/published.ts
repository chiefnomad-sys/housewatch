// When each story went live, to the minute. Google News asks for a visible date and
// time on every story, and for the same time in the structured data and news sitemap.
//
// How it works:
// - The live site publishes its record of these times at /published-times.json.
// - Each build reads that record, plus src/data/published-times.json, which holds the
//   times for stories that went live before this was added (when each reached main).
// - A story with no recorded time that is dated today (New York time) is going live in
//   this build, so it gets the build's time, and the new record goes live with the site
//   for the next build to read.
// - A story with no time and an older date keeps its date alone. Nothing is made up.
import seed from '../data/published-times.json';

const RECORD_URL = 'https://housewatch.news/published-times.json';
const TZ = 'America/New_York';

// Every page of one build shares the same clock and the same read of the live record.
const shared = globalThis as typeof globalThis & { __hwBuildTime?: Date; __hwLiveTimes?: Promise<Record<string, string>> };
const buildTime = (shared.__hwBuildTime ??= new Date());

async function readLiveRecord(): Promise<Record<string, string>> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(RECORD_URL, { signal: AbortSignal.timeout(8000) });
      if (res.status === 404) return {}; // the first deploy with this record
      if (!res.ok) throw new Error(`answer ${res.status}`);
      const data = await res.json();
      return data && typeof data === 'object' ? data : {};
    } catch (err) {
      if (attempt === 3) console.warn(`[published times] could not read the live record (${(err as Error).message}); using the saved times only.`);
    }
  }
  return {};
}
const live = await (shared.__hwLiveTimes ??= readLiveRecord());
const recorded: Record<string, string> = { ...(seed as Record<string, string>), ...live };

const nyDay = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TZ }); // YYYY-MM-DD
const storyDay = (date: Date) => date.toISOString().slice(0, 10); // story dates are whole days

/** When the story went live, or null when only its day is known. */
export function publishedAt(slug: string, date: Date): Date | null {
  const day = storyDay(date);
  const saved = recorded[slug] ? new Date(recorded[slug]) : null;
  // A saved time only counts if it falls on the story's own date (the date can be edited later).
  if (saved && !Number.isNaN(saved.getTime()) && nyDay(saved) === day) return saved;
  if (!saved && nyDay(buildTime) === day) return buildTime;
  return null;
}

/** The value for datePublished, article:published_time and the news sitemap. */
export const publishedIso = (slug: string, date: Date) => publishedAt(slug, date)?.toISOString() ?? storyDay(date);

/** "7:41 AM ET", or an empty string when only the day is known. */
export function publishedClock(slug: string, date: Date) {
  const t = publishedAt(slug, date);
  return t ? `${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ })} ET` : '';
}

/** The record the live site publishes, for the next build to read. */
export function publishedRecord(stories: { id: string; data: { date: Date } }[]) {
  const out: Record<string, string> = { ...recorded };
  for (const s of stories) {
    const t = publishedAt(s.id, s.data.date);
    if (t && !out[s.id]) out[s.id] = t.toISOString();
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}
