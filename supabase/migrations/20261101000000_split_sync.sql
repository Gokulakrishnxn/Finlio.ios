-- Finlio cloud sync, step 1: back up each user's split bills.
--
-- Each bill is stored whole as JSON, the same shape the app keeps on the
-- device, so sync is a simple newest-wins merge per bill. Deleted bills keep
-- a row with `deleted_at` set, so the deletion reaches the user's other devices.
--
-- Row-level security: a signed-in user can only read and write their own rows.
-- Sharing a bill with friends comes later, through a members table.

create table public.split_groups (
  id text not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  primary key (owner_id, id)
);

create index split_groups_owner_updated on public.split_groups (owner_id, updated_at desc);

alter table public.split_groups enable row level security;

create policy "Users read their own bills"
  on public.split_groups for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Users add their own bills"
  on public.split_groups for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "Users change their own bills"
  on public.split_groups for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Users remove their own bills"
  on public.split_groups for delete
  to authenticated
  using ((select auth.uid()) = owner_id);
