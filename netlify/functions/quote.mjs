// GET /api/quote?seed=…&tone=serious|silly|mixed&phase=regular|soon|done&movies=1|0
// → { text, author }
// Used by the wide home screen widget in the Android app, so it shows the same
// quotes as the app. The text may contain {title} and {left}; the phone fills
// those in itself, so the countdown's name is never sent here.
import { quoteTemplate, json } from '../lib/push.mjs';

export default async (req) => {
  const p = new URL(req.url).searchParams;
  const seed = String(p.get('seed') || '').slice(0, 80);
  if (!seed) return json({ error: 'Missing seed' }, 400);
  const tone = ['silly', 'mixed'].includes(p.get('tone')) ? p.get('tone') : 'serious';
  const phase = ['soon', 'done'].includes(p.get('phase')) ? p.get('phase') : 'regular';
  const movies = p.get('movies') !== '0';
  return json(quoteTemplate(seed, tone, phase, movies));
};

export const config = { path: '/api/quote' };
