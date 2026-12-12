'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { avatarPath, shares, type Video } from '@/lib/demo';
import { Icon } from './landing-icon';
import styles from './landing-features.module.css';

export const HowItWorks = memo(function HowItWorks({
  onMessage,
}: {
  onMessage: (video: Video) => void;
}) {
  return (
    <section id="features" className={styles.features}>
      <h2>How it works</h2>
      <ul>
        <li>
          <div className={styles.art}>
            <div className={styles.faces}>
              {shares.map((video) => (
                <button
                  key={video.art}
                  className={styles.face}
                  aria-label={`Open ${video.friend}’s conversation`}
                  onClick={() => onMessage(video)}
                >
                  <span
                    className={styles.portrait}
                    style={{
                      backgroundImage: `url(${avatarPath(video.friend)})`,
                    }}
                  />
                  <span className={styles.name}>{video.friend}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3>See who watched</h3>
            <p>
              Friends’ photos appear on videos they’ve seen. Select a photo to start a private chat.
            </p>
          </div>
        </li>
        <li>
          <div className={styles.art}>
            <SendExample />
          </div>
          <div>
            <h3>Share a video</h3>
            <p>
              Choose Send below the player, pick a friend and add a note. They can reply from
              YouTube Home.
            </p>
          </div>
        </li>
        <li>
          <div className={styles.art}>
            <ReactionExample />
          </div>
          <div>
            <h3>Watch together</h3>
            <p>
              Opt in together for a Watch Party pick. Chat while you watch, each at your own pace.
            </p>
          </div>
        </li>
      </ul>
    </section>
  );
});

function SendExample() {
  const [flight, setFlight] = useState(0);
  return (
    <button
      className={styles.send}
      aria-label="Send · Preview animation"
      onClick={() => setFlight((n) => n + 1)}
    >
      <span key={flight} className={flight ? styles.launch : undefined}>
        <Icon name="send" size={20} />
      </span>
      Send
    </button>
  );
}

const reactions = [
  ['❤️', 'Heart'],
  ['👍', 'Thumbs up'],
  ['😂', 'Laugh'],
  ['🔥', 'Fire'],
  ['👀', 'Eyes'],
];

function ReactionExample() {
  const [reaction, setReaction] = useState('');
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const picker = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const group = picker.current;
    const current = group?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    (current ?? group?.querySelector('button'))?.focus({ preventScroll: true });
    function dismiss(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !picker.current?.contains(event.target) &&
        !trigger.current?.contains(event.target)
      )
        setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div
      className={styles.chat}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) close();
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        className={styles.ready}
        aria-label={reaction ? `Ready? Change reaction ${reaction}` : 'Ready? Add reaction'}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Ready?
        <span className={styles.smile}>
          <Icon name="smile" size={18} />
        </span>
        <span className={styles.reaction} aria-hidden="true" data-visible={Boolean(reaction)}>
          {reactions.map(([emoji]) => (
            <span key={emoji} data-active={reaction === emoji}>
              {emoji}
            </span>
          ))}
        </span>
      </button>
      <div
        ref={picker}
        role="group"
        aria-label="React to Ready?"
        className={styles.picker}
        inert={!open}
        aria-hidden={!open}
      >
        {reactions.map(([emoji, label]) => (
          <button
            key={emoji}
            aria-label={label}
            aria-pressed={reaction === emoji}
            onClick={() => {
              setReaction(reaction === emoji ? '' : emoji);
              close();
            }}
          >
            <span>{emoji}</span>
          </button>
        ))}
      </div>
      <span className={styles.answer}>Hit play!</span>
    </div>
  );
}
