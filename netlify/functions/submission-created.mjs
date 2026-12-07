// Runs after every verified Netlify Forms submission. A Housewatch Daily signup is
// copied into the Resend segment the emails go to. Netlify keeps its own copy under
// Forms > daily either way, so nothing is lost if Resend isn't set up yet.
import { env, resend } from '../lib/daily.mjs';

export const handler = async (event) => {
  const p = JSON.parse(event.body || '{}').payload ?? {};
  if (p.form_name !== 'daily') return ok('not a daily signup');
  const email = String(p.data?.email ?? p.email ?? '').trim().toLowerCase();
  const segment = env('HOUSEWATCH_DAILY_SEGMENT');
  if (!email) return ok('no email');
  if (!env('RESEND_API_KEY') || !segment) return ok('Resend not set up yet; kept in Netlify Forms only');
  try {
    await resend('/contacts', { email, unsubscribed: false, segments: [{ id: segment }] });
    return ok('added');
  } catch (e) {
    // Already a contact: make sure they're in the segment.
    try {
      await resend(`/contacts/${encodeURIComponent(email)}/segments/${encodeURIComponent(segment)}`, {});
      return ok('existing contact added to segment');
    } catch (e2) {
      console.error('[housewatch-daily] signup not copied to Resend', e.message, e2.message);
      return ok('kept in Netlify Forms only');
    }
  }
};

function ok(msg) {
  console.log(`[housewatch-daily] signup: ${msg}`);
  return { statusCode: 200, body: msg };
}
