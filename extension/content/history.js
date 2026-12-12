import { el, button, send } from './ui.js';
import { idFromLink } from './youtube.js';
function scan() {
  const videos = new Map();
  for (const anchor of document.querySelectorAll(
    'ytd-browse a[href*="/watch?v="], ytd-browse a[href^="/shorts/"]',
  )) {
    const id = idFromLink(anchor.href);
    if (!id || anchor.closest('[hidden]')) continue;
    const row =
      anchor.closest(
        'ytd-video-renderer,ytd-rich-item-renderer,yt-lockup-view-model,ytd-reel-item-renderer',
      ) || anchor.parentElement;
    const title = (
      row.querySelector('#video-title, .yt-lockup-metadata-view-model__title')?.textContent ||
      anchor.getAttribute('title') ||
      anchor.textContent ||
      ''
    ).trim();
    const channel = (
      row.querySelector(
        '#channel-name, .yt-content-metadata-view-model__metadata-row a[href^="/@"]',
      )?.textContent || ''
    ).trim();
    if (title && !videos.has(id))
      videos.set(id, { id, title: title.slice(0, 180), channel: channel.slice(0, 100) });
  }
  return [...videos.values()];
}
export function historyControls(box, notify) {
  let importing = false,
    stopped = false;
  box.append(
    el('h3', 'Import YouTube history'),
    el(
      'p',
      'This reads video titles, channels, and IDs from this history page and saves them to your account. If watch sharing is on, friends can see matches. You can delete the import in Settings.',
    ),
  );
  const actions = el('div', undefined, 'actions');
  actions.append(
    button('Import currently loaded videos', () => importHistory(false)),
    button('Scroll & import history', () => importHistory(true), 'light'),
    button(
      'Stop import',
      async () => {
        stopped = true;
        notify('Stopping after this batch…');
      },
      'light',
    ),
  );
  box.append(actions);
  box.append(
    el(
      'p',
      'Scrolling may take a while. YouTube can limit, pause, or omit older history; a completed import is not a guarantee of your full account history.',
    ),
  );
  async function importHistory(scroll) {
    if (importing) return;
    importing = true;
    stopped = false;
    const seen = new Set();
    let quiet = 0;
    try {
      while (!stopped && box.isConnected) {
        if (location.pathname !== '/feed/history') break;
        const fresh = scan().filter((v) => !seen.has(v.id));
        for (let i = 0; i < fresh.length && !stopped && box.isConnected; i += 100) {
          const batch = fresh.slice(i, i + 100);
          await send({ type: 'IMPORT_HISTORY', videos: batch });
          batch.forEach((v) => seen.add(v.id));
          notify(
            `Imported ${seen.size} videos privately. ${scroll ? 'Keep this tab open, or press Stop.' : ''}`,
          );
        }
        if (!scroll || stopped || !box.isConnected) break;
        quiet = fresh.length ? 0 : quiet + 1;
        if (quiet >= 5) break;
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
        await new Promise((resolve) => setTimeout(resolve, 1600));
      }
      notify(
        `${stopped ? 'Stopped' : 'Import finished'}: ${seen.size} videos saved. Open Settings in the app.`,
      );
    } finally {
      importing = false;
    }
  }
}
