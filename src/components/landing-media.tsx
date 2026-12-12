import Image from 'next/image';
import { memo } from 'react';
import { avatarPath, party, shares, type Video } from '@/lib/demo';
import styles from './landing-demo.module.css';

export function Avatar({ friend }: { friend: string }) {
  return (
    <span
      aria-hidden="true"
      className={styles.avatar}
      style={{ backgroundImage: `url(${avatarPath(friend)})` }}
    />
  );
}

// Match the card widths in landing-demo.module.css. Reuse the loaded card image in Messages.
const stacked = '(max-width: 490px) calc(100vw - 70px), (max-width: 700px) 35vw';
const shareSizes = `${stacked}, (max-width: 830px) 30vw, 256px`;
const partySizes = `${stacked}, (max-width: 830px) 45vw, 240px`;

export const Thumbnail = memo(function Thumbnail({
  video,
  pinned = false,
}: {
  video: Video;
  pinned?: boolean;
}) {
  return (
    <span className={styles.thumbnail}>
      <Image
        src={`/demo/${video.art}.webp`}
        alt=""
        width={864}
        height={486}
        sizes={video === party ? partySizes : shareSizes}
        loading={pinned ? 'eager' : 'lazy'}
        fetchPriority={video === shares[0] && pinned ? 'high' : 'auto'}
      />
      {pinned && (
        <span className={styles.pin}>
          <Avatar friend={video.friend} />
          {video.friend}
        </span>
      )}
    </span>
  );
});
