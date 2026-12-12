import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { runCommand, youtubePage } from '../extension/worker/commands.js';

// Exercise the actual PostgREST request builder. Authorization itself is tested
// against PostgreSQL in supabase/tests, separately from this in-memory transport.
function worker(responses = {}) {
  const calls = [];
  const db = createClient('https://fixture.invalid', 'fixture', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      async fetch(input, init) {
        const url = new URL(input);
        const table = url.pathname.split('/').at(-1);
        calls.push({ table, query: url.searchParams, body: init.body && JSON.parse(init.body) });
        return Response.json(responses[table] ?? []);
      },
    },
  });
  return {
    calls,
    send: (message, page) => runCommand({ db, userId: 'me', page: youtubePage(page) }, message),
  };
}

test('outgoing messages use the authenticated sender and separate tables', async () => {
  const { calls, send } = worker();
  const input = { body: '  At eight?  ', userId: 'another', friend: 'alex', id: 'pick' };
  for (const type of ['MESSAGE', 'REPLY', 'PARTY_MESSAGE']) await send({ ...input, type });
  assert.deepEqual(
    calls.map(({ table, body }) => [table, body]),
    [
      [
        'friend_messages',
        { sender_id: 'me', recipient_id: 'alex', body: 'At eight?', youtube_id: null },
      ],
      ['share_replies', { user_id: 'me', share_id: 'pick', body: 'At eight?' }],
      ['watch_party_messages', { user_id: 'me', party_id: 'pick', body: 'At eight?' }],
    ],
  );
});

test('invalid commands and empty or oversized messages never reach the database', async () => {
  const { calls, send } = worker();
  await assert.rejects(send({ type: 'constructor' }), /Unknown action/);
  for (const type of ['MESSAGE', 'REPLY', 'PARTY_MESSAGE']) {
    for (const body of ['  ', 'x'.repeat(1001), null])
      await assert.rejects(send({ type, body }), /message/);
  }
  assert.equal(calls.length, 0);
});

test('the inbox is recipient-scoped and retains shares when a profile is no longer visible', async () => {
  const sender = { id: 'alex', display_name: 'Alex' };
  const { calls, send } = worker({
    video_shares: [{ sender_id: 'alex' }, { sender_id: 'former' }],
    profiles: [sender],
  });
  const { shares } = await send({ type: 'INBOX' });
  assert.equal(calls[0].query.get('recipient_id'), 'eq.me');
  assert.deepEqual(shares[0].sender, sender);
  assert.equal(shares[1].sender_name, 'Friend');
});

test('a party resolves the other participant regardless of who requested the friendship', async () => {
  const { send } = worker({
    friendships: [
      { id: 'one', requester_id: 'me', addressee_id: 'alex' },
      { id: 'two', requester_id: 'sam', addressee_id: 'me' },
    ],
    profiles: [{ id: 'alex' }, { id: 'sam' }],
    watch_parties: [{ friendship_id: 'two' }, { friendship_id: 'one' }],
  });
  const { parties } = await send({ type: 'PARTIES' });
  assert.deepEqual(
    parties.map((p) => p.friend.id),
    ['sam', 'alex'],
  );
});

test('history writes require a matching YouTube surface and respect tracking preferences', async () => {
  const { calls, send } = worker({ profiles: { track_watches: false } });
  const video = { id: 'abcdefghijk', title: 'A walk' };
  const playback = { type: 'RECORD_WATCH', video };
  const batch = { type: 'IMPORT_HISTORY', videos: [video] };
  const watch = 'https://www.youtube.com/watch?v=' + video.id;
  await assert.rejects(
    send(playback, 'https://www.youtube.com.example.org/watch?v=' + video.id),
    /Only YouTube/,
  );
  await assert.rejects(send(playback, watch + 'x'), /Invalid video/);
  await assert.rejects(send(batch, watch), /history page/);
  assert.equal(calls.length, 0);
  assert.deepEqual(await send(playback, watch), { recorded: false });
  assert.deepEqual(await send(batch, 'https://www.youtube.com/feed/history'), { count: 1 });
  assert.deepEqual(
    calls.map((c) => c.table),
    ['profiles', 'watch_history'],
  );
  assert.equal(calls[1].body[0].user_id, 'me');
});
