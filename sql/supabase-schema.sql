-- SwiftBuy x Supabase — run this in Supabase Dashboard > SQL Editor > New Query
-- Paste the WHOLE file and click Run.

-- 1) Enable UUIDs
create extension if not exists "pgcrypto";

-- 2) Products
create table if not exists public.products (
  id bigint generated always as identity primary key,
  name text not null,
  category text not null check (category in ('Electronics','Fashion','Home','Beauty','Sports')),
  price numeric(10,2) not null check (price >= 0),
  old_price numeric(10,2),
  rating numeric(3,1) default 4.5,
  reviews int default 0,
  emoji text default '🛍️',
  image_url text,
  description text,
  stock int default 100,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- 3) Profiles (1 row per auth user)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  phone text,
  address text,
  city text,
  avatar_url text,
  created_at timestamptz default now()
);
alter table public.profiles add column if not exists avatar_url text;

-- 4) Cart (persisted per user, replaces localStorage)
create table if not exists public.cart_items (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id bigint not null references public.products(id) on delete cascade,
  qty int not null default 1 check (qty > 0),
  created_at timestamptz default now(),
  unique(user_id, product_id)
);

-- 5) Wishlist
create table if not exists public.wishlist_items (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id bigint not null references public.products(id) on delete cascade,
  created_at timestamptz default now(),
  unique(user_id, product_id)
);

-- 6) Orders + order items
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  order_number text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  email text not null,
  address text not null,
  city text,
  phone text,
  payment_method text default 'Pay on Delivery',
  promo_code text,
  subtotal numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  shipping numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  status text default 'pending' check (status in ('pending','paid','shipped','delivered','cancelled')),
  created_at timestamptz default now()
);
create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(10,2) not null,
  qty int not null,
  created_at timestamptz default now()
);

-- 7) Row Level Security
alter table public.products enable row level security;
alter table public.profiles enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Products: everyone can read active products
drop policy if exists "products read" on public.products;
create policy "products read" on public.products for select using (is_active = true);

-- Cart / wishlist: only own rows
drop policy if exists "own cart" on public.cart_items;
create policy "own cart" on public.cart_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own wishlist" on public.wishlist_items;
create policy "own wishlist" on public.wishlist_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Profiles: only own
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);

-- Profile photos are public to display, but each signed-in user can manage only their own files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Avatar images are publicly readable" on storage.objects;
create policy "Avatar images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'avatars');
drop policy if exists "Users upload their own avatar" on storage.objects;
create policy "Users upload their own avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users update their own avatar" on storage.objects;
create policy "Users update their own avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users delete their own avatar" on storage.objects;
create policy "Users delete their own avatar"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Orders: anyone can create (guest checkout), users see their own, anon sees none after insert
drop policy if exists "orders insert" on public.orders;
create policy "orders insert" on public.orders for insert with check (true);
drop policy if exists "orders read own" on public.orders;
create policy "orders read own" on public.orders for select using (auth.uid() = user_id);
drop policy if exists "order items insert" on public.order_items;
create policy "order items insert" on public.order_items for insert with check (true);
drop policy if exists "order items read" on public.order_items;
create policy "order items read" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
);
