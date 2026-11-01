-- Lets a bill's owner read it directly, not only through is_bill_member.
--
-- The app uploads with upsert (insert ... on conflict do update), and Postgres
-- checks the read policy against the new row too. is_bill_member looks the
-- bill up in the table, where a bill being created isn't visible yet, so every
-- new bill was refused with 42501.

drop policy "Members read bills" on public.bills;
create policy "Members read bills" on public.bills
  for select to authenticated
  using ((select auth.uid()) = owner_id or public.is_bill_member(id));
