import { check, contacts, messageBody } from './data.js';

export async function parties({ db, userId }, message) {
  let query = db.from('watch_parties').select('*');
  if (message.id) query = query.eq('id', message.id);
  const parties = check(await query.order('created_at', { ascending: false }).limit(12));
  if (!parties.length) return { parties: [] };
  const { byFriendship } = await contacts({ db, userId });
  return { parties: parties.map((p) => ({ ...p, friend: byFriendship.get(p.friendship_id) })) };
}

export async function partyThread({ db, userId }, message) {
  const messages = check(
    await db
      .from('watch_party_messages')
      .select('id,user_id,body,created_at')
      .eq('party_id', message.id)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(50),
  );
  return { userId, messages: messages.reverse() };
}

export async function sendPartyMessage({ db, userId }, message) {
  const body = messageBody(message.body);
  check(
    await db.from('watch_party_messages').insert({
      party_id: message.id,
      user_id: userId,
      body,
    }),
  );
  return {};
}

export async function generateParty({ db, storage }) {
  const last = (await storage.get('lastPartyAttempt')).lastPartyAttempt || 0;
  if (Date.now() - last < 15 * 60 * 1000) return { generated: 0 };
  await storage.set({ lastPartyAttempt: Date.now() });
  return check(await db.functions.invoke('watch-party', { body: {} }));
}
