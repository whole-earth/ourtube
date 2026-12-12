import { memo, useLayoutEffect, useRef } from 'react';
import { revealLatest } from '../../shared/message-scroll.js';
import { party, videos, type Video } from '@/lib/demo';
import { Avatar, Thumbnail } from './landing-media';
import { Icon } from './landing-icon';
import styles from './landing-demo.module.css';

export type View = Video | 'inbox' | null;
export type Thread = { draft: string; replies: string[] };
export type Threads = Record<string, Thread>;

export function initialThreads(): Threads {
  return Object.fromEntries(
    videos.map((video) => [
      video.art,
      { draft: '', replies: video === party ? [party.reply] : [] },
    ]),
  );
}

export function latest(video: Video, thread: Thread) {
  const reply = thread.replies.at(-1);
  return reply ? 'You · ' + reply : video.note;
}

const MessageLog = memo(function MessageLog({
  video,
  replies,
}: {
  video: Video;
  replies: string[];
}) {
  const log = useRef<HTMLDivElement>(null);
  const previousCount = useRef(replies.length);
  useLayoutEffect(() => {
    if (log.current) revealLatest(log.current, replies.length > previousCount.current);
    previousCount.current = replies.length;
  }, [replies]);
  return (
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
  );
});

export function Conversation({
  video,
  thread,
  update,
}: {
  video: Video;
  thread: Thread;
  update: (thread: Thread) => void;
}) {
  const { draft, replies } = thread;
  return (
    <div className={styles.conversation}>
      <MessageLog video={video} replies={replies} />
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

export function MessageDialog({
  view,
  setView,
  threads,
  children,
}: {
  view: NonNullable<View>;
  setView: (view: View) => void;
  threads: Threads;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = view === 'inbox' ? null : view;
  // Show the requested view with its scroll position and focus settled before paint.
  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    if (!modal.open) modal.showModal();
    const log = modal.querySelector('[role="log"]');
    if (log) revealLatest(log, false);
    modal
      .querySelector<HTMLElement>(view === 'inbox' ? 'nav button' : 'input')
      ?.focus({ preventScroll: true });
  }, [view]);

  return (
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
            {children}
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
                  <small>{latest(video, threads[video.art])}</small>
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
  );
}
