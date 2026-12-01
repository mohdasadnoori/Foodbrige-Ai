
-- ==========================================
-- FOODBRIDGE AI
-- Database Schema
-- Developed by Mohammad Asad Noori
-- ==========================================

create extension if not exists pgcrypto;

-- 1. NGO REGISTRATION
create table if not exists public.ngos (
    id uuid primary key default gen_random_uuid(),
    ngo_name text not null,
    registration_number text,
    contact_person text not null,
    email text not null,
    phone text not null,
    address text not null,
    city text not null,
    state text not null,
    description text,
    verification_status text not null default 'pending'
        check (verification_status in ('pending','verified','rejected')),
    created_at timestamptz not null default now()
);

-- 2. FOOD LISTINGS
create table if not exists public.food_listings (
    id uuid primary key default gen_random_uuid(),
    donor_name text not null,
    event_name text,
    food_title text not null,
    food_category text not null,
    description text,
    quantity numeric(10,2) not null check (quantity > 0),
    quantity_unit text not null default 'meals',
    area text not null,
    city text not null,
    state text not null,
    pickup_start_at timestamptz,
    pickup_end_at timestamptz,
    donor_phone text not null,
    food_prepared_at timestamptz,
    listing_status text not null default 'pending'
        check (listing_status in ('pending','approved','rejected','claimed','expired')),
    created_at timestamptz not null default now()
);

-- 3. DONATION REQUESTS
create table if not exists public.donation_requests (
    id uuid primary key default gen_random_uuid(),
    food_listing_id uuid not null
        references public.food_listings(id) on delete cascade,
    ngo_id uuid not null
        references public.ngos(id) on delete cascade,
    requested_quantity numeric(10,2) not null
        check (requested_quantity > 0),
    message text,
    request_status text not null default 'pending'
        check (request_status in ('pending','accepted','rejected','completed')),
    created_at timestamptz not null default now()
);

-- 4. INDEXES
create index if not exists ngos_city_idx
on public.ngos(city);

create index if not exists food_listings_city_idx
on public.food_listings(city);

create index if not exists food_listings_status_idx
on public.food_listings(listing_status);

create index if not exists donation_requests_listing_idx
on public.donation_requests(food_listing_id);

create index if not exists donation_requests_ngo_idx
on public.donation_requests(ngo_id);

-- 5. ENABLE ROW LEVEL SECURITY
alter table public.ngos enable row level security;
alter table public.food_listings enable row level security;
alter table public.donation_requests enable row level security;

-- 6. REMOVE PREVIOUS POLICIES
drop policy if exists "Public NGO registration" on public.ngos;
drop policy if exists "Public food submission" on public.food_listings;
drop policy if exists "Public donation requests" on public.donation_requests;

-- 7. PUBLIC NGO REGISTRATION
create policy "Public NGO registration"
on public.ngos
for insert
to anon
with check (
    length(trim(ngo_name)) between 2 and 150
    and length(trim(contact_person)) between 2 and 100
    and length(trim(email)) between 5 and 254
    and length(trim(phone)) between 7 and 25
);

-- 8. PUBLIC FOOD SUBMISSION
create policy "Public food submission"
on public.food_listings
for insert
to anon
with check (
    length(trim(donor_name)) between 2 and 100
    and length(trim(food_title)) between 2 and 150
    and quantity > 0
    and length(trim(donor_phone)) between 7 and 25
);

-- 9. PUBLIC DONATION REQUESTS
create policy "Public donation requests"
on public.donation_requests
for insert
to anon
with check (
    requested_quantity > 0
);

-- 10. PUBLIC FOOD BOARD VIEW
create or replace view public.public_food_listings
with (security_barrier = true)
as
select
    id,
    donor_name,
    event_name,
    food_title,
    food_category,
    description,
    quantity,
    quantity_unit,
    area,
    city,
    state,
    pickup_start_at,
    pickup_end_at,
    food_prepared_at,
    created_at
from public.food_listings
where listing_status = 'approved'
and (
    pickup_end_at is null
    or pickup_end_at > now()
);

-- 11. PERMISSIONS
revoke all on public.ngos from anon, public;
revoke all on public.food_listings from anon, public;
revoke all on public.donation_requests from anon, public;

grant insert on public.ngos to anon;
grant insert on public.food_listings to anon;
grant insert on public.donation_requests to anon;

revoke all on public.public_food_listings from anon, public;
grant select on public.public_food_listings to anon;

-- ==========================================
-- FOODBRIDGE AI DATABASE SCHEMA COMPLETE
-- ==========================================
