import { el, iconButton, pill, send, shadow } from './ui.js';
import { openParty } from './party.js';
import { getVideo } from './youtube.js';
import { chooseFriend, openChat, openMessages } from './messages.js';

// Only move our own host. YouTube replaces and resizes the action group
// independently of the player, including after a navigation has finished.
function place(host, below) {
  const group = below.querySelector(
    'ytd-watch-metadata #top-level-buttons-computed, ytd-watch-metadata #actions-inner #menu #top-level-buttons',
  );
  const comments =
    below.querySelector('ytd-comments#comments, #comments') ||
    document.querySelector('ytd-watch-flexy:not([hidden]) ytd-comments#comments');
  const actions = group?.closest('#actions');
  if (group && group.clientWidth > 0) {
    const available = actions?.clientWidth || below.clientWidth;
    const size = available >= 550 ? 'full' : available >= 410 ? 'compact' : 'icon';
    if (host.dataset.size !== size) host.dataset.size = size;
    if (host.parentElement !== group) group.append(host);
    return;
  }
  if (host.dataset.size !== 'fallback') host.dataset.size = 'fallback';
  if (comments) {
    if (comments.previousElementSibling !== host) comments.before(host);
  } else if (host.parentElement !== below) below.append(host);
}

export function mountWatch(target, id, { shareId, partyId }) {
  const host = el('span');
  host.id = 'ourtube-companion';
  const root = shadow(host);
  const row = el('div', undefined, 'inline');
  const watchers = el('div', undefined, 'pills');
  const share = iconButton('send', 'Send this video', () => chooseFriend(getVideo()), 'send');
  share.title = 'Send this video to a friend with OurTube';
  share.append(el('span', 'Send'));
  const inbox = iconButton('chat', 'Messages', openMessages);
  inbox.title = 'OurTube messages';
  row.append(watchers, share, inbox);
  const status = el('div', undefined, 'watch-status');
  status.setAttribute('role', 'status');
  root.append(row, status);
  place(host, target);
  if (partyId && !shareId) {
    send({ type: 'PARTIES', id: partyId })
      .then(({ parties }) => {
        if (!host.isConnected) return;
        const party = parties.find((p) => p.id === partyId && p.youtube_id === id);
        if (!party) throw new Error('Unavailable');
        const reopen = iconButton(
          'partyChat',
          'Watch Party',
          () => openParty(party),
          'round party-open',
        );
        inbox.before(reopen);
        if (!document.querySelector('#ourtube-chat')) openParty(party);
      })
      .catch(() => {
        status.textContent = 'This Watch Party is unavailable.';
      });
  }
  if (shareId) {
    send({ type: 'THREAD', id: shareId })
      .then((data) => {
        if (!host.isConnected || document.querySelector('#ourtube-chat')) return;
        if (data.share.youtube_id !== id) throw new Error('Wrong video');
        const other =
          data.share.sender_id === data.userId ? data.share.recipient_id : data.share.sender_id;
        openChat(
          data.profiles.find((p) => p.id === other),
          id,
          shareId,
          data,
        );
      })
      .catch(() => {
        status.textContent = 'This conversation is unavailable.';
      });
  }
  let previous,
    loading = false;
  async function refresh() {
    if (document.hidden || loading) return;
    loading = true;
    try {
      const { watches } = await send({ type: 'WATCHES', ids: [id] });
      const key = JSON.stringify(watches);
      if (!host.isConnected || key === previous) return;
      previous = key;
      watchers.replaceChildren();
      for (const f of watches.slice(0, 6))
        watchers.append(pill(f, () => openChat({ ...f, id: f.user_id }, id)));
      if (watches.length)
        watchers.append(
          el(
            'span',
            watches.length === 1
              ? `${watches[0].display_name} watched this`
              : `${watches.length} friends watched this`,
            'caption',
          ),
        );
    } catch {
      watchers.replaceChildren();
      previous = null;
    } finally {
      loading = false;
    }
  }
  void refresh();
  const timer = setInterval(refresh, 30000);
  return {
    host,
    place: (below) => place(host, below),
    dispose() {
      clearInterval(timer);
      host.remove();
    },
  };
}
