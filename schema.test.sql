-- Access rules, checked as each kind of user. Run after schema.sql (SQL editor or psql); it rolls itself back.
-- A failed assert aborts with its message; "schema ok" at the end means everything passed.
begin;

create function _as(p_user uuid, p_night uuid default null) returns void language plpgsql as $$
begin
  perform set_config('role', case when p_user is null then 'anon' else 'authenticated' end, true);
  perform set_config('request.jwt.claims', coalesce(json_build_object('sub', p_user)::text, ''), true);
  perform set_config('request.headers', coalesce(json_build_object('x-night', p_night)::text, ''), true);
end $$;

-- Rows the statement touched (or returned), -1 if the database refused it.
create function _rows(p_sql text) returns int language plpgsql as $$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
exception when others then return -1;
end $$;

do $$
declare
  admin uuid := '00000000-0000-0000-0000-000000000001';  -- creates the group
  host uuid := '00000000-0000-0000-0000-000000000002';   -- starts the night
  member uuid := '00000000-0000-0000-0000-000000000003';
  outsider uuid := '00000000-0000-0000-0000-000000000004';
  g uuid; other_g uuid; code text; n uuid;
begin
  insert into auth.users (id) values (admin), (host), (member), (outsider);

  -- Profiles: only your own.
  perform _as(admin);
  insert into profiles values (admin, 'Admin', '000000');
  assert _rows(format('insert into profiles values (%L, ''Fake'', ''000000'')', host)) = -1, 'cannot create someone else''s profile';
  perform _as(host); insert into profiles values (host, 'Host', '000000');
  perform _as(member); insert into profiles values (member, 'Member', '000000');
  perform _as(outsider); insert into profiles values (outsider, 'Outsider', '000000');
  other_g := create_group('Other');

  -- Groups and invites.
  perform _as(admin);
  g := create_group('Hood');
  select invite_code into code from groups where id = g;
  perform _as(host);
  assert code ~ '^[A-HJKMNP-Z2-9]{6}$', 'the invite code is six easy characters';
  assert _rows('select join_group(''ZZZZZ1'')') = -1, 'wrong invite code is refused';
  assert join_group(code) = g and join_group(lower(code) || ' ') = g, 'joining is idempotent, however the code was typed';
  perform _as(member); perform join_group(code);
  assert (select count(*) from group_members where group_id = g) = 3, 'members see the member list';
  assert (select count(*) from profiles) = 3, 'members see profiles of their group only';

  perform _as(outsider);
  assert (select count(*) from groups where id = g) = 0, 'outsider cannot see the group';
  assert (select count(*) from group_members where group_id = g) = 0, 'outsider cannot see members';
  assert (select count(*) from profiles) = 1, 'outsider sees only their own profile';
  assert _rows(format('select create_night(%L, ''x'', 25)', g)) = -1, 'outsider cannot start a night';
  perform _as(null);
  assert _rows('select create_group(''x'')') = -1, 'signed-out visitor cannot create a group';

  -- A night: the starter is seated and is its admin.
  perform _as(host);
  n := create_night(g, 'Night', 25);
  assert (select count(*) from players where night_id = n and user_id = host) = 1, 'starter is seated';
  assert (select count(*) from night_admins where night_id = n and user_id = host) = 1, 'starter is night admin';

  -- A night invite seats the newcomer once; another group's code gets nobody into this night.
  perform _as(outsider);
  perform join_night((select invite_code from groups where id = other_g), n);
  perform _as(member);
  assert _rows(format('select join_night(''ZZZZZ1'', %L)', n)) = -1, 'night invite needs a valid code';
  perform join_night(code, n); perform join_night(code, n);
  assert (select count(*) from players where night_id = n and user_id = member) = 1, 'night invite seats the newcomer once';
  assert (select count(*) from players where night_id = n) = 2, 'another group''s code seats nobody';
  perform _as(host); delete from players where night_id = n and user_id = member;
  insert into players (night_id, name) values (n, 'Member');
  -- Without a code only group members can seat themselves; a taken name gets a number.
  perform _as(outsider);
  assert _rows(format('select join_night(null, %L)', n)) = -1, 'a spectator from outside the group cannot take a seat';
  perform _as(member); perform join_night(null, n);
  assert (select name from players where night_id = n and user_id = member) = 'Member 2', 'a taken name gets a number';
  perform _as(host); delete from players where night_id = n and name like 'Member%';

  -- Who can read it.
  perform _as(outsider);
  assert (select count(*) from nights where id = n) = 0, 'outsider cannot see the night without the link';
  assert (select count(*) from players where night_id = n) = 0, 'outsider cannot see players without the link';
  perform _as(null);
  assert (select count(*) from nights) = 0, 'signed-out visitor sees nothing without the link';
  perform _as(null, n);
  assert (select count(*) from nights) = 1 and (select count(*) from players) = 1, 'the link shows its night';
  assert _rows(format('insert into players (night_id, name) values (%L, ''x'')', n)) = -1, 'the link is read-only';
  assert _rows('update players set buy_ins = 9') <= 0, 'the link is read-only for updates';

  -- A plain member is read-only.
  perform _as(member);
  assert (select count(*) from players where night_id = n) = 1, 'member sees the night';
  assert _rows(format('insert into players (night_id, name) values (%L, ''x'')', n)) = -1, 'member cannot add players';
  assert _rows('update players set buy_ins = 9') = 0, 'member cannot edit tallies';
  assert _rows(format('insert into night_admins values (%L, %L)', n, member)) = -1, 'member cannot make themselves admin';
  assert _rows(format('select set_closed(%L, true)', n)) = -1, 'member cannot close the night';

  -- The night admin runs the table.
  perform _as(host);
  assert _rows(format('insert into players (night_id, name, buy_ins) values (%L, ''Guest'', 1)', n)) = 1, 'night admin adds a guest';
  assert _rows(format('insert into players (night_id, user_id, name, buy_ins) values (%L, %L, ''Member'', 1)', n, member)) = 1, 'night admin seats a member';
  assert _rows(format('insert into players (night_id, user_id, name) values (%L, %L, ''Out'')', n, outsider)) = -1, 'cannot seat a user from outside the group';
  assert _rows(format('insert into night_admins values (%L, %L)', n, outsider)) = -1, 'cannot appoint a user from outside the group';
  assert _rows(format('insert into night_admins values (%L, %L)', n, member)) = 1, 'night admin appoints another';
  assert _rows(format('delete from night_admins where night_id = %L and user_id = %L', n, member)) = 1, 'night admin removes an appointment';
  assert _rows('update players set final_hands = 0 where name = ''Host''') = 1, 'night admin sets a final stack';

  -- Food orders: the night admin's to write, and a seat in one stays put.
  assert _rows(format('insert into food (night_id, order_id, payer_id, player_id, amount) select %L, gen_random_uuid(), h.id, g.id, 40 from players h, players g where h.name = ''Host'' and g.name = ''Guest''', n)) = 1, 'night admin records a food order';
  assert _rows('delete from players where name = ''Guest''') = -1, 'a seat with a food share cannot be removed';
  perform _as(member);
  assert _rows(format('insert into food (night_id, order_id, payer_id, player_id, amount) select %L, gen_random_uuid(), id, id, 5 from players where name = ''Member''', n)) = -1, 'member cannot record food';
  assert _rows('delete from food') = 0, 'member cannot delete food';
  perform _as(null, n);
  assert (select count(*) from food) = 1, 'the link shows the food';
  perform _as(outsider);
  assert (select count(*) from food) = 0, 'outsider cannot see the food';

  -- A group admin is admin of every night.
  perform _as(admin);
  assert _rows('update players set final_hands = 1 where name = ''Guest''') = 1, 'group admin edits any night';
  assert _rows(format('select set_closed(%L, true)', n)) = -1, 'cannot close before everyone has a final stack';
  assert _rows('update players set final_hands = 2 where name = ''Member''') = 1;
  perform set_closed(n, true);
  assert _rows('update players set buy_ins = 9') = 0, 'a closed night is frozen';
  assert _rows('delete from food') = 0, 'and so is its food';
  perform set_closed(n, false);

  -- Group roles: promotion only, and nothing else about a membership can change.
  perform _as(host);
  assert _rows(format('update group_members set is_admin = true where group_id = %L', g)) = 0, 'member cannot promote';
  assert _rows(format('select reset_invite(%L)', g)) = -1, 'member cannot reset the invite';
  assert _rows(format('update groups set name = ''x'' where id = %L', g)) = 0, 'member cannot rename the group';
  perform _as(admin);
  assert _rows(format('update group_members set is_admin = true where user_id = %L', host)) = 1, 'admin promotes';
  assert _rows(format('update group_members set is_admin = false where user_id = %L', host)) = -1, 'no demotion';
  assert _rows(format('update group_members set user_id = %L where user_id = %L', outsider, member)) = -1, 'cannot swap who a membership belongs to';
  assert _rows(format('insert into group_members values (%L, %L)', g, outsider)) = -1, 'cannot add members without an invite';
  assert _rows(format('update groups set created_at = now() where id = %L', g)) = -1, 'only name and hand value are editable';
  assert _rows(format('update groups set invite_code = ''AAAAAA'' where id = %L', g)) = -1, 'nobody picks the invite code';
  assert _rows(format('select reset_invite(%L)', g)) = 1, 'admin resets the invite';
  assert _rows(format('update groups set name = ''Hood 2'', hand_value = 50 where id = %L', g)) = 1, 'admin edits the group';
  assert _rows(format('select reset_invite(%L)', other_g)) = -1, 'not in someone else''s group';
  perform _as(outsider);
  assert _rows(format('select join_group(%L)', code)) = -1, 'the old invite stops working';

  -- Deleting: group admins only, and never another admin.
  perform _as(member);
  assert _rows(format('delete from nights where id = %L', n)) = 0, 'member cannot delete a night';
  assert _rows(format('delete from group_members where group_id = %L', g)) = 0, 'member cannot remove members';
  perform _as(admin);
  assert _rows(format('delete from group_members where group_id = %L', g)) = 1, 'admin removes plain members, never admins';
  assert _rows(format('delete from nights where id = %L', n)) = 1, 'admin deletes a night';
  perform _as(null);
  assert (select count(*) from players where night_id = n) = 0, 'its seats go with it';

  -- Profiles: edit your own only.
  perform _as(host);
  assert _rows('update profiles set name = ''New''') = 1, 'profile edits touch only your own row';

  perform _as(null);
  reset role;
end $$;

rollback;
select 'schema ok' as result;
