// Sample conversations for the landing page and the offline extension preview.
export const shares = [
  {
    art: 'ivy',
    title: 'Ivy: For your next 10,000 hours',
    friend: 'Maya',
    note: 'The countdown feels like an old film.',
  },
  {
    art: 'studio',
    title: 'In The Studio: David Batchelor',
    friend: 'Sam',
    note: 'Can we paint our shelves like this?',
  },
  {
    art: 'four-tet',
    title: 'Four Tet at The Lot Radio',
    friend: 'Alex',
    note: 'Found our next studio soundtrack.',
  },
];

export const party = {
  art: 'lecture',
  title: 'Kolmogorov complexity',
  friend: 'Maya',
  note: 'Want to work through this one?',
  reply: 'I’ll grab a notebook.',
  reason: 'You both watched lectures on compression and information theory.',
};

export const videos = [...shares, party];

export type Video = (typeof videos)[number];

export function avatarPath(friend: string) {
  return `/demo/avatars/${friend.toLowerCase()}.webp`;
}
