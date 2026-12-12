// Render the actual content script with local thumbnails and fixed sample data.
// All browser requests are fulfilled locally, including thumbnail URLs.
import { videos, shares as samples, party as pick } from '../src/lib/demo.ts';
import { chromium, expect } from '@playwright/test';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

const { outputFiles } = await build({
  entryPoints: ['extension/content.js'],
  bundle: true,
  write: false,
  loader: { '.css': 'text' },
});
const shares = samples.map(({ art, friend, title, note }, index) => ({
  id: 'share-' + index,
  youtube_id: art.padEnd(11, '_'),
  title,
  note,
  sender: {
    id: 'demo' + index,
    display_name: friend,
    avatar_url: `https://yt3.ggpht.com/${friend.toLowerCase()}.webp`,
  },
  created_at: new Date(Date.UTC(2026, 11, 10 - index, 12)).toISOString(),
}));
const party = {
  id: 'party',
  youtube_id: pick.art.padEnd(11, '_'),
  title: pick.title,
  reason: pick.reason,
  friend: shares[0].sender,
  source_url: 'https://www.youtube.com/watch?v=' + pick.art.padEnd(11, '_'),
};
const fixture = {
  STATUS: { userId: 'me' },
  INBOX: { shares },
  PARTIES: { parties: [party] },
  PARTY_THREAD: {
    userId: 'me',
    messages: [
      {
        id: 'first',
        user_id: party.friend.id,
        body: pick.note,
        created_at: '2026-12-10T17:01:00Z',
      },
      {
        id: 'second',
        user_id: 'me',
        body: pick.reply,
        created_at: '2026-12-10T17:03:00Z',
      },
    ],
  },
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1032, height: 780 },
    deviceScaleFactor: 2,
    locale: 'en-US',
    timezoneId: 'UTC',
  });
  await page.route('**/*', (route) => {
    const { pathname, host } = new URL(route.request().url());
    if (host === 'www.youtube.com' && pathname === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<html dark><body style="margin:0;background:#0f0f0f"><ytd-browse><div id="primary"></div></ytd-browse></body>',
      });
    const profile = shares.find(({ sender }) => sender.avatar_url === route.request().url());
    if (profile)
      return route.fulfill({
        path: `public/demo/avatars/${profile.sender.display_name.toLowerCase()}.webp`,
        contentType: 'image/webp',
      });
    const video = videos.find(({ art }) => pathname === `/vi/${art.padEnd(11, '_')}/mqdefault.jpg`);
    if (host === 'i.ytimg.com' && video)
      return route.fulfill({ path: `public/demo/${video.art}.webp`, contentType: 'image/webp' });
    return route.abort();
  });
  await page.goto('https://www.youtube.com/');
  await page.evaluate((data) => {
    // Expose the test root so we can wait for images and text before capture.
    const attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function () {
      return attach.call(this, { mode: 'open' });
    };
    window.chrome ??= {};
    window.chrome.runtime = { sendMessage: async ({ type }) => ({ ok: true, ...data[type] }) };
  }, fixture);
  await page.addScriptTag({ content: outputFiles[0].text });
  const host = page.locator('#ourtube-companion');
  await expect(host.getByText(pick.reply)).toBeVisible();
  await host.locator('img').evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
  await mkdir('docs/images', { recursive: true });
  await host.screenshot({ path: 'docs/images/inbox.jpg', quality: 93, animations: 'disabled' });
} finally {
  await browser.close();
}
