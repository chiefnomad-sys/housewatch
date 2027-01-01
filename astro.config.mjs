import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';
import netlify from '@astrojs/netlify';
import keystatic from '@keystatic/astro';
import { readdirSync, readFileSync } from 'node:fs';

// Pages are prerendered (static). Only the Keystatic admin at /keystatic and its
// /api/keystatic routes run on demand, as Netlify functions.
// PREVIEW_FILES=1 builds a plain static copy with page.html files, used only for
// sharing a preview outside Netlify.
const previewFiles = process.env.PREVIEW_FILES === '1';

// Last-changed dates for the sitemap, read from each story's front matter: the story's
// date, or its latest correction if later. The homepage and beat pages take the date of
// their newest story. Drafts are left out, as they are on the site.
const BEAT_SLUGS = { Paycheck: 'paycheck', Health: 'health', 'The Job': 'the-job', Gear: 'gear' };
function lastChanged() {
  const dir = new URL('./src/content/articles/', import.meta.url);
  const out = new Map();
  const bump = (path, day) => { if (!out.has(path) || out.get(path) < day) out.set(path, day); };
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const fm = readFileSync(new URL(file, dir), 'utf8').split(/^---\s*$/m)[1] ?? '';
    if (/^draft:\s*true\s*$/m.test(fm)) continue;
    const date = fm.match(/^date:\s*["']?(\d{4}-\d{2}-\d{2})/m)?.[1];
    if (!date) continue;
    const block = (key) => fm.match(new RegExp(`^${key}:\\s*\\n((?:[ \\t]+.*\\n?|-.*\\n?)*)`, 'm'))?.[1] ?? '';
    const fixes = [...block('corrections').matchAll(/date:\s*["']?(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]);
    const day = [date, ...fixes].sort().at(-1);
    bump(`/stories/${file.replace(/\.md$/, '')}/`, day);
    bump('/', date);
    for (const b of [...block('beats').matchAll(/^\s*-\s*["']?([^"'\n]+?)["']?\s*$/gm)].map((m) => m[1])) {
      if (BEAT_SLUGS[b]) bump(`/${BEAT_SLUGS[b]}/`, date);
    }
  }
  return out;
}
const changed = lastChanged();

export default defineConfig({
  site: 'https://housewatch.news',
  trailingSlash: 'ignore',
  ...(previewFiles
    ? { build: { format: 'file' } }
    : { adapter: netlify({ devFeatures: { edgeFunctions: false } }) }),
  integrations: [
    react(),
    ...(previewFiles ? [] : [keystatic()]),
    sitemap({
      filter: (page) => {
        if (page.includes('/keystatic') || page.includes('/thanks') || page.includes('/offline')) return false;
        // A beat with no stories yet is an empty page (it says noindex), so leave it out.
        const path = new URL(page).pathname;
        return !Object.values(BEAT_SLUGS).some((slug) => path === `/${slug}/`) || changed.has(path);
      },
      serialize(item) {
        const day = changed.get(new URL(item.url).pathname);
        return day ? { ...item, lastmod: day } : item;
      },
    }),
  ],
});
