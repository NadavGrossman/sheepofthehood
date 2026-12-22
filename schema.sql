-- Whole schema. Running it wipes every group and night.
drop table if exists food, players, night_admins, night_secrets, nights, group_members, groups, profiles, app_config cascade;
drop function if exists create_night(text, numeric), create_night(text, numeric, text), set_closed(uuid, uuid, boolean), join_group(uuid), join_night(uuid, uuid);

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 30),
  avatar text not null check (avatar ~ '^[0-9]{6}$')  -- six trait digits, see avatars.js
);

-- Six characters to read out or type, without the look-alikes (I L O 0 1). Drawn from a random uuid's first bytes.
-- shortcut: about a billion codes and no rate limit on join_group; lengthen it if groups ever number in the thousands.
create or replace function new_code() returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + get_byte(u, i) % 31, 1), '')
  from uuid_send(gen_random_uuid()) u, generate_series(0, 5) i
$$;

create table groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  hand_value numeric not null default 25 check (hand_value > 0),  -- prefilled when a night is started
  invite_code text not null unique default new_code(),
  created_at timestamptz not null default now()
);

create table group_members (
  group_id uuid references groups on delete cascade,
  user_id uuid references profiles on delete cascade,
  is_admin boolean not null default false,
  primary key (group_id, user_id)
);

