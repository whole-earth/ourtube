const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export function inviteId(value: string, origin: string) {
  const input = value.trim();
  if (uuid.test(input)) return input.toLowerCase();
  try {
    const url = new URL(input);
    const person = url.searchParams.get('person') || '';
    if (
      url.origin === origin &&
      url.pathname === '/app' &&
      !url.username &&
      !url.password &&
      uuid.test(person)
    )
      return person.toLowerCase();
  } catch {
    /* Incomplete or malformed invite. */
  }
  return null;
}

export function inviteLink(origin: string, id: string) {
  return `${origin}/app?person=${id}`;
}

// Use the existing allowlisted callback. Only carry the invite and extension ID
// across the same-tab OAuth round trip, never tokens or an arbitrary return URL.
const returnKey = 'ourtube:setup';
export function rememberSetup(person: string, extension: string) {
  const params = new URLSearchParams();
  const id = inviteId(person, location.origin);
  if (id) params.set('person', id);
  if (/^[a-p]{32}$/.test(extension)) params.set('extension', extension);
  sessionStorage.setItem(returnKey, params.toString());
}
export function setupParams() {
  const url = new URL(location.href);
  const params = url.searchParams;
  if (params.get('view') === 'account') {
    const saved = new URLSearchParams(sessionStorage.getItem(returnKey) || '');
    sessionStorage.removeItem(returnKey);
    for (const key of ['person', 'extension']) {
      if (!params.has(key) && saved.has(key)) params.set(key, saved.get(key)!);
    }
    if (params.has('person')) params.set('view', 'friends');
    history.replaceState(history.state, '', url);
  }
  return params;
}
