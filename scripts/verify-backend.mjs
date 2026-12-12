import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { mkdir, writeFile } from 'node:fs/promises';
import { url, key } from './config.mjs';
const clients = Array.from({ length: 3 }, () =>
  createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }),
);
const ok = (r) => {
  if (r.error) throw r.error;
  return r.data;
};
const ids = [];
const reports = [];
const pass = (text) => {
  reports.push(text);
  console.log('PASS:', text);
};
try {
  for (const [i, db] of clients.entries()) {
    const { user } = ok(await db.auth.signInAnonymously());
    ids.push(user.id);
    ok(
      await db.from('profiles').insert({
        id: user.id,
        display_name: `Companion verification ${i}`,
        share_history: false,
        ai_recommendations: false,
      }),
    );
  }
  const [a, b, c] = clients;
  const [aid, bid] = ids;
  const f = ok(
    await a.from('friendships').insert({ requester_id: aid, addressee_id: bid }).select().single(),
  );
  assert(
    (
      await a
        .from('friend_messages')
        .insert({ sender_id: aid, recipient_id: bid, body: 'Pending request' })
    ).error,
  );
  pass('Pending requests cannot send direct messages');
  ok(await b.from('friendships').update({ status: 'accepted' }).eq('id', f.id));
  ok(
    await b.from('watch_history').insert([
      {
        user_id: bid,
        youtube_id: 'M7lc1UVf-VE',
        title: 'YouTube API Developers Guide',
        channel: 'Google Developers',
      },
      { user_id: bid, youtube_id: 'aqz-KE-bpKQ', title: 'Big Buck Bunny', channel: 'Blender' },
    ]),
  );
  assert.equal(ok(await a.rpc('get_friend_watches', { video_ids: ['aqz-KE-bpKQ'] })).length, 0);
  pass('Watch badges are hidden before sharing consent');
  ok(await b.from('profiles').update({ share_history: true }).eq('id', bid));
  assert.equal(ok(await a.rpc('get_friend_watches', { video_ids: ['aqz-KE-bpKQ'] })).length, 1);
  assert.equal(ok(await a.rpc('get_friend_watches', { video_ids: ['xxxxxxxxxxx'] })).length, 0);
  assert.equal(ok(await c.rpc('get_friend_watches', { video_ids: ['aqz-KE-bpKQ'] })).length, 0);
  assert.equal(ok(await a.from('watch_history').select('*').eq('user_id', bid)).length, 0);
  pass('Badges match exact video IDs for accepted friends without revealing full history');
  ok(
    await a.from('friend_messages').insert({
      sender_id: aid,
      recipient_id: bid,
      body: 'Have you seen this?',
      youtube_id: 'aqz-KE-bpKQ',
    }),
  );
  assert.equal(ok(await b.from('friend_messages').select('*')).length, 1);
  assert.equal(ok(await c.from('friend_messages').select('*')).length, 0);
  pass('Direct messages are visible only to their two participants');
  assert.equal(
    ok(await a.functions.invoke('watch-party', { body: {} })).reason,
    'consent_required',
  );
  pass('Agent requires permission before processing history');
  ok(
    await a.from('watch_history').insert({
      user_id: aid,
      youtube_id: 'aqz-KE-bpKQ',
      title: 'Big Buck Bunny',
      channel: 'Blender',
    }),
  );
  for (const [i, db] of clients.slice(0, 2).entries())
    ok(
      await db
        .from('profiles')
        .update({ share_history: true, ai_recommendations: true })
        .eq('id', ids[i]),
    );
  if (process.env.RUN_AI_TEST === 'true') {
    const result = await a.functions.invoke('watch-party', { body: {} });
    if (result.error) {
      const detail = await result.error.context?.json?.();
      throw new Error(JSON.stringify(detail || { message: result.error.message }));
    }
    console.log('Agent result:', JSON.stringify(result.data));
    const pa = ok(await a.from('watch_parties').select('*'));
    const pb = ok(await b.from('watch_parties').select('*'));
    assert.equal(pa.length, 1, 'Agent should produce one verified recommendation');
    assert.equal(pb[0].id, pa[0].id);
    assert.equal(ok(await c.from('watch_parties').select('*')).length, 0);
    pass('Live web-search recommendation is verified and delivered to both friends only');
    assert.equal(ok(await a.functions.invoke('watch-party', { body: {} })).generated, 0);
    pass('Daily claim prevents duplicate agent spending');
    ok(await b.from('profiles').update({ ai_recommendations: false }).eq('id', bid));
    assert.equal(ok(await a.from('watch_parties').select('*')).length, 0);
    pass('Revoking AI consent hides pair recommendations');
  }
  ok(await b.from('friendships').delete().eq('id', f.id));
  assert.equal(ok(await a.rpc('get_friend_watches', { video_ids: ['aqz-KE-bpKQ'] })).length, 0);
  pass('Removing a friend revokes watched badges');
  const anonymous = await fetch(`${url}/functions/v1/delete-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key },
    body: JSON.stringify({ confirmation: 'DELETE', user_id: aid }),
  });
  assert.equal(anonymous.status, 401);
  pass('Unauthenticated account deletion is rejected');
  assert((await a.functions.invoke('delete-account', { body: { confirmation: 'wrong' } })).error);
  pass('Account deletion requires explicit confirmation');
} finally {
  for (const db of clients) {
    const { data } = await db.auth.getSession();
    if (data.session) {
      const result = await db.functions.invoke('delete-account', {
        body: { confirmation: 'DELETE' },
      });
      if (result.error) console.error('Test account cleanup failed:', result.error.message);
      else {
        const signedIn = await db.auth.getUser();
        assert(signedIn.error || !signedIn.data.user);
      }
    }
  }
  await mkdir('artifacts', { recursive: true });
  await writeFile(
    'artifacts/backend-verification.json',
    JSON.stringify({ time: new Date().toISOString(), reports }, null, 2),
  );
}
