-- Profiles gained private preferences after the public collections prototype.
-- Only the owner and accepted friends (including Watch Party) need full rows.
drop policy profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (
  id = (select auth.uid()) or exists (
    select 1 from public.friendships f where f.status = 'accepted' and
      ((f.requester_id = (select auth.uid()) and f.addressee_id = profiles.id)
       or (f.addressee_id = (select auth.uid()) and f.requester_id = profiles.id))
  )
);

-- Requests need a name and avatar before acceptance, never permission flags.
create function private.contact_profiles()
returns table(id uuid, display_name text, avatar_url text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.display_name, p.avatar_url
  from public.friendships f join public.profiles p
    on p.id = case when f.requester_id = (select auth.uid())
                   then f.addressee_id else f.requester_id end
  where (select auth.uid()) in (f.requester_id, f.addressee_id);
$$;
create function public.get_contact_profiles()
returns table(id uuid, display_name text, avatar_url text)
language sql stable security invoker set search_path = ''
as $$ select * from private.contact_profiles(); $$;
revoke all on function private.contact_profiles(), public.get_contact_profiles() from public, anon;
grant execute on function private.contact_profiles(), public.get_contact_profiles() to authenticated;

-- Keep the old conversation readable, but stop new replies on removal.
drop policy replies_insert on public.share_replies;
create policy replies_insert on public.share_replies for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (
    select 1 from public.video_shares s join public.friendships f
      on (f.requester_id = s.sender_id and f.addressee_id = s.recipient_id)
      or (f.requester_id = s.recipient_id and f.addressee_id = s.sender_id)
    where s.id = share_replies.share_id and f.status = 'accepted'
      and (select auth.uid()) in (s.sender_id, s.recipient_id)
  )
);
