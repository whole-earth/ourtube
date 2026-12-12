import { el, pill, shadow, send } from './ui.js';
import { idFromLink } from './youtube.js';
import { openChat } from './messages.js';

const selector = 'a[href*="watch?"],a[href*="/shorts/"]';
export function observeBadges() {
  const nearby = new Set();
  const mounted = new Map();
  let timer,
    closed = false,
    running = false,
    dirty = false;
  function remove(anchor) {
    const badge = mounted.get(anchor);
    if (!badge) return;
    badge.host.remove();
    if (badge.positioned && anchor.style.position === 'relative')
      anchor.style.position = badge.position;
    mounted.delete(anchor);
  }
  function draw(anchor, id, friends) {
    const key = JSON.stringify(friends);
    const previous = mounted.get(anchor);
    if (previous?.key === key && previous.host.isConnected) return;
    remove(anchor);
    if (!friends.length) return;
    const host = el('span', undefined, 'ourtube-watchers');
    host.style.cssText =
      'position:absolute;bottom:9px;left:9px;z-index:30;display:block;line-height:1;';
    const positioned = getComputedStyle(anchor).position === 'static';
    mounted.set(anchor, { key, host, positioned, position: anchor.style.position });
    if (positioned) anchor.style.position = 'relative';
    // Cancel the underlying thumbnail navigation, including middle clicks.
    for (const type of ['click', 'auxclick'])
      host.addEventListener(type, (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    host.addEventListener('keydown', (e) => e.stopPropagation());
    const pills = el('span', undefined, 'pills');
    for (const f of friends.slice(0, 6))
      pills.append(pill(f, () => openChat({ ...f, id: f.user_id }, id)));
    shadow(host).append(pills);
    anchor.append(host);
  }
  async function refresh() {
    if (closed || document.hidden) return;
    if (running) {
      dirty = true;
      return;
    }
    running = true;
    try {
      const byId = new Map();
      for (const anchor of nearby) {
        const id = idFromLink(anchor.href);
        if (!id || !anchor.isConnected || !anchor.querySelector('img')) {
          remove(anchor);
          continue;
        }
        if (!byId.has(id)) byId.set(id, []);
        byId.get(id).push(anchor);
      }
      const ids = [...byId.keys()];
      for (let i = 0; i < ids.length && !closed; i += 100) {
        const batch = ids.slice(i, i + 100);
        const { watches } = await send({ type: 'WATCHES', ids: batch });
        if (closed) return;
        const matches = Map.groupBy(watches, (friend) => friend.youtube_id);
        for (const id of batch) {
          const friends = matches.get(id) ?? [];
          for (const a of byId.get(id)) {
            if (a.isConnected && nearby.has(a) && idFromLink(a.href) === id) draw(a, id, friends);
          }
        }
      }
    } catch {
      // If permissions cannot be refreshed, clear matches until the next lookup.
      for (const a of mounted.keys()) remove(a);
    } finally {
      running = false;
      if (dirty) {
        dirty = false;
        schedule();
      }
    }
  }
  function schedule() {
    if (!timer && !closed)
      timer = setTimeout(() => {
        timer = null;
        void refresh();
      }, 250);
  }
  const viewport = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting && target.isConnected) {
          nearby.add(target);
          schedule();
        } else {
          nearby.delete(target);
          remove(target);
        }
      }
    },
    { rootMargin: '500px' },
  );
  function visit(node, callback) {
    if (!(node instanceof Element)) return;
    if (node.matches(selector)) callback(node);
    node.querySelectorAll(selector).forEach(callback);
  }
  function forget(a) {
    viewport.unobserve(a);
    nearby.delete(a);
    remove(a);
  }
  const observe = (a) => viewport.observe(a);
  const mutations = new MutationObserver((records) => {
    for (const record of records) {
      const target = record.target;
      if (record.type === 'attributes') {
        if (target instanceof HTMLAnchorElement) {
          forget(target);
          if (target.matches(selector)) observe(target);
        }
        continue;
      }
      for (const n of record.removedNodes) visit(n, forget);
      for (const n of record.addedNodes) {
        visit(n, observe);
        if (
          n instanceof Element &&
          target.closest?.(selector) &&
          (n.matches('img') || n.querySelector('img'))
        )
          schedule();
      }
    }
  });
  visit(document.documentElement, observe);
  mutations.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['href'],
  });
  const interval = setInterval(refresh, 30000);
  document.addEventListener('visibilitychange', schedule);
  return () => {
    closed = true;
    clearInterval(interval);
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', schedule);
    mutations.disconnect();
    viewport.disconnect();
    for (const a of mounted.keys()) remove(a);
    nearby.clear();
  };
}
