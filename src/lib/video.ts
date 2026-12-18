// Turns a paragraph that holds nothing but a YouTube link into an embedded player,
// with a plain "Watch on YouTube" link under it. Write the link on its own line in
// the story, for example:
//   https://www.youtube.com/watch?v=VIDEO_ID
// Uses youtube-nocookie.com, so YouTube sets no cookies until the reader presses play.

const ID = /^[A-Za-z0-9_-]{11}$/;

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&#x26;/g, '&').trim();

function videoId(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(decode(raw));
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m)\./, '');
  let id: string | null = null;
  if (host === 'youtube.com' && u.pathname === '/watch') id = u.searchParams.get('v');
  else if (host === 'youtube.com' && /^\/(shorts|embed)\//.test(u.pathname)) id = u.pathname.split('/')[2];
  else if (host === 'youtu.be') id = u.pathname.slice(1);
  return id && ID.test(id) ? id : null;
}

function player(id: string) {
  return (
    `<figure class="video"><div class="frame"><iframe src="https://www.youtube-nocookie.com/embed/${id}" ` +
    `title="YouTube video player" loading="lazy" ` +
    `allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ` +
    `referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>` +
    `<figcaption><a href="https://www.youtube.com/watch?v=${id}" rel="noopener">Watch on YouTube</a></figcaption></figure>`
  );
}

// A <p> holding only a bare address, or only a link whose text is its own address.
const LONE = /<p>\s*(?:<a href="([^"]+)"[^>]*>([^<]+)<\/a>|(https?:\/\/[^\s<]+))\s*<\/p>/g;

export function embedVideos(html: string): string {
  return html.replace(LONE, (whole, href?: string, label?: string, bare?: string) => {
    if (href && decode(href) !== decode(label ?? '')) return whole;
    const id = videoId(href ?? bare ?? '');
    return id ? player(id) : whole;
  });
}
