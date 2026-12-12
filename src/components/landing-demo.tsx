'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { revealLatest } from '../../shared/message-scroll.js';
import { HowItWorks } from './landing-features';
import { videos, party, shares } from '@/lib/demo';
import { Icon } from './landing-icon';
import styles from './landing-demo.module.css';

type Video = (typeof videos)[number];
type Thread = { draft: string; replies: string[] };

function Avatar({ friend }: { friend: string }) {
  return (
    <span
      aria-hidden="true"
      className={styles.avatar}
      style={{ backgroundImage: `url(/demo/avatars/${friend.toLowerCase()}.webp)` }}
    />
  );
}

function Thumbnail({ video, pinned = false }: { video: Video; pinned?: boolean }) {
  return (
    <span className={styles.thumbnail} style={{ backgroundImage: `url(/demo/${video.art}.webp)` }}>
      {pinned && (
        <span className={styles.pin}>
          <Avatar friend={video.friend} />
          {video.friend}
        </span>
      )}
    </span>
  );
}

function Conversation({
  video,
  thread,
  update,
}: {
  video: Video;
  thread: Thread;
  update: (thread: Thread) => void;
}) {
  const { draft, replies } = thread;
  const log = useRef<HTMLDivElement>(null);
  const previousCount = useRef(replies.length);
  useLayoutEffect(() => {
    if (log.current) revealLatest(log.current, replies.length > previousCount.current);
    previousCount.current = replies.length;
  }, [replies]);
  return (
    <div className={styles.conversation}>
      <div
        className={styles.log}
        role="log"
        aria-label={`Conversation with ${video.friend}`}
        ref={log}
      >
        <div className={styles.received}>
          <Avatar friend={video.friend} />
          <span>{video.note}</span>
        </div>
        {replies.map((message, index) => (
          <div key={index} className={styles.mine} dir="auto">
            {message}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) update({ draft: '', replies: [...replies, draft.trim()] });
          e.currentTarget.querySelector('input')?.focus({ preventScroll: true });
        }}
      >
        <input
          value={draft}
          onChange={(e) => update({ ...thread, draft: e.target.value })}
          maxLength={180}
          aria-label={`Message ${video.friend} about ${video.title}`}
          placeholder={`Message ${video.friend}…`}
        />
        <button disabled={!draft.trim()} aria-label={`Send message to ${video.friend}`}>
          <Icon name="forward" size={18} />
        </button>
      </form>
    </div>
  );
}

export function LandingDemo() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<Video | 'inbox' | null>(null);
  const selected = view === 'inbox' ? null : view;
  const [threads, setThreads] = useState<Record<string, Thread>>(() =>
    Object.fromEntries(
      videos.map((video) => [
        video.art,
        { draft: '', replies: video === party ? [party.reply] : [] },
      ]),
    ),
  );
  // Show the requested view with its scroll position and focus settled before paint.
  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!view || !modal) return;
    if (!modal.open) modal.showModal();
    const log = modal.querySelector('[role="log"]');
    if (log) revealLatest(log, false);
    modal
      .querySelector<HTMLElement>(view === 'inbox' ? 'nav button' : 'input')
      ?.focus({ preventScroll: true });
  }, [view]);

  function conversation(video: Video) {
    return (
      <Conversation
        video={video}
        thread={threads[video.art]}
        update={(thread) => setThreads((current) => ({ ...current, [video.art]: thread }))}
      />
    );
  }
  function latest(video: Video) {
    const reply = threads[video.art].replies.at(-1);
    return reply ? 'You · ' + reply : video.note;
  }
  return (
    <>
      <figure className={styles.demo} id="demo" aria-label="Interactive demo">
        <section className={styles.panel}>
          <header>
            <h2>
              <Icon name="friends" size={22} />
              From your friends
            </h2>
            <button className={styles.messages} onClick={() => setView('inbox')}>
              <Icon name="chat" size={16} />
              Messages
            </button>
          </header>
          <div className={styles.grid}>
            {shares.map((video) => (
              <button
                key={video.art}
                className={styles.video}
                onClick={() => setView(video)}
                aria-label={`Message ${video.friend} about ${video.title}`}
              >
                <Thumbnail video={video} pinned />
                <strong>{video.title}</strong>
                <span className={styles.note}>
                  <Icon name="chat" size={15} />
                  <span>{latest(video)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className={styles.panel}>
          <header>
            <h2>
              <Icon name="party" size={22} />
              Watch Party
            </h2>
            <button
              className={styles.with}
              onClick={() => setView(party)}
              aria-label={`Open Watch Party chat with ${party.friend}`}
            >
              <Avatar friend={party.friend} />
              With {party.friend}
              <Icon name="arrow" size={15} />
            </button>
          </header>
          <div className={styles.party}>
            <button className={styles.pick} onClick={() => setView(party)}>
              <Thumbnail video={party} />
              <span>
                <strong>{party.title}</strong>
                <small>{party.reason}</small>
              </span>
            </button>
            {conversation(party)}
          </div>
        </section>
        <dialog
          ref={dialog}
          onClose={() => setView(null)}
          className={styles.thread}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
          aria-describedby="demo-notice"
          aria-label={selected ? `Replies to ${selected.title}` : 'Messages'}
        >
          <div className={styles.sheet}>
            <header>
              {selected ? (
                <>
                  <button onClick={() => setView('inbox')} aria-label="All messages">
                    <Icon name="back" />
                  </button>
                  <Avatar friend={selected.friend} />
                  <strong>{selected.friend}</strong>
                </>
              ) : (
                <h2>Messages</h2>
              )}
              <button onClick={() => dialog.current?.close()} aria-label="Close message preview">
                <Icon name="close" />
              </button>
            </header>
            {selected ? (
              <>
                <div className={styles.context}>
                  <Thumbnail video={selected} />
                  <span>
                    <small>{selected === party ? 'Watch Party' : 'Shared video'}</small>
                    <strong>{selected.title}</strong>
                  </span>
                </div>
                {conversation(selected)}
              </>
            ) : (
              <nav aria-label="Video conversations">
                {videos.map((video) => (
                  <button key={video.art} onClick={() => setView(video)}>
                    <Avatar friend={video.friend} />
                    <span>
                      <strong>
                        {video.friend}
                        {video === party && ' · Watch Party'}
                      </strong>
                      <small>{latest(video)}</small>
                    </span>
                    <Thumbnail video={video} />
                    <Icon name="next" size={15} />
                  </button>
                ))}
              </nav>
            )}
          </div>
          <small id="demo-notice" className={styles.notice}>
            <Icon name="lock" size={13} /> Demo messages stay on this page.
          </small>
        </dialog>
        <figcaption className={styles.notice}>
          <Icon name="lock" size={13} />
          Interactive demo · Messages stay on this page.
        </figcaption>
      </figure>
      <HowItWorks onMessage={setView} />
    </>
  );
}
