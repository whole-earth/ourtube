// Opt-in visual smoke test. A disposable Chromium profile visits public YouTube.
// Build just the content script. The mock worker has no auth, storage or write APIs.
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const temp = await mkdtemp(join(tmpdir(), 'ourtube-preview-'));
const dir = join(temp, 'extension');
let context;
try {
  await mkdir(dir);
  await mkdir('artifacts', { recursive: true });
  await build({
    entryPoints: ['extension/content.js'],
    bundle: true,
    outfile: join(dir, 'content.js'),
    loader: { '.css': 'text' },
  });
  await writeFile(
    join(dir, 'manifest.json'),
    JSON.stringify({
      manifest_version: 3,
      name: 'OurTube visual test',
      version: '1.0',
      content_scripts: [{ matches: ['https://www.youtube.com/*'], js: ['content.js'] }],
      background: { service_worker: 'fixture.js' },
    }),
  );
  await copyFile('scripts/fixtures/youtube-worker.js', join(dir, 'fixture.js'));
  context = await chromium.launchPersistentContext(join(temp, 'profile'), {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1440, height: 960 },
    args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`, '--mute-audio'],
  });
  const page = await context.newPage();
  const screenshot = async (name) =>
    page.screenshot({ path: `artifacts/${name}.png`, animations: 'disabled' });
  const host = page.locator('#ourtube-companion');
  const cdp = await context.newCDPSession(page);
  async function click(name) {
    const tree = await cdp.send('Accessibility.getFullAXTree');
    const node = tree.nodes.find((n) => n.name?.value === name && n.role?.value === 'button');
    if (!node) throw new Error('Missing control: ' + name);
    const { model } = await cdp.send('DOM.getBoxModel', { backendNodeId: node.backendDOMNodeId });
    const [x, y, , , x2, y2] = model.border;
    await page.mouse.click((x + x2) / 2, (y + y2) / 2);
  }
  await page.goto('https://www.youtube.com/', { waitUntil: 'domcontentloaded' });
  await host.waitFor({ state: 'visible', timeout: 15000 });
  await page.waitForTimeout(2500);
  await screenshot('youtube-inbox');
  await host.screenshot({ path: 'artifacts/inbox-component.png', animations: 'disabled' });
  await page.evaluate(() => document.documentElement.setAttribute('dark', ''));
  await page.waitForTimeout(500);
  await screenshot('youtube-inbox-dark');
  await page.evaluate(() => document.documentElement.removeAttribute('dark'));
  await click('Replies to Spring — Blender Open Movie');
  await page.locator('#ourtube-chat').waitFor({ state: 'attached' });
  await screenshot('youtube-replies');
  await page.goto('https://www.youtube.com/watch?v=aqz-KE-bpKQ', { waitUntil: 'domcontentloaded' });
  await page.locator('#top-level-buttons-computed #ourtube-companion').waitFor({ timeout: 18000 });
  await page.waitForTimeout(2600);
  await page.evaluate(() => {
    const v = document.querySelector('video');
    if (v) {
      v.pause();
      if (v.duration > 100) v.currentTime = 83;
    }
  });
  await page.mouse.move(0, 0);
  await page
    .waitForFunction(
      () => {
        const v = document.querySelector('video');
        return v && v.readyState >= 3 && !v.seeking;
      },
      null,
      { timeout: 12000 },
    )
    .catch(() => {});
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.scrollTo(0, 280));
  await page.waitForTimeout(400);
  await screenshot('youtube-actions');
  await page
    .locator('ytd-watch-metadata')
    .first()
    .screenshot({ path: 'artifacts/send-component.png', animations: 'disabled' });
  await click('Send this video');
  await page.locator('#ourtube-chat').waitFor({ state: 'attached' });
  await page.waitForTimeout(350);
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Remember this one?');
  await page.mouse.move(0, 0);
  await screenshot('youtube-send');
  await page.goto('https://www.youtube.com/watch?v=R6MlUcmOul8&ourtube_party=party', {
    waitUntil: 'domcontentloaded',
  });
  await page.locator('#ourtube-chat').waitFor({ state: 'attached', timeout: 15000 });
  await page.waitForTimeout(2800);
  await page.mouse.move(0, 0);
  await screenshot('youtube-party');
  console.log('Rendered the real content script with fictional contacts on signed-out YouTube.');
} finally {
  await context?.close();
  await rm(temp, { recursive: true, force: true });
}
