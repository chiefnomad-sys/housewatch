// Site-wide settings. LOOK is the starting look when a browser has no script; readers
// otherwise start on white too, until they pick with the switch at the top.
export const SITE = {
  name: 'Housewatch',
  url: 'https://housewatch.news',
  tagline: 'News for the rank and file',
  description: 'Independent news for the everyday firefighter: your paycheck, your health and the job.',
  look: 'white' as 'white' | 'black',
};

export const BEATS = [
  { name: 'Paycheck', slug: 'paycheck', seo: 'Firefighter pay, contracts and pensions', about: 'Pay, contracts, overtime, staffing, pensions and schedules.' },
  { name: 'Health', slug: 'health', seo: 'Firefighter health, cancer and PFAS news', about: 'Cancer, PFAS, cardiac, behavioral health, injuries, presumption laws and workers’ comp.' },
  { name: 'The Job', slug: 'the-job', seo: 'Fireground, training and firehouse news', about: 'Tactics, training, apparatus, culture and the people in the firehouse.' },
  { name: 'Gear', slug: 'gear', seo: 'Turnout gear, SCBA and fire equipment news', about: 'Turnout gear, SCBA, tools and what departments are buying.' },
] as const;

export type BeatName = (typeof BEATS)[number]['name'];
export const beatSlug = (name: string) => BEATS.find((b) => b.name === name)?.slug ?? 'news';
