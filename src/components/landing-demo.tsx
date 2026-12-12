'use client';

import { memo, useState } from 'react';
import { party, shares, type Video } from '@/lib/demo';
import { Conversation, initialThreads, latest, MessageDialog, type View } from './landing-chat';
import { HowItWorks } from './landing-features';
import { Icon } from './landing-icon';
import { Avatar, Thumbnail } from './landing-media';
import styles from './landing-demo.module.css';

const SharedVideo = memo(function SharedVideo({
  video,
  preview,
  onMessage,
}: {
  video: Video;
  preview: string;
  onMessage: (video: Video) => void;
}) {
  return (
    <button
      className={styles.video}
      onClick={() => onMessage(video)}
      aria-label={`Message ${video.friend} about ${video.title}`}
    >
      <Thumbnail video={video} pinned />
      <strong>{video.title}</strong>
      <span className={styles.note}>
        <Icon name="chat" size={15} />
        <span>{preview}</span>
      </span>
    </button>
  );
});

export function LandingDemo() {
  const [view, setView] = useState<View>(null);
  const [threads, setThreads] = useState(initialThreads);

  function conversation(video: Video) {
    return (
      <Conversation
        video={video}
        thread={threads[video.art]}
        update={(thread) => setThreads((current) => ({ ...current, [video.art]: thread }))}
      />
    );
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
              <SharedVideo
                key={video.art}
                video={video}
                preview={latest(video, threads[video.art])}
                onMessage={setView}
              />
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
        {view && (
          <MessageDialog view={view} setView={setView} threads={threads}>
            {view !== 'inbox' && conversation(view)}
          </MessageDialog>
        )}
        <figcaption className={styles.notice}>
          <Icon name="lock" size={13} />
          Interactive demo · Messages stay on this page.
        </figcaption>
      </figure>
      <HowItWorks onMessage={setView} />
    </>
  );
}
