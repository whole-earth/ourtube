// Explicit values take precedence over .env.local during prebuild and Next build.
import { execFileSync } from 'node:child_process';

execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'build'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: '',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
    NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: 'false',
  },
});
