-- Supabase may grant table-wide privileges by default. Reset them before
-- adding column-level updates so friendship participants cannot be reassigned.
revoke all on public.profiles,public.collections,public.clips,public.follows,public.watches,public.friendships,public.video_shares,public.share_replies,public.watch_history from anon,authenticated;
grant select on public.profiles,public.collections,public.clips,public.watches to anon;
grant select,insert,update on public.profiles to authenticated;
grant select,insert,update,delete on public.collections,public.clips,public.watches,public.watch_history to authenticated;
grant select,insert,delete on public.follows,public.friendships,public.video_shares,public.share_replies to authenticated;
grant update(status) on public.friendships to authenticated;
