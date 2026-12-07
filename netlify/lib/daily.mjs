// Shared bits for the Housewatch Daily functions. Settings live in Netlify's
// environment variables, never in this repo:
//   RESEND_API_KEY             Resend API key (Kurt enters it in Netlify himself)
//   HOUSEWATCH_DAILY_SEGMENT   Resend segment id for Housewatch Daily subscribers
//   HOUSEWATCH_DAILY_MODE      off (default) | test | live
//   HOUSEWATCH_DAILY_TEST_TO   the one address test mode sends to
//   HOUSEWATCH_DAILY_FROM      optional, default "Housewatch Daily <daily@housewatch.news>"
//   HOUSEWATCH_DAILY_REPLY_TO  optional, default editor@housewatch.news

export const env = (k, d = '') => (process.env[k] ?? d).trim();

export async function resend(path, body, method = 'POST') {
  const res = await fetch(`https://api.resend.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Resend ${path} ${res.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}

const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Housewatch look, in email-safe form: black band, red hazard stripe, condensed caps
// for labels and heads (Oswald where the client loads it), Georgia for reading text.
const SITE = 'https://housewatch.news';
const ADDRESS = 'Housewatch, PO Box 329, Wilton, CT 06897';
const C = { ink: '#0b0b0b', paper: '#ffffff', card: '#f3f3f2', text: '#111111', mute: '#5c5c5c', rule: '#e1e1e1', red: '#c8102e', band: '#0b0b0b', bandMute: '#a3a3a3', redHot: '#e4312b' };
const HEAD = "Oswald, 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif";
const WORD = "Anton, Impact, 'Arial Narrow Bold', 'Arial Black', sans-serif";
const TEXT = "Georgia, 'Times New Roman', serif";
const BEATS = { Paycheck: 'paycheck', Health: 'health', 'The Job': 'the-job', Gear: 'gear' };

const kicker = (t, color = C.red) =>
  `<p style="margin:0 0 10px;font-family:${HEAD};font-weight:600;font-size:13px;line-height:1;letter-spacing:.14em;text-transform:uppercase;color:${color}">${esc(t)}</p>`;

const button = (href, label) => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px"><tr>
    <td bgcolor="${C.red}" style="background:${C.red}">
      <a href="${esc(href)}" style="display:inline-block;padding:14px 22px;font-family:${HEAD};font-weight:600;font-size:14px;line-height:1;letter-spacing:.1em;text-transform:uppercase;color:#ffffff;text-decoration:none">${esc(label)}</a>
    </td>
  </tr></table>`;

function shortBox(lines) {
  if (!lines?.length) return '';
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;border:2px solid ${C.ink};background:${C.card}">
    <tr><td height="6" style="height:6px;font-size:0;line-height:0;background:${C.red}">&nbsp;</td></tr>
    <tr><td style="padding:14px 16px 6px">
      <p style="margin:0 0 10px;font-family:${HEAD};font-weight:600;font-size:13px;line-height:1;letter-spacing:.14em;text-transform:uppercase;color:${C.text}">The short version</p>
      ${lines
        .map(
          (l) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px"><tr>
        <td valign="top" style="padding:7px 10px 0 0"><div style="width:9px;height:9px;background:${C.red};font-size:0;line-height:0">&nbsp;</div></td>
        <td valign="top" style="font-family:${HEAD};font-size:16px;line-height:1.35;color:${C.text}">${esc(l)}</td>
      </tr></table>`
        )
        .join('')}
    </td></tr>
  </table>`;
}

function leadBlock(s) {
  return `
  <tr><td style="padding:30px 32px 6px">
    ${kicker(s.beat)}
    <h1 style="margin:0;font-family:${HEAD};font-weight:600;font-size:30px;line-height:1.12;color:${C.text}"><a href="${esc(s.url)}" style="color:${C.text};text-decoration:none">${esc(s.title)}</a></h1>
    <p style="margin:14px 0 0;font-family:${TEXT};font-size:18px;line-height:1.5;color:#333333">${esc(s.dek)}</p>
    ${shortBox(s.short)}
    ${button(s.url, 'Read the story')}
  </td></tr>`;
}

function alsoBlock(s) {
  return `
  <tr><td style="padding:26px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:3px solid ${C.ink};padding-top:18px">
      ${kicker(s.beat)}
      <h2 style="margin:0;font-family:${HEAD};font-weight:600;font-size:22px;line-height:1.15;color:${C.text}"><a href="${esc(s.url)}" style="color:${C.text};text-decoration:none">${esc(s.title)}</a></h2>
      <p style="margin:10px 0 0;font-family:${TEXT};font-size:17px;line-height:1.5;color:#333333">${esc(s.dek)}</p>
      <p style="margin:12px 0 0;font-family:${HEAD};font-weight:600;font-size:13px;letter-spacing:.1em;text-transform:uppercase"><a href="${esc(s.url)}" style="color:${C.red};text-decoration:none">Read the story &rarr;</a></p>
    </td></tr></table>
  </td></tr>`;
}

function moreBlock(more) {
  if (!more?.length) return '';
  return `
  <tr><td style="padding:34px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${C.rule};padding-top:18px">
      ${kicker('Recently on Housewatch', C.text)}
      ${more
        .map(
          (s) => `<p style="margin:0 0 12px;font-family:${HEAD};font-size:16px;line-height:1.35"><span style="font-weight:600;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${C.red}">${esc(s.beat)}</span><br><a href="${esc(s.url)}" style="color:${C.text};text-decoration:none">${esc(s.title)}</a></p>`
        )
        .join('')}
    </td></tr></table>
  </td></tr>`;
}

const dateLine = (d = new Date()) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'America/New_York' }).format(d);

export function buildEmail(stories, { unsubscribe = true, more = [] } = {}) {
  const [lead, ...rest] = stories;
  const subject = lead.title;
  const beats = Object.entries(BEATS)
    .map(([n, slug]) => `<a href="${SITE}/${slug}/" style="color:#f2f2f2;text-decoration:none">${n}</a>`)
    .join('<span style="color:#555555">&nbsp;&nbsp;/&nbsp;&nbsp;</span>');
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Oswald:wght@400;600&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:#e9e9e7">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(lead.dek)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#e9e9e7"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:${C.paper}">
  <tr><td bgcolor="${C.red}" style="background:${C.red};height:6px;font-size:6px;line-height:6px">&nbsp;</td></tr>
  <tr><td bgcolor="${C.band}" style="background:${C.band};padding:24px 32px 22px">
    <a href="${SITE}" style="text-decoration:none;font-family:${WORD};font-size:44px;line-height:1;letter-spacing:.01em;text-transform:uppercase"><span style="color:#ffffff">Housewatch</span> <span style="color:${C.redHot}">Daily</span></a>
    <p style="margin:10px 0 0;font-family:${HEAD};font-size:12px;line-height:1;letter-spacing:.16em;text-transform:uppercase;color:${C.bandMute}">News for the rank and file</p>
  </td></tr>
  <tr><td style="padding:14px 32px;border-bottom:1px solid ${C.rule};font-family:${HEAD};font-size:12px;line-height:1;letter-spacing:.12em;text-transform:uppercase;color:${C.mute}">${esc(dateLine())}</td></tr>
  ${leadBlock(lead)}
  ${rest.map(alsoBlock).join('')}
  ${moreBlock(more)}
  <tr><td style="padding:34px 32px 30px">
    <p style="margin:0;font-family:${TEXT};font-size:15px;line-height:1.5;color:${C.mute}">Got a tip, a correction or a story from your house? Reply to this email or write <a href="mailto:editor@housewatch.news" style="color:${C.text}">editor@housewatch.news</a>.</p>
  </td></tr>
  <tr><td bgcolor="${C.band}" style="background:${C.band};padding:24px 32px 26px">
    <p style="margin:0 0 14px;font-family:${HEAD};font-weight:600;font-size:13px;line-height:1;letter-spacing:.14em;text-transform:uppercase">${beats}</p>
    <p style="margin:0 0 8px;font-family:${TEXT};font-size:14px;line-height:1.5;color:${C.bandMute}">Forwarded this? <a href="${SITE}/#daily" style="color:#f2f2f2">Get Housewatch Daily</a>, free every weekday morning.</p>
    <p style="margin:0;font-family:${TEXT};font-size:14px;line-height:1.5;color:${C.bandMute}">You signed up at <a href="${SITE}" style="color:${C.bandMute}">housewatch.news</a>. ${
      unsubscribe
        ? `<a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color:${C.bandMute}">Unsubscribe</a>.`
        : '(Test send: real issues have an unsubscribe link here.)'
    }</p>
    <p style="margin:8px 0 0;font-family:${TEXT};font-size:13px;line-height:1.5;color:${C.bandMute}">${ADDRESS}</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = [
    `HOUSEWATCH DAILY, ${dateLine()}`,
    '',
    ...stories.flatMap((s, i) => [
      s.beat.toUpperCase(),
      s.title,
      s.dek,
      ...(i === 0 && s.short?.length ? ['', 'The short version:', ...s.short.map((l) => `- ${l}`)] : []),
      `Read the story: ${s.url}`,
      '',
    ]),
    ...(more.length ? ['RECENTLY ON HOUSEWATCH', ...more.map((s) => `${s.title}: ${s.url}`), ''] : []),
    'Tips and corrections: editor@housewatch.news',
    `Forwarded this? Get Housewatch Daily: ${SITE}/#daily`,
    unsubscribe ? 'Unsubscribe: {{{RESEND_UNSUBSCRIBE_URL}}}' : '(Test send)',
    ADDRESS,
  ].join('\n');
  return { subject, html, text };
}
