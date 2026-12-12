import { useState } from 'react';
import type { Account, AccountActions, Profile } from '@/lib/types';
import { Card, Input } from './controls';
import styles from './ourtube.module.css';
type Runtime = {
  sendMessage: (
    id: string,
    message: unknown,
    callback: (response?: { ok?: boolean; error?: string }) => void,
  ) => void;
  lastError?: { message?: string };
};

type Props = AccountActions & { account: Account; extension: string; google: () => Promise<void> };
export function Settings({ account, extension, db, run, setNotice, refresh, busy, google }: Props) {
  const { user, profile } = account;
  const [confirmation, setConfirmation] = useState('');
  const [name, setName] = useState(profile.display_name);
  const [connected, setConnected] = useState(false);
  async function update(values: Partial<Profile>) {
    await run(async () => {
      const { error } = await db.from('profiles').update(values).eq('id', user.id);
      if (error) throw error;
      await refresh();
      setNotice('Saved.');
    });
  }
  async function connect() {
    await run(async () => {
      if (!/^[a-p]{32}$/.test(extension))
        throw new Error('Open the extension and choose Connect account.');
      const runtime = (window as unknown as { chrome?: { runtime?: Runtime } }).chrome?.runtime;
      if (!runtime?.sendMessage)
        throw new Error('Open this page in Chrome with the extension installed.');
      const { data } = await db.auth.getSession();
      if (!data.session) throw new Error('Create your account first.');
      await new Promise<void>((resolve, reject) =>
        runtime.sendMessage(
          extension,
          {
            type: 'OURTUBE_CONNECT',
            session: {
              access_token: data.session!.access_token,
              refresh_token: data.session!.refresh_token,
            },
          },
          (response) => {
            if (runtime.lastError) return reject(new Error(runtime.lastError.message));
            if (!response?.ok) return reject(new Error(response?.error || 'Connection failed.'));
            resolve();
          },
        ),
      );
      setConnected(true);
      setNotice('Extension connected. Open YouTube.');
    });
  }

  return (
    <>
      {extension && (
        <Card>
          <h2>Connect OurTube</h2>
          {connected ? (
            <a href="https://www.youtube.com/">Open YouTube →</a>
          ) : (
            <>
              <p>
                Connect as <strong>{profile.display_name}</strong> to send videos and read messages
                on YouTube. Only continue if you just opened this page from the OurTube toolbar
                icon.
              </p>
              <button disabled={busy} onClick={() => void connect()}>
                Connect this account to the extension
              </button>
            </>
          )}
        </Card>
      )}
      <Card>
        <h1>Settings</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void update({ display_name: name.trim() });
          }}
        >
          <label>
            Display name
            <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} />
          </label>
          <button disabled={busy || !name.trim() || name.trim() === profile.display_name}>
            Save
          </button>
        </form>
        {user.is_anonymous ? (
          <>
            <small>Clearing browser data will remove access to this guest account.</small>
            {process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true' && (
              <button disabled={busy} onClick={() => void google()}>
                Connect Google
              </button>
            )}
          </>
        ) : (
          <p>{user.email}</p>
        )}
      </Card>
      <Card>
        <h2>Extension</h2>
        <p>Friend avatars, messages, and Watch Party live right on YouTube.</p>
        <a className={styles.download} href="/extension.zip" download>
          Download Chrome extension
        </a>
        <ol>
          <li>Unzip the download.</li>
          <li>
            Open <code>chrome://extensions</code>, enable Developer mode.
          </li>
          <li>Load unpacked → choose the unzipped folder.</li>
          <li>Open the OurTube toolbar icon → Connect account.</li>
        </ol>
      </Card>
      <Card>
        <h2>Permissions</h2>
        {(
          [
            {
              key: 'track_watches',
              title: 'Remember videos I watch',
              text: 'While the extension is active, save videos after 15 seconds of playback (or halfway through a shorter video).',
            },
            {
              key: 'share_history',
              title: 'Show friends what I’ve watched',
              text: 'Your avatar appears on matching videos. Only accepted friends can see these matches.',
            },
            {
              key: 'ai_recommendations',
              title: 'Automatic Watch Party',
              text: 'When both friends opt in, send up to 12 shared video titles and channels to OpenAI for a web search recommendation. Requires watched-video sharing.',
            },
          ] as const
        ).map((option) => (
          <label className={styles.permission} key={option.key}>
            <Input
              type="checkbox"
              role="switch"
              aria-label={option.title}
              checked={profile?.[option.key] || false}
              disabled={busy}
              onChange={(e) => void update({ [option.key]: e.target.checked })}
            />
            <span>
              <strong>{option.title}</strong>
              <small>{option.text}</small>
            </span>
          </label>
        ))}
        <p>
          <a href="https://www.youtube.com/feed/history" target="_blank" rel="noreferrer">
            Import older history on YouTube ↗
          </a>
        </p>
        <button
          className={styles.quiet}
          disabled={busy}
          onClick={() =>
            void run(async () => {
              if (
                !window.confirm(
                  'Delete all saved watch history? Enabled tracking will still save future views.',
                )
              )
                return;
              const { error } = await db.from('watch_history').delete().eq('user_id', user.id);
              if (error) throw error;
              setNotice('Imported and recorded history deleted.');
            })
          }
        >
          Delete saved watch history
        </button>
      </Card>
      <Card>
        <h2>Account</h2>
        {!user.is_anonymous && (
          <button
            className={styles.quiet}
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const { error } = await db.auth.signOut();
                if (error) throw error;
                await refresh();
              })
            }
          >
            Sign out
          </button>
        )}
        <details>
          <summary>Delete account</summary>
          <p>
            This permanently deletes your profile, friendships, messages, and saved watch history.
            Type DELETE to confirm.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const { error } = await db.functions.invoke('delete-account', {
                  body: { confirmation },
                });
                if (error) throw error;
                await db.auth.signOut({ scope: 'local' });
                setConfirmation('');
                await refresh();
                setNotice('Your account was deleted.');
              });
            }}
          >
            <label>
              Confirmation
              <Input
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                autoComplete="off"
              />
            </label>
            <button className={styles.danger} disabled={busy || confirmation !== 'DELETE'}>
              Permanently delete my account
            </button>
          </form>
        </details>
      </Card>
    </>
  );
}
