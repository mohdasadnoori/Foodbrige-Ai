-- FoodBridge: General Donation / Help Requests
-- Run this once in Supabase SQL Editor before accepting public help requests.

create table if not exists public.help_requests (
  id uuid primary key default gen_random_uuid(),
  requester_name text not null,
  requester_phone text not null,
  requester_email text,
  help_category text not null check (help_category in (
    'Food and Ration', 'Education Support', 'Medical Assistance',
    'Clothes and Essentials', 'Shelter Assistance',
    'Financial Assistance', 'Other Help'
  )),
  city text not null,
  area text not null,
  people_count integer not null default 1 check (people_count between 1 and 10000),
  details text not null,
  request_status text not null default 'pending'
    check (request_status in ('pending','accepted','rejected','completed','reopened')),
  accepted_ngo_id uuid references public.ngos(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists help_requests_status_idx
  on public.help_requests(request_status);
create index if not exists help_requests_city_idx
  on public.help_requests(city);

alter table public.help_requests enable row level security;

drop policy if exists "Public submit help requests" on public.help_requests;
create policy "Public submit help requests"
on public.help_requests for insert to anon
with check (
  length(trim(requester_name)) between 2 and 100
  and length(trim(requester_phone)) between 7 and 25
  and length(trim(help_category)) between 2 and 60
  and length(trim(city)) between 2 and 100
  and length(trim(area)) between 2 and 150
  and length(trim(details)) between 5 and 2000
  and people_count between 1 and 10000
);

-- Only authenticated FoodBridge admins can read and manage these requests.
drop policy if exists "FoodBridge admins read help requests" on public.help_requests;
create policy "FoodBridge admins read help requests"
on public.help_requests for select to authenticated
using (public.is_foodbridge_admin());

drop policy if exists "FoodBridge admins update help requests" on public.help_requests;
create policy "FoodBridge admins update help requests"
on public.help_requests for update to authenticated
using (public.is_foodbridge_admin())
with check (public.is_foodbridge_admin());

revoke all on public.help_requests from anon, public;
grant insert on public.help_requests to anon;
grant select, update on public.help_requests to authenticated;
