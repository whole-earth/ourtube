import test from 'node:test';
import assert from 'node:assert/strict';
import { conversations } from '../extension/content/conversations.js';
import { avatarUrl } from '../shared/avatar.js';

test('a reply resurfaces its own video thread without mixing in direct messages', () => {
  const friends = [{ id: 'a' }, { id: 'b' }];
  const data = {
    userId: 'me',
    shares: [
      { id: 'new', recipient_id: 'me', sender_id: 'a', created_at: '02' },
      { id: 'old', sender_id: 'me', recipient_id: 'b', created_at: '01' },
    ],
    replies: [
      { share_id: 'old', created_at: '04' },
      { share_id: 'old', created_at: '03' },
    ],
    messages: [
      { sender_id: 'me', recipient_id: 'b', created_at: '06' },
      { sender_id: 'b', recipient_id: 'me', created_at: '05' },
    ],
  };
  const { direct, videos } = conversations(friends, data);
  assert.deepEqual(
    direct.map((d) => d.friend.id),
    ['b', 'a'],
  );
  assert.equal(direct[0].message.created_at, '06');
  assert.equal(videos[0].share.id, 'old');
  assert.equal(videos[0].reply.created_at, '04');
  assert.equal(videos[0].friend.id, 'b');
  assert.equal(videos[1].friend.id, 'a');
});
test('remote avatars are restricted to HTTPS profile hosts', () => {
  assert.equal(
    avatarUrl('https://lh3.googleusercontent.com/a'),
    'https://lh3.googleusercontent.com/a',
  );
  for (const url of [
    'https://tracker.example/a',
    'https://lh3.googleusercontent.com.example/a',
    'javascript:alert(1)',
    'http://yt3.ggpht.com/a',
  ])
    assert.equal(avatarUrl(url), null);
});
