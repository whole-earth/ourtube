// Every query here runs with the signed-in user's permissions.
export function check(result) {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export function messageBody(value) {
  const body = typeof value === 'string' ? value.trim() : '';
  if (!body || body.length > 1000) throw new Error('Write a message of up to 1,000 characters.');
  return body;
}

export async function profilesFor(db, ids) {
  const unique = [...new Set(ids)];
  if (!unique.length) return [];
  return check(await db.from('profiles').select('id,display_name,avatar_url').in('id', unique));
}

export async function contacts({ db, userId }) {
  const links = check(
    await db.from('friendships').select('id,requester_id,addressee_id').eq('status', 'accepted'),
  );
  const other = (link) => (link.requester_id === userId ? link.addressee_id : link.requester_id);
  const friends = await profilesFor(db, links.map(other));
  const people = new Map(friends.map((person) => [person.id, person]));
  return {
    friends,
    byFriendship: new Map(links.map((link) => [link.id, people.get(other(link))])),
  };
}
