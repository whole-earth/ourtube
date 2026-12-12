begin;
select set_config('test.a',gen_random_uuid()::text,true),
       set_config('test.b',gen_random_uuid()::text,true),
       set_config('test.c',gen_random_uuid()::text,true),
       set_config('test.link',gen_random_uuid()::text,true),
       set_config('test.party',gen_random_uuid()::text,true);
insert into auth.users(id) values (current_setting('test.a')::uuid),
 (current_setting('test.b')::uuid),(current_setting('test.c')::uuid);
insert into public.profiles(id,display_name,share_history,ai_recommendations)
 select current_setting('test.'||name)::uuid,name,true,true from unnest(array['a','b','c']) as name;
insert into public.friendships(id,requester_id,addressee_id,status)
 values(current_setting('test.link')::uuid,current_setting('test.a')::uuid,current_setting('test.b')::uuid,'accepted');
insert into public.watch_parties(id,friendship_id,youtube_id,title,reason,source_url)
 values(current_setting('test.party')::uuid,current_setting('test.link')::uuid,'abcdefghijk','Test','Test','https://www.youtube.com/watch?v=abcdefghijk');

set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.a'),true);
insert into public.watch_party_messages(party_id,user_id,body)
 values(current_setting('test.party')::uuid,auth.uid(),'Tonight?');
do $$ begin
 begin
  insert into public.watch_party_messages(party_id,user_id,body)
   values(current_setting('test.party')::uuid,current_setting('test.b')::uuid,'Forged');
  raise exception 'Impersonation succeeded';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.b'),true);
do $$ begin
 if not exists(select 1 from public.watch_party_messages where party_id=current_setting('test.party')::uuid and body='Tonight?')
 then raise exception 'Second participant cannot read'; end if;
end $$;
insert into public.watch_party_messages(party_id,user_id,body)
 values(current_setting('test.party')::uuid,auth.uid(),'Sure!');
select set_config('request.jwt.claim.sub',current_setting('test.c'),true);
do $$ begin
 if exists(select 1 from public.watch_party_messages where party_id=current_setting('test.party')::uuid)
 then raise exception 'Outsider read chat'; end if;
 begin
  insert into public.watch_party_messages(party_id,user_id,body)
   values(current_setting('test.party')::uuid,auth.uid(),'Intruder');
  raise exception 'Outsider posted';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.a'),true);
do $$ begin
 if (select count(*) from public.watch_party_messages where party_id=current_setting('test.party')::uuid) <> 2
 then raise exception 'Reply missing'; end if;
end $$;
update public.profiles set share_history=false where id=auth.uid();
select set_config('request.jwt.claim.sub',current_setting('test.b'),true);
do $$ begin
 if exists(select 1 from public.watch_party_messages where party_id=current_setting('test.party')::uuid)
 then raise exception 'Chat visible after consent revoked'; end if;
 begin
  insert into public.watch_party_messages(party_id,user_id,body)
   values(current_setting('test.party')::uuid,auth.uid(),'Revoked');
  raise exception 'Chat writable after revocation';
 exception when insufficient_privilege then null; end;
end $$;
delete from public.friendships where id=current_setting('test.link')::uuid;
reset role;
do $$ begin
 if exists(select 1 from public.watch_party_messages where party_id=current_setting('test.party')::uuid)
 then raise exception 'Chat survived removal'; end if;
 if has_table_privilege('anon','public.watch_party_messages','SELECT')
 or has_any_column_privilege('anon','public.watch_party_messages','INSERT')
 then raise exception 'Anonymous credentials have chat privileges'; end if;
end $$;
rollback;
select 'Party conversation tests passed' as result;
