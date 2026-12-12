-- Every social action is deliberate. No browser history is imported.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 300),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.clips (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections(id) on delete cascade,
  youtube_id text not null check (youtube_id ~ '^[a-zA-Z0-9_-]{11}$'),
  title text not null check (char_length(title) between 1 and 180),
  channel text not null default '' check (char_length(channel) <= 100),
  note text not null default '' check (char_length(note) <= 500),
  start_seconds integer not null default 0 check (start_seconds between 0 and 86400),
  created_at timestamptz not null default now(),
  unique (collection_id, youtube_id)
);
create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create table public.watches (
  user_id uuid not null references public.profiles(id) on delete cascade,
  clip_id uuid not null references public.clips(id) on delete cascade,
  shared boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, clip_id)
);
create index collections_owner_idx on public.collections(owner_id);
create index collections_created_idx on public.collections(created_at desc);
create index clips_created_idx on public.clips(created_at desc);
create index follows_following_idx on public.follows(following_id);
create index watches_clip_idx on public.watches(clip_id);
create index watches_created_idx on public.watches(created_at desc);

alter table public.profiles enable row level security;
alter table public.collections enable row level security;
alter table public.clips enable row level security;
alter table public.follows enable row level security;
alter table public.watches enable row level security;

create policy profiles_read on public.profiles for select to anon, authenticated using (true);
create policy profiles_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy collections_read on public.collections for select to anon, authenticated using (is_public or owner_id = (select auth.uid()));
create policy collections_insert on public.collections for insert to authenticated with check (owner_id = (select auth.uid()));
create policy collections_update on public.collections for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy collections_delete on public.collections for delete to authenticated using (owner_id = (select auth.uid()));

create policy clips_read on public.clips for select to anon, authenticated using (
  exists (select 1 from public.collections c where c.id = collection_id)
);
create policy clips_insert on public.clips for insert to authenticated with check (
  exists (select 1 from public.collections c where c.id = collection_id and c.owner_id = (select auth.uid()))
);
create policy clips_update on public.clips for update to authenticated using (
  exists (select 1 from public.collections c where c.id = collection_id and c.owner_id = (select auth.uid()))
) with check (
  exists (select 1 from public.collections c where c.id = collection_id and c.owner_id = (select auth.uid()))
);
create policy clips_delete on public.clips for delete to authenticated using (
  exists (select 1 from public.collections c where c.id = collection_id and c.owner_id = (select auth.uid()))
);

create policy follows_read on public.follows for select to authenticated using (follower_id = (select auth.uid()));
create policy follows_insert on public.follows for insert to authenticated with check (follower_id = (select auth.uid()));
create policy follows_delete on public.follows for delete to authenticated using (follower_id = (select auth.uid()));

create policy watches_read on public.watches for select to anon, authenticated using (
  user_id = (select auth.uid()) or (shared and exists (
    select 1 from public.clips v join public.collections c on c.id = v.collection_id where v.id = clip_id and c.is_public
  ))
);
create policy watches_insert on public.watches for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.clips v where v.id = clip_id)
);
create policy watches_update on public.watches for update to authenticated using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid()) and exists (select 1 from public.clips v where v.id = clip_id)
);
create policy watches_delete on public.watches for delete to authenticated using (user_id = (select auth.uid()));

grant select on public.profiles, public.collections, public.clips, public.watches to anon;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.collections, public.clips, public.watches to authenticated;
grant select, insert, delete on public.follows to authenticated;