create table nights (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups on delete cascade,
  name text not null check (length(name) between 1 and 60),
  hand_value numeric not null check (hand_value > 0),
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create table night_admins (
  night_id uuid references nights on delete cascade,
  user_id uuid references profiles on delete cascade,
  primary key (night_id, user_id)
);

-- user_id null = guest. name and avatar are the seat's own copy, so a later profile edit leaves past nights alone.
create table players (
  id uuid primary key default gen_random_uuid(),
  night_id uuid not null references nights on delete cascade,
  user_id uuid references profiles on delete set null,
  name text not null check (length(name) between 1 and 30),
  avatar text check (avatar ~ '^[0-9]{6}$'),
  buy_ins int check (buy_ins >= 0),
  final_hands numeric check (final_hands >= 0),
  unique (night_id, name),
  unique (night_id, user_id)
);

-- One row per share of a food order; an order's total is the sum of its rows.
-- Apart from players so the cash records stay poker only. A seat with a share can't be removed until the order is.
create table food (
  id uuid primary key default gen_random_uuid(),
  night_id uuid not null references nights on delete cascade,
  order_id uuid not null,
  payer_id uuid not null references players,
  player_id uuid not null references players,
  amount numeric not null check (amount > 0),
  unique (order_id, player_id)
);

-- Security definer so the policies below can ask these without re-entering row-level security.
create or replace function is_member(p_group uuid, p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = p_group and user_id = p_user)
$$;

create or replace function is_group_admin(p_group uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = p_group and user_id = auth.uid() and is_admin)
$$;

create or replace function shares_group(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members a join group_members b using (group_id)
                 where a.user_id = auth.uid() and b.user_id = p_user)
$$;

create or replace function night_group(p_night uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select group_id from nights where id = p_night
$$;

-- Appointed for the night, or an admin of its group.
create or replace function is_night_admin(p_night uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from night_admins where night_id = p_night and user_id = auth.uid())
      or is_group_admin(night_group(p_night))
$$;

-- The night link is a read-only pass: a request sees the night named in its x-night header.
create or replace function request_night() returns uuid language sql stable as $$
  select (nullif(current_setting('request.headers', true), '')::json ->> 'x-night')::uuid
$$;

alter table profiles enable row level security;
alter table groups enable row level security;
alter table group_members enable row level security;
alter table nights enable row level security;
alter table night_admins enable row level security;
alter table players enable row level security;
alter table food enable row level security;

create policy "read own and groupmates" on profiles for select using (id = auth.uid() or shares_group(id));
create policy "create own" on profiles for insert with check (id = auth.uid());
create policy "edit own" on profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "members read" on groups for select using (is_member(id));
create policy "admins edit" on groups for update using (is_group_admin(id)) with check (is_group_admin(id));

create policy "members read" on group_members for select using (is_member(group_id));
-- The check only passes for is_admin = true: promotion, never demotion.
create policy "admins promote" on group_members for update using (is_group_admin(group_id)) with check (is_admin);
-- Admins are never removed, so a group always keeps one.
create policy "admins remove members" on group_members for delete using (is_group_admin(group_id) and not is_admin);

create policy "members and link read" on nights for select using (is_member(group_id) or id = request_night());
create policy "admins delete" on nights for delete using (is_group_admin(group_id));

create policy "members and link read" on night_admins for select
  using (is_member(night_group(night_id)) or night_id = request_night());
create policy "admins appoint members" on night_admins for insert
  with check (is_night_admin(night_id) and is_member(night_group(night_id), user_id));
create policy "admins unappoint" on night_admins for delete using (is_night_admin(night_id));

create policy "members and link read" on players for select
  using (is_member(night_group(night_id)) or night_id = request_night());
create policy "admins edit while open" on players for all
  using (is_night_admin(night_id) and exists (select 1 from nights n where n.id = night_id and n.closed_at is null))
  with check (is_night_admin(night_id) and exists (select 1 from nights n where n.id = night_id and n.closed_at is null)
    and (user_id is null or is_member(night_group(night_id), user_id)));

create policy "members and link read" on food for select
  using (is_member(night_group(night_id)) or night_id = request_night());
create policy "admins edit while open" on food for all
  using (is_night_admin(night_id) and exists (select 1 from nights n where n.id = night_id and n.closed_at is null))
  with check (is_night_admin(night_id) and exists (select 1 from nights n where n.id = night_id and n.closed_at is null)
    and not exists (select 1 from players p where p.id in (payer_id, player_id) and p.night_id <> food.night_id));

-- Supabase grants everything on new tables by default; start from nothing so the column grants below mean something.
revoke all on profiles, groups, group_members, nights, night_admins, players, food from anon, authenticated;
grant select on nights, night_admins, players, food to anon, authenticated;
grant select on profiles, groups, group_members to authenticated;
grant insert (id, name, avatar), update (name, avatar) on profiles to authenticated;
grant update (name, hand_value) on groups to authenticated;
grant update (is_admin) on group_members to authenticated;
grant insert, delete on night_admins to authenticated;
grant delete on nights, group_members to authenticated;
grant insert, update, delete on players to authenticated;
grant insert, delete on food to authenticated;

create or replace function create_group(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into groups (name) values (p_name) returning id into v_id;
  insert into group_members values (v_id, auth.uid(), true);
  return v_id;
end $$;

create or replace function reset_invite(p_group uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_group_admin(p_group) then raise exception 'רק מנהל של הקבוצה יכול לעשות את זה'; end if;
  update groups set invite_code = new_code() where id = p_group;
end $$;

create or replace function join_group(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from groups where invite_code = upper(trim(p_code));
  if v_id is null then raise exception 'ההזמנה כבר לא בתוקף'; end if;
  insert into group_members (group_id, user_id) values (v_id, auth.uid()) on conflict do nothing;
  return v_id;
end $$;

-- Taking a seat yourself: group members can, and so can anyone holding the group's invite code, who joins the group first.
-- A name already at the table gets a number after it, as in the add-players dialog.
create or replace function join_night(p_code text, p_night uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_group uuid := night_group(p_night); v_name text; v_base text; v_avatar text; v_i int := 1;
begin
  -- A code for some other group joins that group and seats nobody here.
  if p_code is not null and join_group(p_code) is distinct from v_group then return; end if;
  if not is_member(v_group) then raise exception 'ההזמנה כבר לא בתוקף'; end if;
  if (select closed_at is not null from nights where id = p_night) then return; end if;
  select name, name, avatar into v_name, v_base, v_avatar from profiles where id = auth.uid();
  while exists (select 1 from players where night_id = p_night and name = v_name and user_id is distinct from auth.uid()) loop
    v_i := v_i + 1;
    v_name := left(v_base, 27) || ' ' || v_i;
  end loop;
  insert into players (night_id, user_id, name, avatar, buy_ins) values (p_night, auth.uid(), v_name, v_avatar, 1)
    on conflict (night_id, user_id) do nothing;
end $$;

-- Whoever starts the night is seated and is its first admin.
create or replace function create_night(p_group uuid, p_name text, p_hand_value numeric) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not is_member(p_group) then raise exception 'הקבוצה לא נמצאה'; end if;
  insert into nights (group_id, name, hand_value) values (p_group, p_name, p_hand_value) returning id into v_id;
  insert into night_admins values (v_id, auth.uid());
  insert into players (night_id, user_id, name, avatar, buy_ins)
    select v_id, id, name, avatar, 1 from profiles where id = auth.uid();
  return v_id;
end $$;

create or replace function set_closed(p_night uuid, p_closed boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_night_admin(p_night) then raise exception 'רק מנהל של הערב יכול לעשות את זה'; end if;
  if p_closed then
    if (select count(*) < 2 or count(*) filter (where buy_ins is null or final_hands is null) > 0
        from players where night_id = p_night) then
      raise exception 'לא כל השחקנים עדכנו ערימה סופית';
    end if;
    if (select sum(final_hands - buy_ins) <> 0 from players where night_id = p_night) then
      raise exception 'הצ׳יפים לא מתאזנים';
    end if;
  end if;
  update nights set closed_at = case when p_closed then now() end where id = p_night;
end $$;

revoke execute on function create_group(text), reset_invite(uuid), join_group(text), join_night(text, uuid), create_night(uuid, text, numeric), set_closed(uuid, boolean) from public, anon;
grant execute on function create_group(text), reset_invite(uuid), join_group(text), join_night(text, uuid), create_night(uuid, text, numeric), set_closed(uuid, boolean) to authenticated;
