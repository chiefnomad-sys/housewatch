// The record of when each story went live, read back by the next build (see lib/published.ts).
import { getStories } from '../lib/content';
import { publishedRecord } from '../lib/published';

export async function GET() {
  const record = publishedRecord(await getStories());
  return new Response(JSON.stringify(record, null, 2) + '\n', { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
