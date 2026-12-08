// Runs after every verified Netlify Forms submission. A Housewatch Daily signup is
// copied into the Resend segment the emails go to, with the optional role and
// department saved on the contact, and gets the welcome email. Netlify keeps its own copy of every answer under
// Forms > daily either way, so nothing is lost if Resend isn't set up yet.
import { env, resend, buildWelcome } from '../lib/daily.mjs';

const ROLES = new Set([
  'Firefighter',
  'Firefighter/EMT or Paramedic',
  'Driver/Engineer',
  'Lieutenant',
  'Captain',
  'Battalion Chief or above',
  'Retired',
  'Family or supporter',
  'Other',
]);

// Resend only stores a property whose key already exists, so make sure ours do.
// "Already exists" errors are fine; this runs once per warm function.
let propsReady = false;
async function ensureProps() {
  if (propsReady) return;
  for (const key of ['role', 'department']) {
    try {
      await resend('/contact-properties', { key, type: 'string' });
    } catch {
      /* already there */
    }
  }
  propsReady = true;
}

const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export const handler = async (event) => {
  const p = JSON.parse(event.body || '{}').payload ?? {};
  if (p.form_name !== 'daily') return ok('not a daily signup');
  const d = p.data ?? {};
  const email = String(d.email ?? p.email ?? '').trim().toLowerCase();
  const segment = env('HOUSEWATCH_DAILY_SEGMENT');
  if (!email) return ok('no email');
  if (!env('RESEND_API_KEY') || !segment) return ok('Resend not set up yet; kept in Netlify Forms only');

  const properties = {};
  const role = clean(d.role, 60);
  const department = clean(d.department, 120);
  if (ROLES.has(role)) properties.role = role;
  if (department) properties.department = department;
  const hasProps = Object.keys(properties).length > 0;
  if (hasProps) await ensureProps();

  const base = { email, unsubscribed: false, segments: [{ id: segment }] };
  try {
    await resend('/contacts', hasProps ? { ...base, properties } : base);
    return ok(`${hasProps ? 'added with answers' : 'added'}${await welcome(email)}`);
  } catch (e) {
    // Most likely an existing contact (or, rarely, a property Resend wouldn't take).
    // Never lose the signup: put them in the segment, then save the answers if we can.
    const id = encodeURIComponent(email);
    if (hasProps) {
      try {
        await resend('/contacts', base);
        await saveAnswers(id, properties);
        return ok(`added${await welcome(email)}`);
      } catch {
        /* existing contact */
      }
    }
    try {
      await resend(`/contacts/${id}/segments/${encodeURIComponent(segment)}`, {});
    } catch (e2) {
      console.error('[housewatch-daily] signup not copied to Resend', e.message, e2.message);
      return ok('kept in Netlify Forms only');
    }
    // They signed up again on purpose, so count them as subscribed.
    await saveAnswers(id, { ...(hasProps ? { properties } : {}) }, true);
    return ok(`existing contact added to segment${await welcome(email)}`);
  }
};

// The welcome only goes once the signup is safely in the segment. A failed welcome
// never loses the signup.
async function welcome(email) {
  const { subject, html, text, unsubscribe } = buildWelcome(email);
  try {
    await resend('/emails', {
      from: env('HOUSEWATCH_DAILY_FROM', 'Housewatch Daily <daily@housewatch.news>'),
      to: [email],
      subject,
      html,
      text,
      reply_to: env('HOUSEWATCH_DAILY_REPLY_TO', 'editor@housewatch.news'),
      headers: { 'List-Unsubscribe': `<${unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    });
    return ', welcome sent';
  } catch (e) {
    console.error('[housewatch-daily] welcome not sent', e.message);
    return ', welcome NOT sent';
  }
}

async function saveAnswers(id, propsOrBody, resubscribe = false) {
  const body = resubscribe ? { unsubscribed: false, ...propsOrBody } : { properties: propsOrBody };
  try {
    await resend(`/contacts/${id}`, body, 'PATCH');
  } catch (e) {
    console.error('[housewatch-daily] answers not saved in Resend (still in Netlify Forms)', e.message);
  }
}

function ok(msg) {
  console.log(`[housewatch-daily] signup: ${msg}`);
  return { statusCode: 200, body: msg };
}
