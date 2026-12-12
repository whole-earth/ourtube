alter table public.profiles
  add column avatar_url text not null default '',
  add column track_watches boolean not null default false,
  add column ai_recommendations boolean not null default false;

-- Badge lookups expose only consenting accepted friends for IDs on the page.
create function private.friend_watches(video_ids text[])
returns table(youtube_id text,user_id uuid,display_name text,avatar_url text)
language sql stable security definer set search_path=''
as $$
 select h.youtube_id,p.id,p.display_name,p.avatar_url
 from public.watch_history h join public.profiles p on p.id=h.user_id
 where h.youtube_id=any(video_ids[1:100]) and p.share_history
 and (select auth.uid()) is not null
 and exists(select 1 from public.friendships f where f.status='accepted' and
 ((f.requester_id=(select auth.uid()) and f.addressee_id=p.id) or
  (f.addressee_id=(select auth.uid()) and f.requester_id=p.id)))
 order by h.youtube_id,p.id limit 1000;
$$;
revoke all on function private.friend_watches(text[]) from public,anon;
grant execute on function private.friend_watches(text[]) to authenticated;
create function public.get_friend_watches(video_ids text[])
returns table(youtube_id text,user_id uuid,display_name text,avatar_url text)
language sql stable security invoker set search_path=''
as $$ select * from private.friend_watches(video_ids); $$;
revoke all on function public.get_friend_watches(text[]) from public,anon;
grant execute on function public.get_friend_watches(text[]) to authenticated;
create index watch_history_video_idx on public.watch_history(youtube_id,user_id);

create table public.friend_messages (
 id uuid primary key default gen_random_uuid(),
 sender_id uuid not null references public.profiles(id) on delete cascade,
 recipient_id uuid not null references public.profiles(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 1000),
 youtube_id text check(youtube_id ~ '^[a-zA-Z0-9_-]{11}$'),
 created_at timestamptz not null default now(),
 check(sender_id<>recipient_id)
);
create index friend_messages_sender_idx on public.friend_messages(sender_id,created_at desc);
create index friend_messages_recipient_idx on public.friend_messages(recipient_id,created_at desc);
alter table public.friend_messages enable row level security;
revoke all on public.friend_messages from anon,authenticated;
grant select,insert,delete on public.friend_messages to authenticated;
create policy messages_read on public.friend_messages for select to authenticated using((select auth.uid()) in (sender_id,recipient_id));
create policy messages_insert on public.friend_messages for insert to authenticated with check(sender_id=(select auth.uid()) and exists(
 select 1 from public.friendships f where f.status='accepted' and
 ((f.requester_id=sender_id and f.addressee_id=recipient_id) or (f.requester_id=recipient_id and f.addressee_id=sender_id))
));
create policy messages_delete on public.friend_messages for delete to authenticated using(sender_id=(select auth.uid()));

create table public.watch_parties (
 id uuid primary key default gen_random_uuid(),
 friendship_id uuid not null references public.friendships(id) on delete cascade,
 youtube_id text not null check(youtube_id ~ '^[a-zA-Z0-9_-]{11}$'),
 title text not null check(char_length(title) between 1 and 180),
 reason text not null check(char_length(reason) between 1 and 1000),
 source_url text not null,
 created_at timestamptz not null default now()
);
create index watch_parties_friendship_idx on public.watch_parties(friendship_id,created_at desc);
alter table public.watch_parties enable row level security;
revoke all on public.watch_parties from anon,authenticated;
grant select on public.watch_parties to authenticated;
create policy parties_read on public.watch_parties for select to authenticated using(exists(
 select 1 from public.friendships f join public.profiles a on a.id=f.requester_id join public.profiles b on b.id=f.addressee_id
 where f.id=friendship_id and f.status='accepted' and (select auth.uid()) in (f.requester_id,f.addressee_id)
 and a.share_history and b.share_history and a.ai_recommendations and b.ai_recommendations
));
-- Atomic claims limit paid agent attempts to one per friendship per UTC day.
create table public.watch_party_jobs (
 friendship_id uuid not null references public.friendships(id) on delete cascade,
 day date not null default ((now() at time zone 'utc')::date),
 primary key(friendship_id,day)
);
alter table public.watch_party_jobs enable row level security;
revoke all on public.watch_party_jobs from anon,authenticated;
