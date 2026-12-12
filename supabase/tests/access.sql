-- Transactional access-control regression tests. No fixtures survive rollback.
begin;
select set_config('test.owner', gen_random_uuid()::text, true),
       set_config('test.other', gen_random_uuid()::text, true),
       set_config('test.public_collection', gen_random_uuid()::text, true),
       set_config('test.private_collection', gen_random_uuid()::text, true),
       set_config('test.public_clip', gen_random_uuid()::text, true),
       set_config('test.private_clip', gen_random_uuid()::text, true);
insert into auth.users(id) values (current_setting('test.owner')::uuid), (current_setting('test.other')::uuid);
insert into public.profiles(id,display_name) values (current_setting('test.owner')::uuid,'Access test owner'),(current_setting('test.other')::uuid,'Access test visitor');
insert into public.collections(id,owner_id,title,is_public) values
(current_setting('test.public_collection')::uuid,current_setting('test.owner')::uuid,'Public access test',true),
(current_setting('test.private_collection')::uuid,current_setting('test.owner')::uuid,'Private access test',false);
insert into public.clips(id,collection_id,youtube_id,title) values
(current_setting('test.public_clip')::uuid,current_setting('test.public_collection')::uuid,'jfKfPfyJRdk','Public test video'),
(current_setting('test.private_clip')::uuid,current_setting('test.private_collection')::uuid,'jfKfPfyJRdk','Private test video');
insert into public.watches(user_id,clip_id,shared) values
(current_setting('test.owner')::uuid,current_setting('test.public_clip')::uuid,false),
(current_setting('test.owner')::uuid,current_setting('test.private_clip')::uuid,true);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.other'),true);
do $$
declare affected integer;
begin
  if exists(select 1 from public.collections where id=current_setting('test.private_collection')::uuid) then raise exception 'Private collection leaked'; end if;
  if exists(select 1 from public.clips where id=current_setting('test.private_clip')::uuid) then raise exception 'Private clip leaked'; end if;
  if exists(select 1 from public.watches where user_id=current_setting('test.owner')::uuid) then raise exception 'Private watch leaked'; end if;
  if not exists(select 1 from public.clips where id=current_setting('test.public_clip')::uuid) then raise exception 'Public clip inaccessible'; end if;
  update public.collections set title='Hijacked' where id=current_setting('test.public_collection')::uuid;
  get diagnostics affected=row_count;
  if affected<>0 then raise exception 'Unauthorized collection update succeeded'; end if;
  delete from public.clips where id=current_setting('test.public_clip')::uuid;
  get diagnostics affected=row_count;
  if affected<>0 then raise exception 'Unauthorized clip deletion succeeded'; end if;
  update public.profiles set display_name='Forged' where id=current_setting('test.owner')::uuid;
  get diagnostics affected=row_count;
  if affected<>0 then raise exception 'Unauthorized profile update succeeded'; end if;
  begin
    insert into public.clips(collection_id,youtube_id,title) values(current_setting('test.public_collection')::uuid,'M7lc1UVf-VE','Injected');
    raise exception 'Unauthorized clip insert succeeded';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.watches(user_id,clip_id) values(current_setting('test.other')::uuid,current_setting('test.private_clip')::uuid);
    raise exception 'Private clip watch insert succeeded';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.collections(owner_id,title) values(current_setting('test.owner')::uuid,'Forged');
    raise exception 'Forged ownership succeeded';
  exception when insufficient_privilege then null; end;
  insert into public.follows(follower_id,following_id) values(current_setting('test.other')::uuid,current_setting('test.owner')::uuid);
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
do $$
begin
  if not exists(select 1 from public.clips where id=current_setting('test.private_clip')::uuid) then raise exception 'Owner cannot see private clip'; end if;
  if exists(select 1 from public.follows where follower_id=current_setting('test.other')::uuid) then raise exception 'Following list leaked'; end if;
  update public.watches set shared=true where user_id=current_setting('test.owner')::uuid and clip_id=current_setting('test.public_clip')::uuid;
  if not found then raise exception 'Owner cannot share watch'; end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
begin
  if not exists(select 1 from public.watches where clip_id=current_setting('test.public_clip')::uuid) then raise exception 'Shared public watch inaccessible'; end if;
  if exists(select 1 from public.watches where clip_id=current_setting('test.private_clip')::uuid) then raise exception 'Shared private collection watch leaked'; end if;
  if exists(select 1 from public.collections where id=current_setting('test.private_collection')::uuid) then raise exception 'Anonymous private access'; end if;
end $$;
rollback;
select 'Access-control tests passed; fixtures rolled back.' as result;
