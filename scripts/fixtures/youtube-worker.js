// Standalone preview worker with fictional people and no database access.
const friends = ['Maya', 'Sam', 'Alex', 'Rio'].map((display_name, i) => ({
  id: 'demo' + i,
  display_name,
}));
const shares = [
  ['WhWc3b3KhnY', 'Spring — Blender Open Movie', 'The cloud scene at 2:10 is unreal.'],
  ['LXb3EKWsInQ', 'Costa Rica in 4K', 'This is the hike I was telling you about.'],
  ['aqz-KE-bpKQ', 'Big Buck Bunny 60fps 4K', 'Remember watching this in class?'],
  ['eRsGyueVLvQ', 'Sintel — Blender Open Movie', 'Save this one for movie night.'],
  ['R6MlUcmOul8', 'Tears of Steel', 'Another one made in Blender.'],
].map(([youtube_id, title, note], i) => ({
  id: 'demo' + i,
  youtube_id,
  title,
  note,
  sender: friends[i % 4],
  sender_id: friends[i % 4].id,
  recipient_id: 'me',
  created_at: new Date(Date.now() - i * 86400000).toISOString(),
}));
const parties = [
  {
    id: 'party',
    youtube_id: 'R6MlUcmOul8',
    title: 'Tears of Steel – Blender VFX Open Movie',
    friend: friends[0],
    reason: 'You both watched Blender shorts. This one mixes live action with digital sets.',
    source_url: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
  },
];
chrome.runtime.onMessage.addListener((m, _, reply) => {
  const data = {
    STATUS: { userId: 'me' },
    INBOX: { shares },
    PARTIES: { parties },
    PARTY_THREAD: {
      userId: 'me',
      messages: [
        {
          id: '1',
          user_id: friends[0].id,
          body: 'Movie night at 8?',
          created_at: new Date().toISOString(),
        },
        {
          id: '2',
          user_id: 'me',
          body: 'I’ll bring the popcorn 🍿',
          created_at: new Date().toISOString(),
        },
      ],
    },
    FRIENDS: { friends },
    WATCHES: {
      watches: (m.ids || [])
        .slice(0, 4)
        .flatMap((youtube_id, i) =>
          friends.slice(0, i % 2 ? 1 : 2).map((f) => ({ ...f, user_id: f.id, youtube_id })),
        ),
    },
    THREAD: {
      share: shares.find((s) => s.id === m.id),
      replies: [],
      userId: 'me',
      profiles: friends,
    },
    MESSAGES: { messages: [], userId: 'me' },
    CONVERSATIONS: { shares, replies: [], messages: [], userId: 'me' },
  };
  reply({ ok: true, ...data[m.type] });
});
