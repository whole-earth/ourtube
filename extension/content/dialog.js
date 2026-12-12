import { iconButton, el, shadow, focusedControl } from './ui.js';

let current;
export function closeDialog(restore = true) {
  if (!current) return;
  const { host, trigger, controller } = current;
  current = null;
  controller.abort();
  host.remove();
  if (restore && trigger?.isConnected) trigger.focus({ preventScroll: true });
}

export function dialog(title, subtitle) {
  const trigger = current?.trigger || focusedControl();
  closeDialog(false);
  const controller = new AbortController();
  const host = el('aside');
  host.id = 'ourtube-chat';
  current = { host, trigger, controller };
  const root = shadow(host);
  const box = el('section', undefined, 'dialog');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', title);
  box.tabIndex = -1;
  const header = el('header');
  const heading = el('div');
  heading.append(el('strong', title));
  if (subtitle) heading.append(el('small', subtitle));
  const close = iconButton('close', 'Close', () => closeDialog(), 'close');
  header.append(heading, close);
  const content = el('div', undefined, 'content');
  const status = el('p', undefined, 'status');
  status.setAttribute('role', 'status');
  box.append(header, content, status);
  root.append(box);
  // Keep typing and playback shortcuts separate.
  for (const event of ['keydown', 'keyup', 'keypress'])
    box.addEventListener(event, (e) => {
      e.stopPropagation();
      if (e.type === 'keydown' && e.key === 'Escape') {
        e.preventDefault();
        closeDialog();
      }
    });
  document.body.append(host);
  box.focus({ preventScroll: true });
  return { content, status, signal: controller.signal };
}
