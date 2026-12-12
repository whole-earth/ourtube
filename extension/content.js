import { button, el, openFriends, send, shadow } from './content/ui.js';
import { observeBadges } from './content/badges.js';
import { closeDialog } from './content/dialog.js';
import { historyControls } from './content/history.js';
import { home } from './content/home.js';
import { mountWatch } from './content/watch.js';
import { createPlaybackTracker, idFromLink } from './content/youtube.js';

function mount(target) {
  const host = el('section');
  host.id = 'ourtube-companion';
  const box = el('section', undefined, 'box');
  const header = el('header');
  const brand = el('strong', 'OurTube');
  brand.append(el('span', '.'));
  header.append(brand, button('Friends', openFriends, 'light'));
  const status = el('div', undefined, 'status');
  status.setAttribute('role', 'status');
  const notify = (text) => (status.textContent = text);
  shadow(host).append(box);
  target.prepend(host);
  let feed;
  if (location.pathname === '/feed/history') {
    box.append(header, status);
    historyControls(box, notify);
  } else {
    host.hidden = true;
    box.className = 'home';
    box.append(status);
    feed = home(host, box, notify);
  }
  void feed?.update();
  const timer = feed
    ? setInterval(() => {
        if (!document.hidden) void feed.update();
      }, 60000)
    : null;
  return {
    host,
    dispose() {
      clearInterval(timer);
      feed?.dispose();
      host.remove();
    },
  };
}

function start() {
  let page,
    route,
    account,
    stopBadges,
    record,
    checking = false;
  function reset() {
    page?.dispose();
    page = null;
    closeDialog(false);
    stopBadges?.();
    stopBadges = null;
    record = createPlaybackTracker();
  }
  // YouTube can strip custom query parameters before document_idle, or
  // after mounting. Retain the original intent only for this visit/video.
  let visit = new URL(performance.getEntriesByType('navigation')[0]?.name || location.href);
  function sync() {
    const path = location.pathname;
    const id = idFromLink(location.href);
    const params = new URLSearchParams(location.search);
    if (
      path !== '/watch' ||
      !id ||
      id !== idFromLink(visit.href) ||
      params.has('ourtube_share') ||
      params.has('ourtube_party')
    ) {
      visit = new URL(location.href);
    }
    const shareId = visit.searchParams.get('ourtube_share');
    const partyId = visit.searchParams.get('ourtube_party');
    const key = [path, id, shareId, partyId].join('|');
    if (route !== key) {
      reset();
      route = key;
    }
    if (!account || document.hidden) return;
    stopBadges ??= observeBadges();
    if (!['/', '/watch', '/feed/history'].includes(path) || (path === '/watch' && !id)) return;
    const watchPage = path === '/watch';
    const target = watchPage
      ? document.querySelector('ytd-watch-flexy:not([hidden]) #below, #below, #primary-inner')
      : document.querySelector('ytd-browse:not([hidden]) #primary');
    if (!target) return;
    if (watchPage) {
      if (page) page.place(target);
      else page = mountWatch(target, id, { shareId, partyId });
    } else if (!page?.host.isConnected) {
      page?.dispose();
      page = mount(target);
    } else if (!target.contains(page.host)) target.prepend(page.host);
  }
  async function tick() {
    sync();
    if (checking || document.hidden) return;
    checking = true;
    try {
      const { userId } = await send({ type: 'STATUS' });
      if (account !== userId) {
        reset();
        account = userId;
      }
      sync();
      if (account) await record(send);
    } catch {
      reset();
      account = null;
    } finally {
      checking = false;
    }
  }
  document.addEventListener('yt-navigate-finish', tick);
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 2000);
  void tick();
}
if (!window.__ourTubeInstalled) {
  window.__ourTubeInstalled = true;
  start();
}
