import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { url, key } from './config.mjs';
const client = () =>
  createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const a = client(),
  b = client();
const ok = (r) => {
  if (r.error) throw r.error;
  return r.data;
};
const extensionPath = resolve('build/extension');
const temp = await mkdtemp(join(tmpdir(), 'ourtube-test-'));
let context;
try {
  context = await chromium.launchPersistentContext(temp, {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });
  const sa = ok(await a.auth.signInAnonymously()).session,
    sb = ok(await b.auth.signInAnonymously()).session;
  const aid = sa.user.id,
    bid = sb.user.id;
  await mkdir('artifacts', { recursive: true });
  ok(await a.from('profiles').insert({ id: aid, display_name: 'Extension test A' }));
  ok(await b.from('profiles').insert({ id: bid, display_name: 'Extension test B' }));
  let worker = context.serviceWorkers()[0];
  if (!worker) worker = await context.waitForEvent('serviceworker');
  const id = worker.url().split('/')[2];
  const page = await context.newPage();
  await page.addInitScript(
    ({ token, storageKey }) => {
      if (location.origin === 'http://localhost:3000')
        localStorage.setItem(storageKey, JSON.stringify(token));
    },
    { token: sa, storageKey: `sb-${new URL(url).hostname.split('.')[0]}-auth-token` },
  );

  await page.goto(`http://localhost:3000/app?person=${bid}`);
  const request = page.getByRole('button', { name: 'Send request' });
  await expect(page.getByLabel('Have a friend’s link?')).toHaveValue(
    `http://localhost:3000/app?person=${bid}`,
    { timeout: 15000 },
  );
  await request.click();
  await page.getByText('Waiting for them to accept').waitFor();
  assert.equal(new URL(page.url()).searchParams.has('person'), false);
  const friendship = ok(await b.from('friendships').select('id,status').single());
  assert.equal(friendship.status, 'pending');
  ok(await b.from('friendships').update({ status: 'accepted' }).eq('id', friendship.id));
  await page.reload();
  await page.getByRole('button', { name: 'Remove' }).waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: 'artifacts/friends-mobile.png', fullPage: true });
  console.log('PASS: invite review, explicit request, acceptance and narrow Friends layout');
  const incoming = ok(
    await b
      .from('video_shares')
      .insert({
        sender_id: bid,
        recipient_id: aid,
        youtube_id: 'aqz-KE-bpKQ',
        title: 'Extension integration test',
        note: 'Hello from test B',
      })
      .select()
      .single(),
  );

  await page.goto(`http://localhost:3000/app?view=account&extension=${id}`);
  await page.getByRole('button', { name: 'Connect this account to the extension' }).click();
  await page.getByRole('status').filter({ hasText: 'Extension connected' }).waitFor();
  console.log('PASS: website-to-extension authenticated handoff');
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${id}/popup.html`);
  const inbox = await popup.evaluate(() => chrome.runtime.sendMessage({ type: 'INBOX' }));
  assert.equal(inbox.ok, true);
  assert.equal(inbox.shares[0].id, incoming.id);
  assert.equal('session' in inbox, false);
  console.log('PASS: extension reads the same private inbox without returning tokens');
  const reply = await popup.evaluate(
    (id) =>
      chrome.runtime.sendMessage({ type: 'REPLY', id, body: 'Reply from the extension test' }),
    incoming.id,
  );
  assert.equal(reply.ok, true);
  assert.equal(
    ok(await b.from('share_replies').select('body').eq('share_id', incoming.id))[0].body,
    'Reply from the extension test',
  );
  console.log('PASS: extension reply is visible to the friend in the database');
  const sent = await popup.evaluate(
    (recipient) =>
      chrome.runtime.sendMessage({
        type: 'SEND',
        recipient,
        video: { id: 'M7lc1UVf-VE', title: 'Test send from extension' },
        note: 'It works both ways',
      }),
    bid,
  );
  assert.equal(sent.ok, true);
  const list = await popup.evaluate(() => chrome.runtime.sendMessage({ type: 'CONVERSATIONS' }));
  assert(list.shares.some((share) => share.id === sent.shareId));
  assert(list.replies.some((reply) => reply.share_id === incoming.id));
  assert.equal(ok(await b.from('video_shares').select('id').eq('recipient_id', bid)).length, 1);
  console.log('PASS: current-video send reaches the friend');
  const foreign = await context.newPage();
  await foreign.goto('http://127.0.0.1:3000/app');
  const available = await foreign.evaluate(() => !!globalThis.chrome?.runtime?.sendMessage);
  assert.equal(available, false);
  console.log('PASS: unapproved web origin cannot invoke external extension messaging');
  // A controlled YouTube DOM fixture exercises the content script and import path.
  const fixture =
    '<html><body><ytd-browse page-subtype="history"><div id="primary"><ytd-video-renderer><a id="video-title" href="/watch?v=aqz-KE-bpKQ">Test history video</a><div id="channel-name">Test channel</div></ytd-video-renderer></div></ytd-browse></body></html>';
  await context.route('https://www.youtube.com/feed/history', (route) =>
    route.fulfill({ contentType: 'text/html', body: fixture }),
  );
  const yt = await context.newPage();
  await yt.goto('https://www.youtube.com/feed/history');
  await yt.locator('#ourtube-companion').waitFor();
  // Closed shadow DOM is intentionally inaccessible to page JavaScript. Use the
  // Chrome accessibility tree through a CDP session to inspect rendered controls.
  const cdp = await context.newCDPSession(yt);
  const tree = await cdp.send('Accessibility.getFullAXTree');
  assert(tree.nodes.some((n) => n.name?.value === 'Import currently loaded videos'));
  console.log('PASS: consent controls injected into YouTube history fixture');
  // Click through CDP DOM inspection (test harness only) without weakening isolation.
  const doc = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  const find = (node, text) =>
    node.nodeName === 'BUTTON' && node.children?.some((c) => c.nodeValue === text)
      ? node
      : [...(node.children || []), ...(node.shadowRoots || [])]
          .map((n) => find(n, text))
          .find(Boolean);
  const importButton = find(doc.root, 'Import currently loaded videos');
  assert(importButton);
  const object = await cdp.send('DOM.resolveNode', { nodeId: importButton.nodeId });
  await cdp.send('Runtime.callFunctionOn', {
    objectId: object.object.objectId,
    functionDeclaration: 'function(){this.click()}',
  });
  await new Promise((r) => setTimeout(r, 1000));
  const rows = ok(await a.from('watch_history').select('youtube_id,title,channel'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].youtube_id, 'aqz-KE-bpKQ');
  console.log('PASS: explicit history import writes only the connected account');
  const outsiders = ok(await b.from('watch_history').select('youtube_id').eq('user_id', aid));
  assert.equal(outsiders.length, 0);
  console.log('PASS: a friend cannot read the imported full history');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: 'artifacts/account-desktop.png', fullPage: true });
} finally {
  const cleanup = await Promise.allSettled([
    context?.close(),
    ...[a, b].map(async (db) => {
      const { data } = await db.auth.getSession();
      if (data.session)
        ok(await db.functions.invoke('delete-account', { body: { confirmation: 'DELETE' } }));
    }),
  ]);
  await rm(temp, { force: true, recursive: true });
  for (const result of cleanup)
    if (result.status === 'rejected') {
      console.error('Cleanup failed', result.reason.message);
      process.exitCode = 1;
    }
}
