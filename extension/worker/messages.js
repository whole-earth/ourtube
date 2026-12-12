import { check, messageBody, profilesFor } from './data.js';

export async function listConversations({ db, userId }) {
  // Both queries are participant-scoped by RLS. A reply can resurface an older share.
  const [recent, activity, direct] = await Promise.all([
    db.from('video_shares').select('*').order('created_at', { ascending: false }).limit(30),
    db
      .from('share_replies')
      .select('share_id,body,user_id,created_at')
      .order('created_at', { ascending: false })
      .limit(50),
    db.from('friend_messages').select('*').order('created_at', { ascending: false }).limit(100),
  ]);
  const shares = check(recent);
  const replies = check(activity);
  const messages = check(direct);
  const missing = [...new Set(replies.map((r) => r.share_id))].filter(
    (id) => !shares.some((s) => s.id === id),
  );
  if (missing.length)
    shares.push(...check(await db.from('video_shares').select('*').in('id', missing)));
  return { shares, replies, messages, userId };
}

export async function inbox({ db, userId }) {
  const shares =
    check(
      await db
        .from('video_shares')
        .select('*')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(12),
    ) || [];
  const people = await profilesFor(
    db,
    shares.map((s) => s.sender_id),
  );
  const senders = new Map(people.map((person) => [person.id, person]));
  return {
    shares: shares.map((share) => {
      const sender = senders.get(share.sender_id);
      return { ...share, sender, sender_name: sender?.display_name || 'Friend' };
    }),
  };
}

export async function videoThread({ db, userId }, message) {
  const share = check(await db.from('video_shares').select('*').eq('id', message.id).single());
  const replies =
    check(
      await db
        .from('share_replies')
        .select('*')
        .eq('share_id', message.id)
        .order('created_at', { ascending: false })
        .limit(100),
    ) || [];
  const profiles = await profilesFor(db, [share.sender_id, share.recipient_id]);
  return { share, replies: replies.reverse(), profiles, userId };
}

export async function sendVideo({ db, userId }, message) {
  if (!/^[\w-]{11}$/.test(message.video?.id || '')) throw new Error('Open a YouTube video first.');
  const share = check(
    await db
      .from('video_shares')
      .insert({
        sender_id: userId,
        recipient_id: message.recipient,
        youtube_id: message.video.id,
        title: String(message.video.title || 'YouTube video').slice(0, 180),
        note: String(message.note || '').slice(0, 1000),
      })
      .select('id')
      .single(),
  );
  return { shareId: share.id };
}

export async function reply({ db, userId }, message) {
  const body = messageBody(message.body);
  check(await db.from('share_replies').insert({ share_id: message.id, user_id: userId, body }));
  return {};
}

export async function directThread({ db, userId }, message) {
  const id = String(message.friend || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid friend.');
  const messages = check(
    await db
      .from('friend_messages')
      .select('*')
      .or(
        `and(sender_id.eq.${userId},recipient_id.eq.${id}),and(sender_id.eq.${id},recipient_id.eq.${userId})`,
      )
      .order('created_at', { ascending: false })
      .limit(50),
  );
  return { messages: (messages || []).reverse(), userId };
}

export async function sendDirect({ db, userId }, message) {
  const body = messageBody(message.body);
  check(
    await db.from('friend_messages').insert({
      sender_id: userId,
      recipient_id: message.friend,
      body,
      youtube_id: /^[\w-]{11}$/.test(message.videoId || '') ? message.videoId : null,
    }),
  );
  return {};
}
