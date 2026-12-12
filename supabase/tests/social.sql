begin;
select set_config('test.a',gen_random_uuid()::text,true),set_config('test.b',gen_random_uuid()::text,true),set_config('test.c',gen_random_uuid()::text,true),set_config('test.friendship',gen_random_uuid()::text,true),set_config('test.share',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('test.a')::uuid),(current_setting('test.b')::uuid),(current_setting('test.c')::uuid);
insert into public.profiles(id,display_name) values(current_setting('test.a')::uuid,'Test A'),(current_setting('test.b')::uuid,'Test B'),(current_setting('test.c')::uuid,'Test outsider');
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.a'),true);
insert into public.friendships(id,requester_id,addressee_id) values(current_setting('test.friendship')::uuid,current_setting('test.a')::uuid,current_setting('test.b')::uuid);
do $$ declare n integer; begin
  if exists(select 1 from public.profiles where id=current_setting('test.b')::uuid) then raise exception 'Pending profile leaked';end if;
  if not exists(select 1 from public.get_contact_profiles() where display_name='Test B') then raise exception 'Request identity missing';end if;
  update public.friendships set status='accepted' where id=current_setting('test.friendship')::uuid;
  get diagnostics n=row_count;if n<>0 then raise exception 'Requester self-accepted';end if;
  begin
    insert into public.video_shares(sender_id,recipient_id,youtube_id,title) values(current_setting('test.a')::uuid,current_setting('test.b')::uuid,'M7lc1UVf-VE','Pending should fail');
    raise exception 'Messaging before acceptance succeeded';
  exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.b'),true);
update public.friendships set status='accepted' where id=current_setting('test.friendship')::uuid;
do $$ begin
  begin update public.friendships set requester_id=current_setting('test.c')::uuid where id=current_setting('test.friendship')::uuid;raise exception 'Friendship reassignment succeeded';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.a'),true);
insert into public.video_shares(id,sender_id,recipient_id,youtube_id,title,note) values(current_setting('test.share')::uuid,current_setting('test.a')::uuid,current_setting('test.b')::uuid,'M7lc1UVf-VE','Test message','Private note');
insert into public.watch_history(user_id,youtube_id,title,channel) values(current_setting('test.a')::uuid,'M7lc1UVf-VE','Common video','Channel'),(current_setting('test.a')::uuid,'aqz-KE-bpKQ','Only A','Private channel');
update public.profiles set share_history=true where id=current_setting('test.a')::uuid;
select set_config('request.jwt.claim.sub',current_setting('test.b'),true);
insert into public.share_replies(share_id,user_id,body) values(current_setting('test.share')::uuid,current_setting('test.b')::uuid,'Reply from recipient');
insert into public.watch_history(user_id,youtube_id,title,channel) values(current_setting('test.b')::uuid,'M7lc1UVf-VE','Common video','Channel');
do $$ begin
  if exists(select 1 from public.get_watch_overlap(current_setting('test.a')::uuid)) then raise exception 'Overlap before consent';end if;
  if exists(select 1 from public.watch_history where user_id=current_setting('test.a')::uuid) then raise exception 'Friend full history leaked';end if;
end $$;
update public.profiles set share_history=true where id=current_setting('test.b')::uuid;
do $$ begin
  if (select count(*) from public.get_watch_overlap(current_setting('test.a')::uuid))<>1 then raise exception 'Consented intersection incorrect';end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.c'),true);
do $$ begin
  if exists(select 1 from public.video_shares where id=current_setting('test.share')::uuid) then raise exception 'Outsider read share';end if;
  if exists(select 1 from public.share_replies where share_id=current_setting('test.share')::uuid) then raise exception 'Outsider read replies';end if;
  if exists(select 1 from public.get_watch_overlap(current_setting('test.a')::uuid)) then raise exception 'Outsider read overlap';end if;
  begin insert into public.share_replies(share_id,user_id,body) values(current_setting('test.share')::uuid,current_setting('test.c')::uuid,'Injected reply');raise exception 'Outsider reply succeeded';exception when insufficient_privilege then null;end;
  if exists(select 1 from public.get_contact_profiles()) then raise exception 'Contact list leaked';end if;
  if exists(select 1 from public.profiles where id<>auth.uid()) then raise exception 'Outsider read other profiles';end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.a'),true);
do $$ begin
  if not exists(select 1 from public.profiles where id=current_setting('test.b')::uuid) then raise exception 'Accepted friend inaccessible';end if;
  delete from public.friendships where id=current_setting('test.friendship')::uuid;
  if exists(select 1 from public.get_contact_profiles()) then raise exception 'Former friend visible';end if;
  if not exists(select 1 from public.share_replies where share_id=current_setting('test.share')::uuid) then raise exception 'Previous conversation lost';end if;
  begin
    insert into public.share_replies(share_id,user_id,body) values(current_setting('test.share')::uuid,auth.uid(),'Removed friend');
    raise exception 'Former friend replied';
  exception when insufficient_privilege then null;end;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
  if exists(select 1 from public.profiles) then raise exception 'Anonymous profile listing';end if;
end $$;
rollback;
select 'Friendship, private messaging, and consented intersection tests passed.' as result;
