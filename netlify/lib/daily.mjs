// Shared bits for the Housewatch Daily functions. Settings live in Netlify's
// environment variables, never in this repo:
//   RESEND_API_KEY             Resend API key (Kurt enters it in Netlify himself)
//   HOUSEWATCH_DAILY_SEGMENT   Resend segment id for Housewatch Daily subscribers
//   HOUSEWATCH_DAILY_MODE      off (default) | test | live
//   HOUSEWATCH_DAILY_TEST_TO   the one address test mode sends to
//   HOUSEWATCH_DAILY_FROM      optional, default "Housewatch Daily <daily@housewatch.news>"
//   HOUSEWATCH_DAILY_REPLY_TO  optional reply-to address

export const env = (k, d = '') => (process.env[k] ?? d).trim();

export async function resend(path, body) {
  const res = await fetch(`https://api.resend.com${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Resend ${path} ${res.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}

const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const F = "Georgia, 'Times New Roman', serif";

function storyBlock(s, lead) {
  const short = (s.short ?? []).length
    ? `<p style="margin:18px 0 6px;font:700 12px/1 Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#b3261e">The short version</p>
       <ul style="margin:0;padding-left:20px">${s.short.map((l) => `<li style="margin:0 0 8px">${esc(l)}</li>`).join('')}</ul>`
    : '';
  return `
  <tr><td style="padding:${lead ? '8px' : '28px'} 0 0">
    <p style="margin:0 0 8px;font:700 12px/1 Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#666">${esc(s.beat)}</p>
    <h2 style="margin:0 0 10px;font:700 ${lead ? 26 : 21}px/1.2 ${F}"><a href="${esc(s.url)}" style="color:#111;text-decoration:none">${esc(s.title)}</a></h2>
    <p style="margin:0;font:17px/1.5 ${F};color:#333">${esc(s.dek)}</p>
    ${lead ? short : ''}
    <p style="margin:18px 0 0"><a href="${esc(s.url)}" style="display:inline-block;background:#111;color:#fff;font:700 14px/1 Arial,sans-serif;padding:12px 18px;text-decoration:none;border-radius:3px">Read the story</a></p>
  </td></tr>`;
}

export function buildEmail(stories, { unsubscribe = true } = {}) {
  const [lead, ...rest] = stories;
  const subject = lead.title;
  const html = `<!doctype html><html><body style="margin:0;background:#f4f2ee">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;padding:28px;font:17px/1.5 ${F};color:#111">
  <tr><td style="padding:0 28px 14px;border-bottom:3px solid #111">
    <p style="margin:0;font:700 22px/1 ${F}">Housewatch <em>Daily</em></p>
    <p style="margin:6px 0 0;font:13px/1.3 Arial,sans-serif;color:#666">News for the rank and file</p>
  </td></tr>
  <tr><td style="padding:0 28px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${storyBlock(lead, true)}
    ${rest.map((s) => storyBlock(s, false)).join('')}
  </table></td></tr>
  <tr><td style="padding:18px 28px 0;border-top:1px solid #ddd;font:13px/1.5 Arial,sans-serif;color:#666">
    You signed up for Housewatch Daily at <a href="https://housewatch.news" style="color:#666">housewatch.news</a>.
    ${unsubscribe ? '<a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color:#666">Unsubscribe</a>.' : '(Test send: real issues carry an unsubscribe link here.)'}
  </td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    'HOUSEWATCH DAILY',
    '',
    ...stories.flatMap((s, i) => [s.title, s.dek, ...(i === 0 ? (s.short ?? []).map((l) => `- ${l}`) : []), `Read the story: ${s.url}`, '']),
    unsubscribe ? 'Unsubscribe: {{{RESEND_UNSUBSCRIBE_URL}}}' : '(Test send)',
  ].join('\n');
  return { subject, html, text };
}
