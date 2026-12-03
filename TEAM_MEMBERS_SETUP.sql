-- FoodBridge Team Members security setup
-- Run this in Supabase SQL Editor after confirming admin_users has
-- user_id, full_name and role columns, with roles super_admin and admin.

-- This helper runs with the table owner's privileges to avoid RLS recursion.
create or replace function public.is_foodbridge_super_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = auth.uid() and role = 'super_admin'
  );
$$;

revoke all on function public.is_foodbridge_super_admin() from public;
grant execute on function public.is_foodbridge_super_admin() to authenticated;

alter table public.admin_users enable row level security;
drop policy if exists "Super admins can view team members" on public.admin_users;
create policy "Super admins can view team members"
on public.admin_users
for select
to authenticated
using (public.is_foodbridge_super_admin());

-- Account creation is intentionally NOT granted to browser SQL clients.
-- The manage-team Edge Function uses the server-only service role key and
-- independently verifies that the caller is a super_admin.
