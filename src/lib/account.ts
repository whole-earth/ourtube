import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Account } from './types';

export async function loadAccount(
  db: SupabaseClient,
  user: User,
  initialize: boolean,
): Promise<Account> {
  if (initialize) {
    const display = String(
      user.user_metadata?.full_name || user.user_metadata?.display_name || 'New friend',
    ).slice(0, 40);
    const avatar = String(user.user_metadata?.avatar_url || '');
    const { error } = await db
      .from('profiles')
      .upsert(
        { id: user.id, display_name: display, avatar_url: avatar },
        { onConflict: 'id', ignoreDuplicates: true },
      );
    if (error) throw error;
  }
  const [profile, links] = await Promise.all([
    db.from('profiles').select('*').eq('id', user.id).single(),
    db.from('friendships').select('*').order('created_at', { ascending: false }),
  ]);
  if (profile.error) throw profile.error;
  if (links.error) throw links.error;
  const friends = links.data;
  const account = { user, profile: profile.data, friends };
  if (!friends.length) return { ...account, people: [] };
  const result = await db.rpc('get_contact_profiles');
  // Support the hackathon deployment until its contact migration is applied.
  if (result.error?.code === 'PGRST202') {
    const ids = friends.map((f) => (f.requester_id === user.id ? f.addressee_id : f.requester_id));
    const contacts = await db.from('profiles').select('id,display_name,avatar_url').in('id', ids);
    if (contacts.error) throw contacts.error;
    return { ...account, people: contacts.data };
  }
  if (result.error) throw result.error;
  return { ...account, people: result.data };
}
