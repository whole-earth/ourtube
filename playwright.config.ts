import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3174';

export default defineConfig({
  testDir: './tests',
  testMatch: 'demo.spec.ts',
  outputDir: 'artifacts/playwright',
  use: { baseURL },
  webServer: {
    command: 'npm run start -- --hostname 127.0.0.1 --port 3174',
    url: baseURL,
  },
});
