import type { SupabaseClient, User } from '@supabase/supabase-js';
export type Contact = { id: string; display_name: string; avatar_url: string };
export type Profile = Contact & {
  share_history: boolean;
  track_watches: boolean;
  ai_recommendations: boolean;
};
export type Friendship = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted';
};
export type Account = { user: User; profile: Profile; friends: Friendship[]; people: Contact[] };
export type AccountActions = {
  db: SupabaseClient;
  busy: boolean;
  refresh: () => Promise<void>;
  run: (fn: () => Promise<void>) => Promise<void>;
  setNotice: (message: string) => void;
};
