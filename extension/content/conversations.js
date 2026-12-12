// Service worker returns newest first. Keep one preview per person or share.
export function conversations(friends, { shares, replies, messages, userId }) {
  const latest = new Map();
  for (const row of messages) {
    const other = row.sender_id === userId ? row.recipient_id : row.sender_id;
    if (!latest.has(other)) latest.set(other, row);
  }
  const direct = friends
    .map((friend) => ({ friend, message: latest.get(friend.id) }))
    .sort((a, b) => (b.message?.created_at || '').localeCompare(a.message?.created_at || ''));
  const videos = shares
    .map((share) => {
      const other = share.sender_id === userId ? share.recipient_id : share.sender_id;
      const reply = replies.find((r) => r.share_id === share.id);
      return {
        share,
        friend: friends.find((f) => f.id === other),
        reply,
        updated: reply?.created_at || share.created_at,
      };
    })
    .sort((a, b) => b.updated.localeCompare(a.updated));
  return { direct, videos };
}
