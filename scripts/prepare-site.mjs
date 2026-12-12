// A fresh source checkout can build the interactive demo. Never leave a
// previous installation's downloadable bundle in the demo's public folder.
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
await rm('public/extension.zip', { force: true });
if (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
  // The extension builder rejects partial configuration and privileged keys.
  await import('./build-extension.mjs');
} else {
  console.log('Building the standalone demo without accounts or an extension download.');
}
