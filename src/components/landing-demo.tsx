'use client';

import { useRef, useState } from 'react';
import { videos } from '@/lib/demo';
import styles from './landing-demo.module.css';

type Video = (typeof videos)[number];

function Thumbnail({ video }: { video: Video }) {
  return (
    <span className={styles.thumbnail} style={{ backgroundImage: `url(/demo/${video.art}.webp)` }}>
      <span className={styles.channel}>{video.channel}</span>
      <span className={styles.duration}>{video.duration}</span>
    </span>
  );
}

function Conversation({ video }: { video: Video }) {
  const [messages, setMessages] = useState([video.reply]);
  const [draft, setDraft] = useState('');
  const log = useRef<HTMLDivElement>(null);
  return (
    <div className={styles.conversation}>
      <div
        ref={log}
        className={styles.log}
        role="log"
        aria-label={`Conversation with ${video.friend}`}
      >
        <div>{video.note}</div>
        {messages.map((message, index) => (
          <div key={index} className={styles.mine}>
            {message}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          setMessages([...messages, draft.trim()]);
          setDraft('');
          requestAnimationFrame(() => {
            if (log.current) log.current.scrollTop = log.current.scrollHeight;
          });
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={180}
          aria-label={`Message ${video.friend} about ${video.title}`}
          placeholder={`Message ${video.friend}…`}
        />
        <button disabled={!draft.trim()} aria-label={`Send message to ${video.friend}`}>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 20V4m-7 7 7-7 7 7" />
          </svg>
        </button>
      </form>
    </div>
  );
}

function Share({ video }: { video: Video }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <article>
      <button
        className={styles.video}
        onClick={() => dialog.current?.showModal()}
        aria-label={`Message ${video.friend} about ${video.title}`}
      >
        <Thumbnail video={video} />
        <strong>{video.title}</strong>
        <span className={styles.note}>
          <b>{video.friend}</b>
          {video.note}
        </span>
      </button>
      <dialog ref={dialog} className={styles.thread} aria-label={`Replies to ${video.title}`}>
        <header>
          <strong>{video.friend}</strong>
          <button onClick={() => dialog.current?.close()} aria-label="Close message preview">
            ×
          </button>
        </header>
        <Thumbnail video={video} />
        <h3>{video.title}</h3>
        <Conversation video={video} />
        <small>Demo messages stay on this page.</small>
      </dialog>
    </article>
  );
}

export function LandingDemo() {
  const party = videos[3];
  return (
    <figure className={styles.demo} id="demo">
      <header>
        <h2>From your friends</h2>
        <span>Interactive demo</span>
      </header>
      <div className={styles.grid}>
        {videos.slice(0, 3).map((video) => (
          <Share key={video.art} video={video} />
        ))}
      </div>
      <section className={styles.party}>
        <Thumbnail video={party} />
        <div className={styles.pick}>
          <p>
            Watch Party <span>with {party.friend}</span>
          </p>
          <h3>{party.title}</h3>
          <small>A pick based on your shared interest in tailoring and vintage fashion.</small>
        </div>
        <Conversation video={party} />
      </section>
      <figcaption>
        Open a video to reply. These are sample conversations, visible only to you.
      </figcaption>
    </figure>
  );
}
