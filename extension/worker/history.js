import { parseYouTubeUrl } from '../../src/lib/youtube.ts';
import { check } from './data.js';

export async function friendWatches({ db }, message) {
  if (!Array.isArray(message.ids) || message.ids.length > 100)
    throw new Error('Invalid video lookup.');
  return {
    watches:
      check(
        await db.rpc('get_friend_watches', {
          video_ids: message.ids.filter((id) => /^[\w-]{11}$/.test(id)),
        }),
      ) || [],
  };
}

export async function recordWatch({ db, userId, page }, message) {
  if (!page) throw new Error('Only YouTube can record playback.');

  const id = parseYouTubeUrl(page.href)?.id;
  if (!id || id !== message.video?.id) throw new Error('Invalid video.');
  const profile = check(
    await db.from('profiles').select('track_watches').eq('id', userId).single(),
  );
  if (!profile.track_watches) return { recorded: false };
  check(
    await db.from('watch_history').upsert(
      {
        user_id: userId,
        youtube_id: id,
        title: String(message.video.title || 'YouTube video').slice(0, 180),
        channel: String(message.video.channel || '').slice(0, 100),
      },
      { onConflict: 'user_id,youtube_id' },
    ),
  );
  return { recorded: true };
}

export async function importHistory({ db, userId, page }, message) {
  if (page?.pathname !== '/feed/history') throw new Error('Import from your YouTube history page.');
  if (!Array.isArray(message.videos) || message.videos.length > 100)
    throw new Error('Invalid history batch.');
  const rows = message.videos
    .filter((v) => /^[\w-]{11}$/.test(v.id) && typeof v.title === 'string' && v.title.trim())
    .map((v) => ({
      user_id: userId,
      youtube_id: v.id,
      title: v.title.slice(0, 180),
      channel: String(v.channel || '').slice(0, 100),
    }));
  if (rows.length)
    check(await db.from('watch_history').upsert(rows, { onConflict: 'user_id,youtube_id' }));
  return { count: rows.length };
}
