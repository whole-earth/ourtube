'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Brand } from './brand';

import { getSupabase } from '@/lib/supabase';
import styles from './ourtube.module.css';
import { loadAccount } from '@/lib/account';
import type { Account } from '@/lib/types';
import { inviteLink, inviteId, rememberSetup, setupParams } from '@/lib/invites';
import { Friends } from './friends';
import { Settings } from './settings';
import { Card, Input } from './controls';

export function OurTube() {
  const [account, setAccount] = useState<Account | null>(null);
  const user = account?.user;
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [view, setView] = useState<'friends' | 'settings'>('friends');
  const [extension, setExtension] = useState('');
  const [invite, setInvite] = useState('');
  const loadedUser = useRef('');
  const version = useRef<symbol | null>(null);
  const db = getSupabase();
  const refresh = useCallback(async () => {
    const request = Symbol();
    version.current = request;
    if (!db) throw new Error('Account service is not configured.');
    const {
      data: { session },
      error,
    } = await db.auth.getSession();
    if (request !== version.current) return;
    if (error) throw error;
    const id = session?.user.id || '';
    if (id !== loadedUser.current) {
      setAccount(null);
      setName('');
    }
    const next = session ? await loadAccount(db, session.user, id !== loadedUser.current) : null;
    if (request !== version.current) return;
    loadedUser.current = id;
    setAccount(next);
    setReady(true);
  }, [db]);

  useEffect(() => {
    const params = setupParams();
    let active = true;
    function reload() {
      if (active)
        void refresh().catch((e) => {
          if (active) {
            setError(e.message);
            setReady(true);
          }
        });
    }
    queueMicrotask(() => {
      if (!active) return;
      setView(['account', 'settings'].includes(params.get('view') || '') ? 'settings' : 'friends');
      const person = params.get('person') || '';
      const id = inviteId(person, location.origin);
      setInvite(id ? inviteLink(location.origin, id) : person);
      setExtension(params.get('extension') || '');
      reload();
    });
    const subscription = db?.auth.onAuthStateChange((event) => {
      if (event !== 'INITIAL_SESSION') setTimeout(reload, 0);
    }).data.subscription;
    const timer = setInterval(() => {
      if (!document.hidden && loadedUser.current) reload();
    }, 15000);
    window.addEventListener('focus', reload);
    return () => {
      active = false;
      version.current = null;
      subscription?.unsubscribe();
      clearInterval(timer);
      window.removeEventListener('focus', reload);
    };
  }, [refresh, db]);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : typeof e === 'object' && e && 'message' in e
            ? String(e.message)
            : 'Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function google() {
    await run(async () => {
      if (!db) throw new Error('Sign-in unavailable.');
      rememberSetup(invite, extension);
      const args = {
        provider: 'google' as const,
        options: { redirectTo: `${window.location.origin}/app?view=account` },
      };
      const result = user?.is_anonymous
        ? await db.auth.linkIdentity(args)
        : await db.auth.signInWithOAuth(args);
      if (result.error) throw result.error;
    });
  }
  async function guest() {
    await run(async () => {
      if (!name.trim()) throw new Error('Enter your name.');
      const result = await db!.auth.signInAnonymously({
        options: { data: { display_name: name.trim() } },
      });
      if (result.error) throw result.error;
      await refresh();
    });
  }
  const navigate = (next: 'friends' | 'settings') => {
    setError('');
    setNotice('');
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.set('view', next);
    window.history.replaceState(window.history.state, '', url);
  };
  return (
    <main className={styles.app}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          <Brand />
        </Link>
        <a href="https://www.youtube.com/" target="_blank" rel="noreferrer">
          Open YouTube ↗
        </a>
      </header>
      {user && (
        <nav className={styles.tabs} aria-label="Account pages">
          <button
            aria-current={view === 'friends' ? 'page' : undefined}
            onClick={() => navigate('friends')}
          >
            Friends
          </button>
          <button
            aria-current={view === 'settings' ? 'page' : undefined}
            onClick={() => navigate('settings')}
          >
            Settings
          </button>
        </nav>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      )}
      {!ready ? (
        <p>Loading…</p>
      ) : !user ? (
        <Card className={styles.signup}>
          <h1>
            {invite
              ? 'You got a friend invite.'
              : extension
                ? 'Connect your extension.'
                : 'YouTube, with your friends.'}
          </h1>
          <p>
            {invite
              ? 'Sign in or start a guest profile. You’ll review the invite before sending a request.'
              : extension
                ? 'Sign in to use your OurTube account on YouTube.'
                : 'Add friends, send videos and keep the conversation going on YouTube.'}
          </p>
          {process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true' && (
            <>
              <button disabled={busy || !db} onClick={() => void google()}>
                Continue with Google
              </button>
              <div className={styles.or}>
                <span>or</span>
              </div>
            </>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void guest();
            }}
          >
            <label>
              Your name
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={40}
                autoComplete="name"
              />
            </label>
            <button
              className={
                process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true' ? styles.quiet : undefined
              }
              disabled={busy || !db}
            >
              Start a guest profile
            </button>
          </form>
          <small>
            Guest access is tied to this browser. Clearing browser data will remove access.
          </small>
        </Card>
      ) : account && db ? (
        view === 'friends' ? (
          <Friends
            key={user.id}
            account={account}
            db={db}
            refresh={refresh}
            busy={busy}
            run={run}
            setNotice={setNotice}
            invite={invite}
            setInvite={setInvite}
          />
        ) : (
          <Settings
            key={user.id}
            account={account}
            db={db}
            refresh={refresh}
            busy={busy}
            run={run}
            setNotice={setNotice}
            extension={extension}
            google={google}
          />
        )
      ) : null}
    </main>
  );
}
