import type { APIRoute } from 'astro';
import { emailMasthead } from '../../cards/render';

// Masthead image for the Housewatch Daily email (netlify/lib/daily.mjs).
export const GET: APIRoute = async () =>
  new Response(await emailMasthead(), { headers: { 'Content-Type': 'image/png' } });
