import { existsSync } from 'node:fs';
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

export const appOrigin = new URL(process.env.OURTUBE_APP_ORIGIN || 'http://localhost:3000').origin;
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key?.startsWith('sb_publishable_')) {
  throw new Error(
    'Set NEXT_PUBLIC_SUPABASE_URL and a Supabase publishable key in .env.local or the environment.',
  );
}
for (const value of [appOrigin, url]) {
  const parsed = new URL(value);
  if (
    parsed.protocol !== 'https:' &&
    !(parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname))
  )
    throw new Error('Use HTTPS outside local development.');
}
