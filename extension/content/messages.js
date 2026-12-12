import { el, button, send, avatar, preview, openFriends, icon } from './ui.js';
import { openParty } from './party.js';
import { dialog } from './dialog.js';
import { conversations } from './conversations.js';

function composer(label, action, status, submitLabel) {
  const form = el('form', undefined, 'form');
  const input = el('textarea');
  input.placeholder = label;
  input.setAttribute('aria-label', label);
  input.maxLength = 1000;
  const submit = el('button', submitLabel);
  submit.type = 'submit';
  form.append(input, submit);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    const original = [...submit.childNodes];
    submit.textContent = 'Sending…';
    const group = form.querySelector('fieldset');
    if (group) group.disabled = true;
    input.readOnly = true;
    status.textContent = '';
    try {
      await action(input.value.trim());
      input.value = '';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      if (group) group.disabled = false;
      submit.replaceChildren(...original);
      submit.disabled = false;
      input.readOnly = false;
      if (input.isConnected) input.focus();
    }
  };
  return { form, input, submit };
}

export async function chooseFriend(video) {
  const { content, status, signal } = dialog('Send this video', 'Private · One friend');
  content.append(preview(video.id, video.title, video.channel));
  status.textContent = 'Loading friends…';
  try {
    const { friends } = await send({ type: 'FRIENDS' });
    if (signal.aborted) return;
    status.textContent = '';
    if (!friends.length) {
      content.append(
        el('p', 'Add a friend to share videos. They’ll need to accept your request first.'),
        button('Invite a friend', openFriends),
      );
      return;
    }
    let selected;
    const group = el('fieldset');
    group.append(el('legend', 'Send to'));
    const { form, submit } = composer(
      'Add a note (optional)',
      async (note) => {
        const friend = selected;
        const { shareId } = await send({ type: 'SEND', recipient: friend.id, video, note });
        if (signal.aborted) return;
        status.textContent = `Video sent to ${friend.display_name}.`;
        content.replaceChildren(
          preview(video.id, video.title, 'Shared privately'),
          el('p', 'They can open it from their YouTube homepage and reply here.'),
        );
        const thread = button('Open replies', () => openChat(friend, video.id, shareId));
        content.append(
          thread,
          button('Send to another friend', () => chooseFriend(video), 'light'),
        );
        thread.focus();
      },
      status,
      'Send video',
    );
    submit.disabled = true;
    const list = el('div', undefined, 'recipients');
    if (friends.length > 4) {
      const search = el('input');
      search.type = 'search';
      search.placeholder = 'Find a friend';
      search.setAttribute('aria-label', search.placeholder);
      search.onkeydown = (e) => {
        if (e.key === 'Enter') e.preventDefault();
      };
      search.oninput = () => {
        const query = search.value.trim().toLocaleLowerCase();
        let matches = 0;
        for (const row of list.children) {
          row.hidden = !row.textContent.toLocaleLowerCase().includes(query);
          if (!row.hidden) matches++;
          else if (row.querySelector('input').checked) {
            row.querySelector('input').checked = false;
            selected = null;
            submit.disabled = true;
            submit.textContent = 'Send video';
          }
        }
        status.textContent = matches ? '' : 'No friends match that name.';
      };
      group.append(search);
    }
    group.append(list);
    for (const friend of friends) {
      const row = el('label', undefined, 'person');
      const radio = el('input');
      radio.type = 'radio';
      radio.name = 'friend';
      radio.value = friend.id;
      radio.required = true;
      radio.onchange = () => {
        selected = friend;
        submit.replaceChildren(icon('send'), el('span', `Send to ${friend.display_name}`));
        submit.disabled = false;
      };
      row.append(avatar(friend), el('span', friend.display_name), radio);
      list.append(row);
    }
    form.prepend(group);
    content.append(form);
    group.querySelector('input').focus();
  } catch (error) {
    status.textContent = error.message;
    content.append(button('Try again', () => chooseFriend(video), 'light'));
  }
}

// Party recommendations are optional. A failed lookup must not block other messages.
async function loadPartyThreads(container, signal) {
  try {
    const { parties } = await send({ type: 'PARTIES' });
    if (signal.aborted) return;
    for (const party of parties) {
      if (!party.friend) continue;
      if (!container.childElementCount) container.append(el('h3', 'Watch Party'));
      const row = button(undefined, () => openParty(party, openMessages), 'person');
      row.append(preview(party.youtube_id, party.title, 'With ' + party.friend.display_name));
      container.append(row);
    }
  } catch {
    if (!signal.aborted)
      container.append(
        button(
          'Retry loading Watch Party',
          () => {
            container.replaceChildren();
            return loadPartyThreads(container, signal);
          },
          'light',
        ),
      );
  }
}

