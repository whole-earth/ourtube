// No network or account needed. Only this fixture exposes shadow roots to Playwright.
import { chromium, expect } from '@playwright/test';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
const script = await build({
  entryPoints: ['extension/content.js'],
  bundle: true,
  write: false,
  loader: { '.css': 'text' },
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 680 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) =>
    route.request().isNavigationRequest()
      ? route.fulfill({
          contentType: 'text/html',
          body: `
 <style>body{font:14px system-ui;background:#fafafa;margin:30px}ytd-browse,#below{display:block}#tile{display:block;width:220px;height:125px;background:#bfc5cc;border-radius:12px}</style>
 <ytd-browse><div id="primary"><a id="tile" href="/watch?v=abcdefghijk"><img alt=""></a></div></ytd-browse>
 `,
        })
      : route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#a2c4ef"/><circle r="25" cx="80" cy="45" fill="#ffe0ab"/></svg>',
        }),
  );
  await page.goto('https://www.youtube.com/');
  await page.evaluate(() => {
    const attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function () {
      return attach.call(this, { mode: 'open' });
    };
    const friend = { id: 'b', display_name: 'Alex' };
    const share = {
      id: 'thread',
      sender_id: 'a',
      recipient_id: 'b',
      youtube_id: 'abcdefghijk',
      title: 'A night at the observatory',
      note: 'Look up!',
    };
    window.calls = [];
    window.partyMessages = [
      { id: 'first', user_id: 'b', body: 'Tonight?', created_at: new Date().toISOString() },
    ];
    window.connected = true;
    window.friends = [{ id: 'c', display_name: 'Sam' }, friend];
    window.chrome ??= {};
    window.chrome.runtime = {
      sendMessage: async (m) => {
        window.calls.push(m);
        const data = {
          STATUS: { userId: window.connected ? 'a' : null },
          FRIENDS: { friends: window.friends },
          WATCHES: {
            watches: m.ids?.includes('abcdefghijk')
              ? [{ ...friend, user_id: 'b', youtube_id: 'abcdefghijk' }]
              : [],
          },
          INBOX: {
            shares: [
              { ...share, sender: { ...friend, avatar_url: 'https://yt3.ggpht.com/avatar.webp' } },
            ],
          },
          PARTIES: {
            parties: [
              {
                ...share,
                id: 'party',
                reason: 'Based on astronomy',
                friend,
                source_url: 'https://www.youtube.com/watch?v=abcdefghijk',
              },
            ],
          },
          PARTY_THREAD: { userId: 'a', messages: window.partyMessages },
          GENERATE_PARTY: {},
          MESSAGES: { messages: [] },
          MESSAGE: {},
          SEND: { shareId: 'thread' },
          THREAD: { share, replies: [], profiles: [friend], userId: 'a' },
          REPLY: {},
          CONVERSATIONS: { shares: [share], replies: [], messages: [], userId: 'a' },
        };
        if (m.type === 'PARTY_MESSAGE') {
          if (window.fail) {
            window.fail = false;
            return { ok: false, error: 'offline' };
          }
          window.partyMessages.push({
            id: 'next-' + window.partyMessages.length,
            user_id: 'a',
            body: m.body,
            created_at: new Date().toISOString(),
          });
        }
        if (m.type === 'SEND' && window.fail) {
          window.fail = false;
          return { ok: false, error: 'Try again' };
        }
        return { ok: true, ...data[m.type] };
      },
    };
  });
  await page.addScriptTag({ content: script.outputFiles[0].text });
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const host = page.locator('#ourtube-companion');
  await expect(host).toHaveCount(1);
  await expect(host.getByText('From your friends')).toBeVisible();
  await expect(host.getByText('Watch Party')).toBeVisible();
  const sender = host.getByRole('button', {
    name: 'Reply to Alex about A night at the observatory',
  });
  await expect(sender.locator('img')).toBeVisible();
  await expect(host.getByRole('link', { name: /observatory from Alex/ })).toHaveAttribute(
    'href',
    /ourtube_share=thread/,
  );
  for (const action of [sender, btn('Replies to A night at the observatory')]) {
    await action.click();
    await expect(page.getByRole('dialog').getByText('Video replies')).toBeVisible();
    await expect(page.getByRole('dialog').getByText('Look up!')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL('https://www.youtube.com/');
  }
  const party = host.getByRole('textbox', { name: 'Party message to Alex' });
  await expect(host.getByText('Tonight?')).toBeVisible();
  const partyLog = host.getByRole('log', { name: 'Watch Party with Alex' });
  const chatHeight = await partyLog.evaluate((node) => node.clientHeight);
  await party.fill('    ');
  await expect(btn('Send party message')).toBeDisabled();
  await party.fill(' At eight! ');
  await page.evaluate(() => {
    window.fail = true;
  });
  await party.press('Enter');
  await expect(host.getByText(/couldn’t send/)).toBeVisible();
  await expect(party).toHaveValue(' At eight! ');
  await btn('Send party message').click();
  await expect(host.getByText('At eight!')).toBeVisible();
  await expect(party).toHaveValue('');
  await party.fill('This is the best part. '.repeat(6));
  await party.press('Enter');
  await expect(partyLog.getByText(/This is the best part/)).toBeVisible();
  await expect(party).toHaveValue('');
  await expect
    .poll(() => partyLog.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight))
    .toBeLessThan(2);
  expect(await partyLog.evaluate((node) => node.clientHeight)).toBe(chatHeight);
  await btn('Messages').click();
  await btn('A night at the observatory With Alex').click();
  await expect(page.getByRole('dialog').getByText('At eight!')).toBeVisible();
  await btn('All messages').click();
  await expect(page.getByRole('dialog').getByText('Direct messages')).toBeVisible();
  await page.keyboard.press('Escape');
  const partyUrl = await host
    .getByRole('link', { name: /Watch .* with Alex/ })
    .getAttribute('href');
  expect(partyUrl).toContain('&ourtube_party=party');
  const badge = page.locator('#tile .ourtube-watchers');
  await expect(badge).toHaveCount(1);
  await expect(badge).not.toHaveAttribute('data-key', /.+/);
  await badge.getByRole('button').click();
  await expect(page.getByText('Direct message', { exact: true })).toBeVisible();
  await page.getByRole('dialog').getByRole('textbox').fill('Hello');
  await btn('Send').click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL('https://www.youtube.com/');
  await page.locator('#tile').evaluate((a) => (a.href = '/shorts/bbbbbbbbbbb'));
  await expect(badge).toHaveCount(0);
  await page.locator('#tile').evaluate((a) => (a.href = '/shorts/abcdefghijk'));
  await expect(badge).toHaveCount(1);
  await page.evaluate((url) => {
    document.body.innerHTML =
      '<ytd-watch-flexy><div id="below"><ytd-watch-metadata><h1>A night at the observatory</h1></ytd-watch-metadata></div></ytd-watch-flexy>';
    history.pushState({}, '', url);
    document.dispatchEvent(new Event('yt-navigate-finish'));
  }, partyUrl);
  await expect(page.getByRole('dialog').getByText('At eight!')).toBeVisible();
  await page.evaluate(() => {
    history.replaceState({}, '', '/watch?v=abcdefghijk');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await expect(page.getByRole('dialog').getByText('At eight!')).toBeVisible();
  await page.keyboard.press('Escape');
  await btn('Watch Party').click();
  await expect(page.getByText('Tonight?')).toBeVisible();
  await page.keyboard.press('Escape');
  await btn('Send this video').click();
  await expect(btn('Send video')).toBeDisabled();
  await page.getByRole('radio', { name: 'Alex' }).check();
  const note = page.getByRole('textbox');
  await note.fill('Look up!');
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/share.png' });
  await page.setViewportSize({ width: 350, height: 560 });
  await page.evaluate(() => {
    window.fail = true;
    document.documentElement.setAttribute('dark', '');
    document.body.style.background = '#111';
    document.body.style.color = 'white';
  });
  await expect(btn('Send to Alex')).toHaveCSS('background-color', 'rgb(244, 244, 244)');
  await page.screenshot({ path: 'artifacts/share-dark.png' });
  await btn('Send to Alex').click();
  await expect(note).toHaveValue('Look up!');
  await expect(page.getByText('Try again')).toBeVisible();
  await btn('Send to Alex').click();
  await expect(page.getByText('Video sent to Alex.')).toBeVisible();
  await btn('Open replies').click();
  await expect(page.getByText('Look up!')).toBeVisible();
  await page.getByRole('textbox').fill('Hello again');
  await btn('Reply').click();
  await btn('All messages').click();
  await expect(page.getByText('Shared videos')).toBeVisible();
  await page.getByRole('button', { name: /To Alex/ }).click();
  await expect(page.getByText('Video replies')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    window.friends = [];
  });
  await btn('Send this video').click();
  await btn('Invite a friend').click();
  const calls = await page.evaluate(() => window.calls);
  expect(calls).toContainEqual({ type: 'PARTY_MESSAGE', id: 'party', body: 'At eight!' });
  expect(calls.find((m) => m.type === 'SEND')).toMatchObject({
    recipient: 'b',
    note: 'Look up!',
    video: { id: 'abcdefghijk', title: 'A night at the observatory' },
  });
  expect(calls.find((m) => m.type === 'MESSAGE')).toMatchObject({
    friend: 'b',
    videoId: 'abcdefghijk',
    body: 'Hello',
  });
  expect(calls.find((m) => m.type === 'REPLY')).toMatchObject({
    id: 'thread',
    body: 'Hello again',
  });
  expect(calls).toContainEqual({ type: 'OPEN_APP', view: 'friends' });
  await page.evaluate(() => {
    document
      .querySelector('#below')
      .insertAdjacentHTML('beforeend', '<ytd-comments id="comments"></ytd-comments>');
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await expect(page.locator('#ourtube-companion + #comments')).toHaveCount(1);
  await page.evaluate(() => {
    document
      .querySelector('ytd-watch-metadata')
      .insertAdjacentHTML(
        'beforeend',
        '<div id="actions"><div id="top-level-buttons-computed"><button>Share</button></div></div>',
      );
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await expect(page.locator('#top-level-buttons-computed > #ourtube-companion')).toHaveCount(1);
  await expect(btn('Send this video')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    window.friends = ['Alex', 'Sam', 'Rio', 'Lily', 'Toni'].map((display_name, id) => ({
      display_name,
      id: 'test' + id,
    }));
  });
  await btn('Send this video').click();
  await page.getByRole('radio', { name: 'Toni' }).check();
  await page.getByRole('searchbox').fill('Alex');
  await expect(btn('Send video')).toBeDisabled();
  await expect(page.getByRole('radio')).toHaveCount(1);
  await page.evaluate(() => {
    window.connected = false;
    document.dispatchEvent(new Event('yt-navigate-finish'));
  });
  await expect(host).toHaveCount(0);
  await expect(page.locator('#ourtube-chat')).toHaveCount(0);
  expect(errors).toEqual([]);
  console.log(
    'Passed homepage, party chat/retry/reopen, recycled badges, navigation, DM, send/retry, replies, invitation and teardown checks.',
  );
} finally {
  await browser.close();
}
