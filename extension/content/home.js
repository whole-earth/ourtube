import { avatar, button, el, icon, iconButton, send, pill } from './ui.js';
import { openChat, openMessages } from './messages.js';
import { partyChat } from './party.js';
import { idFromLink } from './youtube.js';

function videoLink(video, shareId) {
  const link = el('a');
  link.href =
    `https://www.youtube.com/watch?v=${video.youtube_id}` +
    (shareId ? '&ourtube_share=' + shareId : '');
  const img = el('img');
  img.src = `https://i.ytimg.com/vi/${video.youtube_id}/mqdefault.jpg`;
  img.alt = '';
  img.loading = 'lazy';
  link.append(img);
  return link;
}

function inboxCard(share) {
  const article = el('article', undefined, 'card');
  const link = videoLink(share, share.id);
  const sender = share.sender || { id: share.sender_id, display_name: share.sender_name };
  const name = sender.display_name || 'Friend';
  const reply = () => openChat(share.sender, share.youtube_id, share.id);
  const media = el('div', undefined, 'media');
  const pin = button(undefined, reply, 'sender-pin');
  pin.append(avatar(sender), el('span', name));
  pin.setAttribute('aria-label', `Reply to ${name} about ${share.title}`);
  pin.title = share.created_at
    ? `Sent by ${name} · ${new Date(share.created_at).toLocaleDateString()}`
    : name;
  link.setAttribute('aria-label', `${share.title} from ${name}`);
  media.append(link, pin);
  const title = el('a', share.title, 'share-title');
  title.href = link.href;
  const replies = button(undefined, reply, 'reply');
  replies.setAttribute('aria-label', `Replies to ${share.title}`);
  replies.append(icon('chat'), el('span', share.note || 'Reply'));
  article.append(media, title, replies);
  return article;
}

function partyCard(p, signal) {
  const article = el('article', undefined, 'party');
  const link = videoLink(p);
  link.href += '&ourtube_party=' + encodeURIComponent(p.id);
  link.setAttribute('aria-label', 'Watch ' + p.title + ' with ' + p.friend.display_name);
  link.append(el('span', undefined, 'party-play'));
  const copy = el('div', undefined, 'copy');
  const title = el('a', p.title);
  title.href = link.href;
  const byline = el('div', undefined, 'byline');
  byline.append(pill(p.friend, () => openChat(p.friend, p.youtube_id), false));
  byline.append(el('span', `You + ${p.friend.display_name}`));
  copy.append(byline, title, el('p', p.reason));
  if (idFromLink(p.source_url) === p.youtube_id) {
    const source = el('a', 'Source ↗', 'source');
    source.href = p.source_url;
    source.target = '_blank';
    source.rel = 'noreferrer';
    copy.append(source);
  }
  article.append(link, copy, partyChat(p, signal));
  return article;
}

function shelf(title, items, first, symbol) {
  const shelf = el('section', undefined, 'shelf');
  const header = el('header');
  const heading = el('h3', title);
  heading.prepend(icon(symbol));
  header.append(heading);
  if (first) {
    const inbox = button('Messages', openMessages, 'messages-link');
    inbox.prepend(icon('chat'));
    header.append(inbox);
  }
  const cards = el('div', undefined, 'cards');
  cards.append(...items);
  cards.setAttribute('aria-label', title);
  const move = (direction) =>
    cards.scrollBy({
      left: direction * (items[0].offsetWidth + 16),
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  const prev = iconButton('previous', `Previous · ${title}`, () => move(-1));
  const next = iconButton('next', `Next · ${title}`, () => move(1));
  const controls = el('div', undefined, 'controls');
  controls.append(prev, next);
  header.append(controls);
  function update() {
    controls.hidden = cards.scrollWidth <= cards.clientWidth + 1;
    prev.disabled = cards.scrollLeft <= 1;
    next.disabled = cards.scrollLeft + cards.clientWidth >= cards.scrollWidth - 1;
  }
  cards.addEventListener('scroll', update, { passive: true });
  const resize = new ResizeObserver(update);
  resize.observe(cards);
  shelf.append(header, cards);
  return { shelf, dispose: () => resize.disconnect() };
}

export function home(host, box, notify) {
  const sections = el('div');
  box.append(sections);
  let loading = false;
  const rows = new Map();
  function clear() {
    for (const row of rows.values()) row.dispose();
    rows.clear();
  }
  function updateShelf(title, data, card, first, symbol) {
    const key = JSON.stringify([data, first]);
    const old = rows.get(title);
    if (old?.key === key) return;
    old?.dispose();
    rows.delete(title);
    if (!data.length) return;
    const controller = new AbortController();
    const row = shelf(
      title,
      data.map((item) => card(item, controller.signal)),
      first,
      symbol,
    );
    if (first) sections.prepend(row.shelf);
    else sections.append(row.shelf);
    rows.set(title, {
      key,
      dispose() {
        controller.abort();
        row.dispose();
        row.shelf.remove();
      },
    });
  }
  async function refresh() {
    if (loading || !host.isConnected || document.hidden) return;
    loading = true;
    try {
      const [{ shares }, { parties }] = await Promise.all([
        send({ type: 'INBOX' }),
        send({ type: 'PARTIES' }),
      ]);
      if (!host.isConnected) return;
      const pairs = parties.filter((p) => p.friend);
      host.hidden = !shares.length && !pairs.length;
      notify('');
      updateShelf('From your friends', shares, inboxCard, true, 'friends');
      updateShelf('Watch Party', pairs, partyCard, !shares.length, 'party');
    } catch (error) {
      notify(error.message);
    } finally {
      loading = false;
    }
  }
  async function update() {
    await refresh();
    if (host.isConnected)
      send({ type: 'GENERATE_PARTY' })
        .then((r) => {
          if (r.generated) void refresh();
        })
        .catch(() => {});
  }
  return { update, dispose: clear };
}
