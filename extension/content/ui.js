import { paths } from '../../shared/icons.js';
import theme from '../../shared/theme.css';
import css from './ui.css';
import partyCss from './party.css';
import { avatarUrl, pillColor } from '../../shared/avatar.js';
const sheet = new CSSStyleSheet();
sheet.replaceSync(theme + css + partyCss);
const roots = new WeakMap();
export function focusedControl() {
  const active = document.activeElement;
  return roots.get(active)?.activeElement || active;
}
export function shadow(host) {
  const root = host.attachShadow({ mode: 'closed' });
  root.adoptedStyleSheets = [sheet];
  roots.set(host, root);
  return root;
}
export const send = async (message) => {
  const result = await chrome.runtime.sendMessage(message);
  if (!result?.ok) throw new Error(result?.error || 'Reconnect OurTube in the extension menu.');
  return result;
};
export const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
export function button(text, fn, cls) {
  const b = el('button', text, cls);
  b.type = 'button';
  b.onclick = async () => {
    try {
      const pending = fn();
      if (!pending) return;
      b.disabled = true;
      await pending;
    } catch (e) {
      const status = b.getRootNode().querySelector('[role=status]');
      if (status) status.textContent = e.message;
    } finally {
      if (b.disabled) b.disabled = false;
    }
  };
  return b;
}
export function avatar(friend) {
  const name = friend.display_name || 'Friend';
  const initial = [...name][0].toUpperCase();
  const node = el('span', initial, 'avatar');
  node.setAttribute('aria-hidden', 'true');
  node.style.background = pillColor(friend.id || friend.user_id);
  const url = avatarUrl(friend.avatar_url);
  if (url) {
    const img = el('img');
    img.src = url;
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => (node.textContent = initial);
    node.replaceChildren(img);
  }
  return node;
}
export function pill(friend, fn, watched = true) {
  const b = button(undefined, fn, 'pill');
  b.append(avatar(friend));
  const name = friend.display_name || 'Friend';
  b.title = watched ? `${name} watched this · Message` : `Message ${name}`;
  b.setAttribute('aria-label', `Message ${name}`);
  return b;
}
export function preview(id, title, subtitle) {
  const row = el('div', undefined, 'preview');
  const img = el('img');
  img.alt = '';
  img.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  const copy = el('span');
  copy.append(el('strong', title || 'YouTube video'), el('small', subtitle));
  row.append(img, copy);
  return row;
}
export const openFriends = () => send({ type: 'OPEN_APP', view: 'friends' });

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
export function iconButton(name, label, action, cls = 'round') {
  const control = button(undefined, action, cls);
  control.setAttribute('aria-label', label);
  control.title = label;
  control.append(icon(name));
  return control;
}
