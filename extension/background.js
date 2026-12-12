import { createClient } from '@supabase/supabase-js';
import { check } from './worker/data.js';
import { runCommand, youtubePage } from './worker/commands.js';
const { APP_ORIGIN, SUPABASE_URL, SUPABASE_KEY } = __OURTUBE_CONFIG__;

const storageReady = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
const db = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: {
      getItem: async (key) => {
        await storageReady;
        return (await chrome.storage.local.get(key))[key] ?? null;
      },
      setItem: async (key, value) => {
        await storageReady;
        await chrome.storage.local.set({ [key]: value });
      },
      removeItem: async (key) => {
        await storageReady;
        await chrome.storage.local.remove(key);
      },
    },
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: true,
  },
});

async function user() {
  const data = check(await db.auth.getUser());
  if (!data?.user) throw new Error('Connect your OurTube account first.');
  return data.user;
}

function extensionSender(sender) {
  return (
    sender.id === chrome.runtime.id && (sender.url || '').startsWith(chrome.runtime.getURL(''))
  );
}

async function handle(message, sender) {
  const trusted = extensionSender(sender);
  const page = youtubePage(sender.url || sender.tab?.url);
  if (!trusted && !page) throw new Error('This page is not allowed.');
  if (message.type === 'OPEN_APP') {
    await chrome.tabs.create({
      url:
        message.view === 'friends'
          ? `${APP_ORIGIN}/app?view=friends`
          : `${APP_ORIGIN}/app?view=settings&extension=${chrome.runtime.id}`,
    });
    return {};
  }
  if (message.type === 'DISCONNECT') {
    if (!trusted) throw new Error('Use the extension menu to disconnect.');
    check(await db.auth.signOut({ scope: 'local' }));
    return {};
  }
  if (message.type === 'STATUS') {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    return { connected: !!data.session, userId: data.session?.user.id };
  }
  const account = await user();
  return runCommand({ db, userId: account.id, page, storage: chrome.storage.local }, message);
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  handle(message, sender)
    .then((result) => respond({ ok: true, ...result }))
    .catch((error) => respond({ ok: false, error: error.message }));
  return true;
});

chrome.runtime.onMessageExternal.addListener((message, sender, respond) => {
  let allowed = false;
  try {
    allowed = new URL(sender.url).origin === APP_ORIGIN;
  } catch {}
  if (!allowed || message.type !== 'OURTUBE_CONNECT') return false;
  (async () => {
    if (
      typeof message.session?.access_token !== 'string' ||
      typeof message.session?.refresh_token !== 'string'
    )
      throw new Error('Invalid session.');
    check(await db.auth.setSession(message.session));
    await user();
    return { ok: true };
  })()
    .then(respond)
    .catch((error) => respond({ ok: false, error: error.message }));
  return true;
});
