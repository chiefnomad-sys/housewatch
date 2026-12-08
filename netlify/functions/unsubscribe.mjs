// Unsubscribe link for the welcome email (broadcasts use Resend's own link).
// GET shows a page with one button, so mail scanners that open links can't
// unsubscribe anyone by accident. POST (the button, or a mail app's one-click
// unsubscribe) marks the contact unsubscribed in Resend.
import { resend, unsubscribeOk } from '../lib/daily.mjs';

const page = (title, body, form = '') => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${title} | Housewatch</title></head>
<body style="margin:0;background:#e9e9e7;font-family:Georgia,'Times New Roman',serif;color:#111">
<div style="max-width:520px;margin:40px auto;background:#fff">
<div style="height:6px;background:#c8102e"></div>
<div style="background:#0b0b0b;padding:20px 28px"><a href="https://housewatch.news" style="text-decoration:none;font:44px/1 Anton,Impact,'Arial Black',sans-serif;text-transform:uppercase"><span style="color:#fff">Housewatch</span> <span style="color:#e4312b">Daily</span></a></div>
<div style="padding:28px">
<h1 style="margin:0 0 14px;font:600 26px/1.15 Oswald,'Arial Narrow',Arial,sans-serif">${title}</h1>
<p style="margin:0 0 18px;font-size:17px;line-height:1.5;color:#333">${body}</p>${form}
</div></div></body></html>`;

const html = (statusCode, title, body, form) => ({
  statusCode,
  headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  body: page(title, body, form),
});

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const handler = async (event) => {
  const q = event.queryStringParameters ?? {};
  const email = String(q.e ?? '').trim().toLowerCase();
  const token = String(q.t ?? '');
  const bad = () =>
    html(400, "That link didn't work", `Write <a href="mailto:editor@housewatch.news">editor@housewatch.news</a> and we'll take you off the list by hand.`);
  if (!unsubscribeOk(email, token)) return bad();

  if (event.httpMethod === 'GET') {
    const action = `?e=${encodeURIComponent(email)}&t=${encodeURIComponent(token)}`;
    return html(
      200,
      'Unsubscribe from Housewatch Daily?',
      `This stops Housewatch Daily going to <strong>${esc(email)}</strong>.`,
      `<form method="POST" action="${esc(action)}"><button type="submit" style="background:#c8102e;color:#fff;border:0;padding:14px 22px;font:600 14px/1 Oswald,'Arial Narrow',Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;cursor:pointer">Unsubscribe</button></form>`
    );
  }
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method not allowed' };

  try {
    await resend(`/contacts/${encodeURIComponent(email)}`, { unsubscribed: true }, 'PATCH');
  } catch (e) {
    console.error('[housewatch-daily] unsubscribe failed', e.message);
    return bad();
  }
  console.log('[housewatch-daily] unsubscribed');
  return html(200, "You're off the list", `Housewatch Daily won't come to this address anymore. Changed your mind? <a href="https://housewatch.news/#daily">Sign up again</a> anytime.`);
};
