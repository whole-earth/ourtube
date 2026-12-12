-- A party has its own conversation. An ordinary DM about the same video
-- must never turn into a message displayed on the homepage.
create table public.watch_party_messages (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.watch_parties(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000 and char_length(body) <= 1000),
  created_at timestamptz not null default now()
);
create index watch_party_messages_thread_idx
  on public.watch_party_messages(party_id, created_at desc, id desc);
create index watch_party_messages_user_idx on public.watch_party_messages(user_id);

alter table public.watch_party_messages enable row level security;
revoke all on public.watch_party_messages from public, anon, authenticated;
grant select, insert (party_id, user_id, body) on public.watch_party_messages to authenticated;

-- The caller must see the parent through parties_read. It checks both
-- users' consent in addition to the accepted friendship.
create policy party_messages_read on public.watch_party_messages
  for select to authenticated using (
    exists (select 1 from public.watch_parties p where p.id = party_id)
  );
create policy party_messages_insert on public.watch_party_messages
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.watch_parties p where p.id = party_id)
  );
