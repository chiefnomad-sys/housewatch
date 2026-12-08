// Runs after every successful Netlify deploy. On a production deploy it reads the
// live story list, finds stories that haven't been emailed yet, and sends them as
// Housewatch Daily. So "publish" = the story goes live, then the email goes out.
//
// HOUSEWATCH_DAILY_MODE decides what happens:
//   off  (default) only records which stories are live, sends nothing
//   test sends the new stories (or the newest story if none) to HOUSEWATCH_DAILY_TEST_TO only
//   live sends new stories to every Housewatch Daily subscriber; if Resend refuses,
//        the editor gets an email saying why and the story tries again next deploy
// The first run ever only records what's already live, so old stories never go out.
import { getStore, connectLambda } from '@netlify/blobs';
import { env, resend, buildEmail } from '../lib/daily.mjs';

const SITE = 'https://housewatch.news';
const FRESH_DAYS = 3; // an edit to an older story never triggers an email

export const handler = async (event) => {
  connectLambda(event);
  const deploy = JSON.parse(event.body || '{}').payload ?? {};
  if (deploy.context !== 'production') return done(`skip: ${deploy.context ?? 'unknown'} deploy`);

  const mode = env('HOUSEWATCH_DAILY_MODE', 'off').toLowerCase();
  const res = await fetch(`${SITE}/daily.json?deploy=${encodeURIComponent(deploy.id ?? Date.now())}`, {
    headers: { 'Cache-Control': 'no-cache' },
  });
  if (!res.ok) return done(`could not read story list: ${res.status}`);
  const { stories } = await res.json();

  const store = getStore('housewatch-daily');
  const seen = await store.get('sent', { type: 'json' });
  const all = stories.map((s) => s.slug);
  if (!seen) {
    await store.setJSON('sent', all);
    return done(`first run: recorded ${all.length} live stories, sent nothing`);
  }

  const cutoff = Date.now() - FRESH_DAYS * 86400000;
  const fresh = stories.filter((s) => !seen.includes(s.slug) && Date.parse(s.date) >= cutoff);
  const remember = () => store.setJSON('sent', [...new Set([...seen, ...all])]);

  if (mode === 'test') {
    const to = env('HOUSEWATCH_DAILY_TEST_TO');
    if (!to) return done('test mode but HOUSEWATCH_DAILY_TEST_TO is empty; sent nothing');
    const picks = fresh.length ? fresh : stories.slice(0, 1);
    const { subject, html, text } = buildEmail(picks, { unsubscribe: false, more: moreFor(stories, picks) });
    await resend('/emails', { from: from(), to: [to], subject: `[Test] ${subject}`, html, text, ...replyTo() });
    await remember();
    return done(`test: sent ${picks.map((s) => s.slug).join(', ')} to the test address only`);
  }

  if (!fresh.length) {
    await remember();
    return done('no new stories');
  }

  if (mode !== 'live') {
    await remember();
    return done(`off: would have sent ${fresh.map((s) => s.slug).join(', ')}`);
  }

  const segment = env('HOUSEWATCH_DAILY_SEGMENT');
  if (!env('RESEND_API_KEY') || !segment) return done('live mode but RESEND_API_KEY or HOUSEWATCH_DAILY_SEGMENT is missing; sent nothing');

  // Record first, so a retry or a second deploy can never send the same story twice.
  await remember();
  const slugs = fresh.map((s) => s.slug).join(', ');
  const { subject, html, text } = buildEmail(fresh, { more: moreFor(stories, fresh) });
  let out;
  try {
    out = await resend('/broadcasts', {
      segment_id: segment,
      from: from(),
      subject,
      html,
      text,
      name: `Housewatch Daily: ${slugs}`,
      send: true,
      ...replyTo(),
    });
  } catch (e) {
    // Resend refused it, so nothing went out. Un-record these stories so the next
    // production deploy (still inside FRESH_DAYS) tries again, and tell the editor why.
    await store.setJSON('sent', [...new Set([...seen, ...all])].filter((slug) => !fresh.some((s) => s.slug === slug)));
    await alert(subject, slugs, e.message);
    return done(`live: broadcast FAILED for ${slugs}: ${e.message}`);
  }
  return done(`live: broadcast ${out.id} for ${slugs}`);
};

// A failed send is otherwise silent, so email the editor what Resend said.
async function alert(subject, slugs, why) {
  const to = env('HOUSEWATCH_DAILY_ALERT_TO', 'editor@housewatch.news');
  const body = [
    `Housewatch Daily did not go out for: ${subject} (${slugs}).`,
    '',
    `Resend said: ${why}`,
    '',
    'Nothing was sent to subscribers. The story will try again on the next live deploy within 3 days of its date.',
  ].join('\n');
  try {
    await resend('/emails', { from: from(), to: [to], subject: `Housewatch Daily did not send: ${subject}`, text: body });
  } catch (e) {
    console.error('[housewatch-daily] alert not sent either', e.message);
  }
}

const from = () => env('HOUSEWATCH_DAILY_FROM', 'Housewatch Daily <daily@housewatch.news>');
const replyTo = () => ({ reply_to: env('HOUSEWATCH_DAILY_REPLY_TO', 'editor@housewatch.news') });
// Up to three recent stories that aren't in this issue, for the "Recently on Housewatch" list.
const moreFor = (stories, picks) => stories.filter((s) => !picks.some((p) => p.slug === s.slug)).slice(0, 3);
function done(msg) {
  console.log(`[housewatch-daily] ${msg}`);
  return { statusCode: 200, body: msg };
}
