import { revealLatest } from '../../shared/message-scroll.js';
import { avatar, button, el, icon, send } from './ui.js';
import { dialog } from './dialog.js';

export function openParty(party, back) {
  const { content, signal } = dialog('Watch Party with ' + party.friend.display_name, party.title);
  if (back) content.append(button('All messages', back, 'light'));
  content.append(partyChat(party, signal));
}

// The same thread follows the pair from the recommendation to the video.
// Keep drafts and requests local to this surface and account.
export function partyChat(party, signal) {
  const friend = party.friend;
  const chat = el('div', undefined, 'party-chat');
  const log = el('div', undefined, 'party-log');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-label', 'Watch Party with ' + friend.display_name);
  log.tabIndex = 0;
  const form = el('form');
  const input = el('input');
  input.maxLength = 1000;
  input.autocomplete = 'off';
  input.placeholder = 'Message ' + friend.display_name.split(' ')[0] + '…';
  input.setAttribute('aria-label', 'Party message to ' + friend.display_name);
  const submit = el('button');
  submit.setAttribute('aria-label', 'Send party message');
  submit.append(icon('forward'));
  const status = el('div', undefined, 'party-error');
  status.setAttribute('role', 'status');
  form.append(input, submit);
  chat.append(log, form, status);
  for (const event of ['keydown', 'keyup', 'keypress'])
    input.addEventListener(event, (e) => {
      if (e.key !== 'Escape') e.stopPropagation();
    });

  let previous,
    timer,
    loading = false,
    sending = false,
    revision = 0;
  function validate() {
    submit.disabled = sending || !input.value.trim();
  }
  input.oninput = validate;
  validate();

  function render({ userId, messages }) {
    const key = messages.map((m) => m.id).join(',');
    if (previous === key) return;
    const follow =
      previous === undefined || log.scrollHeight - log.clientHeight - log.scrollTop < 12;
    const appended = previous !== undefined && messages.length > 0;
    previous = key;
    log.replaceChildren();
    if (!messages.length) log.append(el('span', 'Pick a time to watch together.', 'party-empty'));
    for (const message of messages) {
      const mine = message.user_id === userId;
      const row = el('div', undefined, mine ? 'line mine' : 'line');
      if (!mine) row.append(avatar(friend));
      const bubble = el('span', message.body, 'bubble');
      bubble.setAttribute('dir', 'auto');
      const author = mine ? 'You' : friend.display_name;
      bubble.title = author + ' · ' + new Date(message.created_at).toLocaleString();
      row.append(bubble);
      log.append(row);
    }
    if (follow) revealLatest(log, appended);
  }
  async function refresh() {
    if (signal.aborted || document.hidden || sending || loading) return;
    const request = revision;
    loading = true;
    try {
      const thread = await send({ type: 'PARTY_THREAD', id: party.id });
      if (signal.aborted || request !== revision) return;
      render(thread);
      if (!input.value) status.textContent = '';
    } catch {
      if (request === revision) status.textContent = 'Couldn’t load party chat.';
    } finally {
      loading = false;
      if (request !== revision && !sending) void refresh();
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled || signal.aborted) return;
    revision++;
    input.readOnly = sending = true;
    validate();
    status.textContent = '';
    try {
      await send({ type: 'PARTY_MESSAGE', id: party.id, body: input.value.trim() });
      input.value = '';
      log.scrollTop = log.scrollHeight;
    } catch {
      status.textContent = 'Message couldn’t send. Try again.';
    } finally {
      input.readOnly = sending = false;
      validate();
    }
    if (!signal.aborted) {
      if (form.matches(':focus-within')) input.focus({ preventScroll: true });
      if (!input.value) void refresh();
    }
  };
  const observer = new IntersectionObserver(([entry]) => {
    clearInterval(timer);
    if (!entry.isIntersecting || signal.aborted) return;
    void refresh();
    timer = setInterval(refresh, 8000);
  });
  observer.observe(chat);
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect();
      clearInterval(timer);
    },
    { once: true },
  );
  return chat;
}
