alter table public.profiles add column share_history boolean not null default false;
create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check(status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  check(requester_id<>addressee_id)
);
create unique index friendships_pair_idx on public.friendships(least(requester_id,addressee_id),greatest(requester_id,addressee_id));
create index friendships_requester_idx on public.friendships(requester_id);
create index friendships_addressee_idx on public.friendships(addressee_id);
create table public.video_shares (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  youtube_id text not null check(youtube_id ~ '^[a-zA-Z0-9_-]{11}$'),
  title text not null check(char_length(title) between 1 and 180),
  note text not null default '' check(char_length(note)<=1000),
  created_at timestamptz not null default now(),
  check(sender_id<>recipient_id)
);
create index video_shares_sender_idx on public.video_shares(sender_id,created_at desc);
create index video_shares_recipient_idx on public.video_shares(recipient_id,created_at desc);
create table public.share_replies (
  id uuid primary key default gen_random_uuid(),
  share_id uuid not null references public.video_shares(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index share_replies_share_idx on public.share_replies(share_id,created_at);
create index share_replies_user_idx on public.share_replies(user_id);
create table public.watch_history (
  user_id uuid not null references public.profiles(id) on delete cascade,
  youtube_id text not null check(youtube_id ~ '^[a-zA-Z0-9_-]{11}$'),
  title text not null check(char_length(title) between 1 and 180),
  channel text not null default '' check(char_length(channel)<=100),
  imported_at timestamptz not null default now(),
  primary key(user_id,youtube_id)
);
alter table public.friendships enable row level security;
alter table public.video_shares enable row level security;
alter table public.share_replies enable row level security;
alter table public.watch_history enable row level security;
create policy friendships_read on public.friendships for select to authenticated using((select auth.uid()) in (requester_id,addressee_id));
create policy friendships_insert on public.friendships for insert to authenticated with check(requester_id=(select auth.uid()) and status='pending');
create policy friendships_accept on public.friendships for update to authenticated using(addressee_id=(select auth.uid())) with check(addressee_id=(select auth.uid()) and status='accepted');
create policy friendships_delete on public.friendships for delete to authenticated using((select auth.uid()) in (requester_id,addressee_id));
create policy shares_read on public.video_shares for select to authenticated using((select auth.uid()) in (sender_id,recipient_id));
create policy shares_insert on public.video_shares for insert to authenticated with check(sender_id=(select auth.uid()) and exists(
  select 1 from public.friendships f where f.status='accepted' and ((f.requester_id=sender_id and f.addressee_id=recipient_id) or (f.requester_id=recipient_id and f.addressee_id=sender_id))
));
create policy shares_delete on public.video_shares for delete to authenticated using(sender_id=(select auth.uid()));
create policy replies_read on public.share_replies for select to authenticated using(exists(select 1 from public.video_shares s where s.id=share_id));
create policy replies_insert on public.share_replies for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.video_shares s where s.id=share_id));
create policy replies_delete on public.share_replies for delete to authenticated using(user_id=(select auth.uid()));
create policy history_read on public.watch_history for select to authenticated using(user_id=(select auth.uid()));
create policy history_insert on public.watch_history for insert to authenticated with check(user_id=(select auth.uid()));
create policy history_update on public.watch_history for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy history_delete on public.watch_history for delete to authenticated using(user_id=(select auth.uid()));
grant select,insert,delete on public.friendships to authenticated;
grant update(status) on public.friendships to authenticated;
grant select,insert,delete on public.video_shares,public.share_replies to authenticated;
grant select,insert,update,delete on public.watch_history to authenticated;
-- Intersection only: even consenting friends cannot read each other's full history.
create schema if not exists private;
create function private.common_history(friend_id uuid)
returns table(youtube_id text,title text,channel text)
language sql stable security definer set search_path=''
as $$
  select mine.youtube_id,mine.title,mine.channel
  from public.watch_history mine join public.watch_history theirs on mine.youtube_id=theirs.youtube_id
  where mine.user_id=(select auth.uid()) and theirs.user_id=friend_id
  and (select auth.uid()) is not null
  and exists(select 1 from public.friendships f where f.status='accepted' and
    ((f.requester_id=(select auth.uid()) and f.addressee_id=friend_id) or (f.addressee_id=(select auth.uid()) and f.requester_id=friend_id)))
  and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.share_history)
  and exists(select 1 from public.profiles p where p.id=friend_id and p.share_history)
  limit 100;
$$;
revoke all on function private.common_history(uuid) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.common_history(uuid) to authenticated;
create function public.get_watch_overlap(friend_id uuid)
returns table(youtube_id text,title text,channel text)
language sql stable security invoker set search_path=''
as $$ select * from private.common_history(friend_id); $$;
revoke all on function public.get_watch_overlap(uuid) from public,anon;
grant execute on function public.get_watch_overlap(uuid) to authenticated;