export async function openMessages() {
  const { content, status, signal } = dialog(
    'Messages',
    'Only you and each friend can read these.',
  );
  status.textContent = 'Loading conversations…';
  try {
    const [{ friends }, data] = await Promise.all([
      send({ type: 'FRIENDS' }),
      send({ type: 'CONVERSATIONS' }),
    ]);
    if (signal.aborted) return;
    status.textContent = '';
    const { direct, videos } = conversations(friends, data);
    content.append(el('h3', 'Direct messages'));
    for (const { friend, message } of direct) {
      const row = button(undefined, () => openChat(friend), 'person');
      const text = el('span');
      text.append(
        el('strong', friend.display_name),
        el(
          'small',
          message
            ? (message.sender_id === data.userId ? 'You · ' : '') + message.body
            : 'Start a conversation',
        ),
      );
      row.append(avatar(friend), text);
      content.append(row);
    }
    if (!friends.length) content.append(button('Invite a friend', openFriends, 'light'));
    const parties = el('div', undefined, 'party-threads');
    content.append(parties, el('h3', 'Shared videos'));
    void loadPartyThreads(parties, signal);
    if (!videos.length) content.append(el('p', 'Videos you send and receive will appear here.'));
    for (const { friend, share, reply } of videos) {
      const sent = share.sender_id === data.userId;
      const row = button(undefined, () => openChat(friend, share.youtube_id, share.id), 'person');
      const who = (sent ? 'To ' : 'From ') + (friend?.display_name || 'Former friend');
      row.append(
        preview(
          share.youtube_id,
          share.title,
          who + ' · ' + (reply?.body || share.note || 'No replies yet'),
        ),
      );
      content.append(row);
    }
  } catch (error) {
    status.textContent = error.message;
    content.append(button('Try again', openMessages, 'light'));
  }
}

export function openChat(friend, videoId, shareId, initial) {
  const { content, status, signal } = dialog(
    friend?.display_name || 'Former friend',
    shareId ? 'Video replies' : 'Direct message',
  );
  const context = el('div');
  const list = el('div', undefined, 'messages');
  list.setAttribute('role', 'log');
  list.setAttribute('aria-label', 'Conversation');
  const back = button('All messages', openMessages, 'light');
  content.append(back, context, list);
  let previous,
    request = 0;
  async function refresh(data) {
    const version = ++request;
    data ??= await send(
      shareId ? { type: 'THREAD', id: shareId } : { type: 'MESSAGES', friend: friend.id },
    );
    if (signal.aborted || version !== request) return;
    if (shareId && data.share.youtube_id !== videoId)
      throw new Error('This thread belongs to another video.');
    const rows = shareId
      ? [
          { sender_id: data.share.sender_id, body: data.share.note || 'Shared a video.' },
          ...data.replies.map((r) => ({ ...r, sender_id: r.user_id })),
        ]
      : data.messages;
    const key = JSON.stringify(rows);
    if (previous === key) return;
    const pinned = list.scrollHeight - list.scrollTop - list.clientHeight < 50;
    previous = key;
    list.replaceChildren();
    for (const row of rows) {
      const mine = row.sender_id === data.userId;
      const bubble = el('div', row.body, mine ? 'bubble mine' : 'bubble');
      if (row.youtube_id) {
        const a = el('a', 'Watch video ↗');
        a.href = `https://www.youtube.com/watch?v=${row.youtube_id}`;
        bubble.append(el('br'), a);
      }
      list.append(bubble);
    }
    if (!rows.length) list.append(el('p', 'Start a private conversation.'));
    if (pinned) list.scrollTop = list.scrollHeight;
    if (videoId && !context.childElementCount) {
      const link = el('a');
      link.href =
        `https://www.youtube.com/watch?v=${videoId}` + (shareId ? '&ourtube_share=' + shareId : '');
      link.append(
        preview(
          videoId,
          data.share?.title || 'Video attached',
          shareId ? 'Watch and reply' : 'Sent with your message',
        ),
      );
      context.append(link);
    }
  }
  if (friend) {
    const { form, input } = composer(
      shareId ? 'Write a reply' : 'Write a message',
      async (body) => {
        if (!body) throw new Error('Write a message first.');
        await send(
          shareId
            ? { type: 'REPLY', id: shareId, body }
            : { type: 'MESSAGE', friend: friend.id, videoId, body },
        );
        if (signal.aborted) return;
        await refresh().catch(() => {
          status.textContent = 'Sent. Refreshing the conversation…';
        });
        list.scrollTop = list.scrollHeight;
      },
      status,
      shareId ? 'Reply' : 'Send',
    );
    input.required = true;
    content.append(form);
    input.focus();
  } else
    content.append(el('p', 'This conversation is read-only because you’re no longer friends.'));
  async function poll(data) {
    if (signal.aborted) return;
    if (!document.hidden) {
      try {
        await refresh(data);
      } catch (error) {
        status.textContent = error.message;
      }
    }
    if (!signal.aborted) timer = setTimeout(poll, 8000);
  }
  let timer;
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  void poll(initial);
}
