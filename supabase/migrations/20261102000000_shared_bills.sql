-- Finlio shared split bills.
--
-- Replaces the one-blob-per-bill backup (split_groups) with a row per bill,
-- member, expense and payment, so several people can change the same bill at
-- once without overwriting each other. Ids are made on the device, so bills
-- created offline keep their ids when they upload. Nothing is hard-deleted by
-- the app: rows get `deleted_at`, which reaches every member's device.
--
-- Who can do what (row-level security):
--   * Only members of a bill can see it, its people, expenses and payments.
--   * Any member can add people, expenses and payments.
--   * Members can change or delete the expenses and payments they added; the
--     owner can change or delete any of them.
--   * Only the owner can rename or delete the bill, or remove people.
--   * A person links their account to a member only through `join_bill`.

drop table if exists public.split_groups;

-- People's display names, so a friend who joins shows up with their name.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  updated_at timestamptz not null default now()
);

create table public.bills (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  kind text not null,
  purpose text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.bill_members (
  bill_id text not null references public.bills (id) on delete cascade,
  id text not null,
  user_id uuid references auth.users (id) on delete set null,
  name text not null,
  phone text,
  color text not null,
  invited_at timestamptz,
  joined_at timestamptz,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (bill_id, id),
  unique (bill_id, user_id)
);

create table public.bill_expenses (
  bill_id text not null references public.bills (id) on delete cascade,
  id text not null,
  title text not null,
  kind text not null,
  amount numeric(12, 2) not null check (amount > 0),
  paid_by text not null,
  shares jsonb not null,
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (bill_id, id)
);

create table public.bill_settlements (
  bill_id text not null references public.bills (id) on delete cascade,
  id text not null,
  from_member text not null,
  to_member text not null,
  amount numeric(12, 2) not null check (amount > 0),
  method text,
  recorded_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (bill_id, id)
);

-- A join link for a bill. Anyone with the token can see the bill's name and
-- people, and join it once signed in.
create table public.bill_invites (
  token text primary key default replace(gen_random_uuid()::text, '-', ''),
  bill_id text not null references public.bills (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);

create index bill_members_user on public.bill_members (user_id) where user_id is not null;
create index bill_expenses_bill on public.bill_expenses (bill_id);
create index bill_settlements_bill on public.bill_settlements (bill_id);
create index bill_invites_bill on public.bill_invites (bill_id);

-- Helpers for the policies. Security definer so a policy on bill_members can
-- ask about bill_members without recursing into its own policy.

create function public.is_bill_owner(bid text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bills b
    where b.id = bid and b.owner_id = (select auth.uid())
  );
$$;

create function public.is_bill_member(bid text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_bill_owner(bid) or exists (
    select 1 from public.bill_members m
    where m.bill_id = bid and m.user_id = (select auth.uid()) and m.deleted_at is null
  );
$$;

-- Row-level security.

alter table public.profiles enable row level security;
alter table public.bills enable row level security;
alter table public.bill_members enable row level security;
alter table public.bill_expenses enable row level security;
alter table public.bill_settlements enable row level security;
alter table public.bill_invites enable row level security;

create policy "Read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Create own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Members read bills" on public.bills
  for select to authenticated using (public.is_bill_member(id));
create policy "Create own bills" on public.bills
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owner changes bills" on public.bills
  for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create policy "Members read people" on public.bill_members
  for select to authenticated using (public.is_bill_member(bill_id));
create policy "Members add people" on public.bill_members
  for insert to authenticated
  with check (
    public.is_bill_member(bill_id)
    and (user_id is null or (user_id = (select auth.uid()) and public.is_bill_owner(bill_id)))
  );
create policy "Members update people" on public.bill_members
  for update to authenticated
  using (public.is_bill_member(bill_id)) with check (public.is_bill_member(bill_id));

create policy "Members read expenses" on public.bill_expenses
  for select to authenticated using (public.is_bill_member(bill_id));
create policy "Members add expenses" on public.bill_expenses
  for insert to authenticated
  with check (public.is_bill_member(bill_id) and created_by = (select auth.uid()));
create policy "Adder or owner changes expenses" on public.bill_expenses
  for update to authenticated
  using (
    public.is_bill_member(bill_id)
    and (created_by = (select auth.uid()) or public.is_bill_owner(bill_id))
  )
  with check (public.is_bill_member(bill_id));

create policy "Members read payments" on public.bill_settlements
  for select to authenticated using (public.is_bill_member(bill_id));
create policy "Members add payments" on public.bill_settlements
  for insert to authenticated
  with check (public.is_bill_member(bill_id) and recorded_by = (select auth.uid()));
create policy "Recorder or owner changes payments" on public.bill_settlements
  for update to authenticated
  using (
    public.is_bill_member(bill_id)
    and (recorded_by = (select auth.uid()) or public.is_bill_owner(bill_id))
  )
  with check (public.is_bill_member(bill_id));

create policy "Members read invites" on public.bill_invites
  for select to authenticated using (public.is_bill_member(bill_id));

-- Members may update people (to mark them invited), but only the owner removes
-- someone, and an account is linked to a person only through join_bill: other
-- updates keep whatever account is already linked.
create function public.guard_bill_member_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('finlio.joining', true) = 'on' then
    return new;
  end if;
  -- A device with an older copy may send the person without their account;
  -- keep the link instead of failing.
  new.user_id := old.user_id;
  new.joined_at := old.joined_at;
  if new.deleted_at is distinct from old.deleted_at and not public.is_bill_owner(old.bill_id) then
    raise exception 'Only the bill owner can remove people'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger bill_members_guard
  before update on public.bill_members
  for each row execute function public.guard_bill_member_update();

-- Invite links.

-- Returns the bill's live join token, making one if needed.
create function public.create_invite(bid text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  tok text;
begin
  if not public.is_bill_member(bid) then
    raise exception 'Not a member of this bill' using errcode = '42501';
  end if;
  select token into tok from public.bill_invites
    where bill_id = bid and expires_at > now() + interval '7 days'
    order by created_at desc limit 1;
  if tok is null then
    insert into public.bill_invites (bill_id) values (bid) returning token into tok;
  end if;
  return tok;
end;
$$;

-- What a join link shows before joining: the bill and who's on it.
create function public.invite_preview(tok text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'bill_id', b.id,
    'bill_name', b.name,
    'kind', b.kind,
    'owner_name', coalesce(
      (select m.name from public.bill_members m
        where m.bill_id = b.id and m.user_id = b.owner_id and m.deleted_at is null),
      'Someone'),
    'joined', public.is_bill_member(b.id),
    'people', coalesce((
      select json_agg(json_build_object('id', m.id, 'name', m.name, 'taken', m.user_id is not null)
        order by m.name)
      from public.bill_members m
      where m.bill_id = b.id and m.deleted_at is null), '[]'::json)
  )
  from public.bill_invites i
  join public.bills b on b.id = i.bill_id
  where i.token = tok and i.expires_at > now() and b.deleted_at is null;
$$;

-- Joins the signed-in user to a bill as one of its people (member_id), or as a
-- new person when they aren't listed. Returns the bill id.
create function public.join_bill(tok text, member_id text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  bid text;
  display_name text;
begin
  if uid is null then
    raise exception 'Sign in to join' using errcode = '42501';
  end if;
  select i.bill_id into bid
    from public.bill_invites i join public.bills b on b.id = i.bill_id
    where i.token = tok and i.expires_at > now() and b.deleted_at is null;
  if bid is null then
    raise exception 'This invite link has expired' using errcode = 'P0002';
  end if;
  if public.is_bill_member(bid) then
    return bid;
  end if;

  perform set_config('finlio.joining', 'on', true);
  if member_id is not null then
    update public.bill_members
      set user_id = uid, joined_at = now(), updated_at = now()
      where bill_id = bid and id = member_id and user_id is null and deleted_at is null;
    if not found then
      raise exception 'Someone already joined as that person' using errcode = '23505';
    end if;
  else
    select coalesce(nullif(p.name, ''), split_part(u.email, '@', 1), 'Friend') into display_name
      from auth.users u left join public.profiles p on p.id = u.id
      where u.id = uid;
    insert into public.bill_members (bill_id, id, user_id, name, color, joined_at, updated_at)
      values (bid, 'u' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), uid,
              display_name, '#C9B8FF', now(), now());
  end if;
  return bid;
end;
$$;

revoke execute on function public.create_invite(text) from public, anon;
revoke execute on function public.join_bill(text, text) from public, anon;
grant execute on function public.create_invite(text) to authenticated;
grant execute on function public.join_bill(text, text) to authenticated;
grant execute on function public.invite_preview(text) to anon, authenticated;

-- Live updates: members' apps hear about changes as they happen.
alter publication supabase_realtime
  add table public.bills, public.bill_members, public.bill_expenses, public.bill_settlements;
