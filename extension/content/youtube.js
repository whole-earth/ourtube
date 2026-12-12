import { parseYouTubeUrl } from '../../src/lib/youtube.ts';
export const idFromLink = (value) => parseYouTubeUrl(value)?.id ?? null;
export function getVideo() {
  return {
    id: idFromLink(location.href),
    title: (
      document.querySelector('ytd-watch-metadata h1,h1.ytd-watch-metadata')?.textContent ||
      document.title.replace(/ - YouTube$/, '')
    ).trim(),
    channel:
      document.querySelector('ytd-watch-metadata #channel-name a')?.textContent?.trim() ||
      document.querySelector('ytd-watch-metadata #channel-name')?.innerText?.trim() ||
      '',
  };
}

export function createPlaybackTracker() {
  let playbackId = '',
    playbackSeconds = 0,
    lastPlaybackTime = 0,
    recorded = false,
    nextRecordAttempt = 0;
  return async function recordPlayback(send) {
    const video = getVideo();
    if (!video.id) return;
    const player = document.querySelector(
      'ytd-reel-video-renderer[is-active] video, #movie_player video, video.html5-main-video',
    );
    if (!player) return;
    if (playbackId !== video.id) {
      playbackId = video.id;
      playbackSeconds = 0;
      lastPlaybackTime = player.currentTime;
      recorded = false;
      nextRecordAttempt = 0;
    }
    const delta = player.currentTime - lastPlaybackTime;
    lastPlaybackTime = player.currentTime;
    if (
      player.paused ||
      player.seeking ||
      document.querySelector('.ad-showing') ||
      recorded ||
      Date.now() < nextRecordAttempt
    )
      return;
    if (delta > 0 && delta < 5) playbackSeconds += delta;
    const threshold = Math.min(15, Number.isFinite(player.duration) ? player.duration / 2 : 15);
    if (playbackSeconds >= threshold && threshold > 0) {
      recorded = true;
      try {
        const result = await send({ type: 'RECORD_WATCH', video });
        if (!result.recorded) {
          recorded = false;
          nextRecordAttempt = Date.now() + 60000;
        }
      } catch {
        recorded = false;
        nextRecordAttempt = Date.now() + 60000;
      }
    }
  };
}
