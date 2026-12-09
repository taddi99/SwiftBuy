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
  colors text[] not null default '{}',
  sizes text[] not null default '{}',
  is_active boolean default true,
  created_at timestamptz default now()
);
alter table public.products add column if not exists colors text[] not null default '{}';
alter table public.products add column if not exists sizes text[] not null default '{}';
update public.products set stock = 100 where stock is null;
update public.products set stock = 0 where stock < 0;
alter table public.products alter column stock set default 100;
alter table public.products alter column stock set not null;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'products_stock_nonnegative_check'
      and conrelid = 'public.products'::regclass
  ) then
    alter table public.products add constraint products_stock_nonnegative_check check (stock >= 0);
  end if;
end
$$;

-- 3) Profiles (1 row per auth user)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  phone text,
  address text,
  city text,
  avatar_url text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz default now()
);
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists role text not null default 'customer';
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles add constraint profiles_role_check check (role in ('customer','admin'));
  end if;
end
$$;
create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and (select auth.uid()) is not null then
    raise exception 'Profile role can only be changed by a database administrator.';
  end if;
  return new;
end;
$$;
create or replace function public.validate_profile_phone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.phone is not null and new.phone !~ '^\+[1-9][0-9]{7,14}$'
     and (tg_op = 'INSERT' or new.phone is distinct from old.phone) then
    raise exception 'Enter a valid phone number with country code.';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_validate_phone on public.profiles;
create trigger profiles_validate_phone
  before insert or update of phone on public.profiles
  for each row execute function public.validate_profile_phone();

drop trigger if exists profiles_prevent_role_change on public.profiles;
create trigger profiles_prevent_role_change
  before update on public.profiles
  for each row execute function public.prevent_profile_role_change();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'phone','') !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Enter a valid phone number with country code.';
  end if;
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'phone',
    'customer'
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    phone = coalesce(excluded.phone, public.profiles.phone);
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

insert into public.profiles (id, email, full_name, phone, role)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data ->> 'full_name', ''),
  case
    when u.raw_user_meta_data ->> 'phone' ~ '^\+[1-9][0-9]{7,14}$'
      then u.raw_user_meta_data ->> 'phone'
    else null
  end,
  'customer'
from auth.users u
on conflict (id) do update set
  email = excluded.email,
  full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
  phone = coalesce(excluded.phone, public.profiles.phone);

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
  invoice_number text unique,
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
  credit_due numeric(10,2) not null default 0,
  stock_reserved boolean not null default false,
  status text default 'pending' check (status in ('pending','confirmed','processing','paid','shipped','delivered','cancelled')),
  created_at timestamptz default now()
);
alter table public.orders add column if not exists invoice_number text;
alter table public.orders add column if not exists credit_due numeric(10,2) not null default 0;
alter table public.orders add column if not exists stock_reserved boolean not null default false;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_credit_due_nonnegative_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders add constraint orders_credit_due_nonnegative_check check (credit_due >= 0);
  end if;
end
$$;
update public.orders set invoice_number = 'INV-' || order_number where invoice_number is null;
create unique index if not exists orders_invoice_number_key on public.orders(invoice_number);
alter table public.orders alter column invoice_number set not null;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending','confirmed','processing','paid','shipped','delivered','cancelled'));
create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  product_name text not null,
  product_image_url text,
  unit_price numeric(10,2) not null,
  qty int not null,
  created_at timestamptz default now()
);
alter table public.order_items add column if not exists product_image_url text;
create table if not exists public.payments (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  payment_method text not null check (payment_method in ('Ecocash','Pay on Delivery')),
  amount numeric(10,2) not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  reference text,
  created_at timestamptz not null default now()
);
alter table public.payments alter column user_id drop not null;
alter table public.payments drop constraint if exists payments_user_id_fkey;
alter table public.payments add constraint payments_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text,
  rating int not null check (rating between 1 and 5),
  comment text,
  status text not null default 'approved',
  admin_reply text,
  created_at timestamptz not null default now()
);
alter table public.reviews add column if not exists status text not null default 'approved';
alter table public.reviews add column if not exists admin_reply text;
alter table public.reviews drop constraint if exists reviews_status_check;
alter table public.reviews add constraint reviews_status_check
  check (status in ('pending','approved','hidden'));
create unique index if not exists reviews_user_product_unique
  on public.reviews(user_id, product_id);

create or replace function public.sync_cancelled_order_stock()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  line record;
begin
  if tg_op = 'DELETE' then
    if old.stock_reserved then
      for line in
        select product_id, qty from public.order_items
        where order_id = old.id and product_id is not null
      loop
        update public.products set stock = stock + line.qty where id = line.product_id;
      end loop;
    end if;
    return old;
  end if;

  if old.status is distinct from new.status and new.status = 'cancelled' and old.status <> 'cancelled' and old.stock_reserved then
    for line in
      select product_id, qty from public.order_items
      where order_id = old.id and product_id is not null
    loop
      update public.products set stock = stock + line.qty where id = line.product_id;
    end loop;
    new.stock_reserved := false;
  elsif old.status = 'cancelled' and new.status <> 'cancelled' and not old.stock_reserved then
    for line in
      select product_id, qty from public.order_items
      where order_id = old.id and product_id is not null
    loop
      update public.products set stock = stock - line.qty
       where id = line.product_id and stock >= line.qty;
      if not found then
        raise exception 'Insufficient stock to reopen this order.';
      end if;
    end loop;
    new.stock_reserved := true;
  end if;
  return new;
end;
$$;
drop trigger if exists orders_sync_cancelled_stock on public.orders;
create trigger orders_sync_cancelled_stock
  before update of status or delete on public.orders
  for each row execute function public.sync_cancelled_order_stock();

-- 7) Row Level Security
alter table public.products enable row level security;
alter table public.profiles enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.reviews enable row level security;

revoke all on public.reviews from anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.reviews to authenticated;

drop policy if exists "reviews are public" on public.reviews;
create policy "reviews are public" on public.reviews
  for select to anon, authenticated using (status = 'approved' or auth.uid() = user_id);
drop policy if exists "users insert own reviews" on public.reviews;
create policy "users insert own reviews" on public.reviews
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "users update own reviews" on public.reviews;
create policy "users update own reviews" on public.reviews
  for update to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "users delete own reviews" on public.reviews;
create policy "users delete own reviews" on public.reviews
  for delete to authenticated using (auth.uid() = user_id);

-- Products: everyone can read active products
drop policy if exists "products read" on public.products;
create policy "products read" on public.products for select using (is_active = true);

-- Cart / wishlist: only own rows
drop policy if exists "own cart" on public.cart_items;
create policy "own cart" on public.cart_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own wishlist" on public.wishlist_items;
create policy "own wishlist" on public.wishlist_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Profiles: users can read and update their own record; role changes are blocked by a trigger.
drop policy if exists "own profile" on public.profiles;
drop policy if exists "profiles own select" on public.profiles;
drop policy if exists "profiles own insert" on public.profiles;
drop policy if exists "profiles own update" on public.profiles;
create policy "profiles own select" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "profiles own insert" on public.profiles for insert to authenticated
  with check (auth.uid() = id and role = 'customer');
create policy "profiles own update" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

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

-- Authenticated customers can read their own orders; order creation uses place_order().
drop policy if exists "orders insert" on public.orders;
create policy "orders insert" on public.orders for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "orders read own" on public.orders;
create policy "orders read own" on public.orders for select using (auth.uid() = user_id);
drop policy if exists "order items insert" on public.order_items;
create policy "order items insert" on public.order_items for insert to authenticated with check (
  exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
);
drop policy if exists "order items read" on public.order_items;
create policy "order items read" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
);

drop policy if exists "payments read own" on public.payments;
create policy "payments read own" on public.payments for select to authenticated
  using (auth.uid() = user_id);

-- Orders are created atomically from active products, not from client-submitted prices.
create or replace function public.place_order(
  p_address text,
  p_city text,
  p_phone text,
  p_payment_method text,
  p_promo_code text,
  p_items jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  customer_name text;
  customer_email text;
  item jsonb;
  product_row public.products%rowtype;
  product_id bigint;
  item_qty integer;
  order_id bigint;
  order_number text := 'SB-' || upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 10));
  invoice_number text := 'INV-' || upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 10));
  subtotal numeric(10,2) := 0;
  discount numeric(10,2) := 0;
  shipping numeric(10,2) := 0;
  order_total numeric(10,2) := 0;
begin
  if current_user_id is null then
    raise exception 'Please sign in before placing an order.';
  end if;
  if nullif(trim(p_address), '') is null then
    raise exception 'Delivery address is required.';
  end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Enter a valid phone number with country code.';
  end if;
  if p_payment_method is null or p_payment_method not in ('Ecocash', 'Pay on Delivery') then
    raise exception 'Choose Ecocash or Pay on Delivery.';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Your cart is invalid.';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.';
  end if;

  select p.full_name, p.email into customer_name, customer_email
  from public.profiles p where p.id = current_user_id;
  if not found then
    raise exception 'Your account profile is missing. Please sign out and sign in again.';
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    product_id := (item ->> 'product_id')::bigint;
    item_qty := (item ->> 'qty')::integer;
    if product_id is null or item_qty is null or item_qty < 1 then
      raise exception 'Invalid product quantity.';
    end if;
    select * into product_row from public.products
      where id = product_id and is_active = true;
    if not found then raise exception 'A product in your cart is no longer available.'; end if;
    if coalesce(product_row.stock,0) < item_qty then
      raise exception 'Insufficient stock for %.', product_row.name;
    end if;
    subtotal := subtotal + product_row.price * item_qty;
  end loop;

  order_total := subtotal - discount + shipping;

  insert into public.orders (
    order_number, invoice_number, user_id, customer_name, email, address, city,
    phone, payment_method, promo_code, subtotal, discount, shipping, total, stock_reserved, status
  ) values (
    order_number, invoice_number, current_user_id, customer_name, customer_email,
    trim(p_address), nullif(trim(p_city), ''), p_phone, p_payment_method,
    null, subtotal, discount,
    shipping, order_total, true, 'pending'
  ) returning id into order_id;

  for item in select value from jsonb_array_elements(p_items)
  loop
    product_id := (item ->> 'product_id')::bigint;
    item_qty := (item ->> 'qty')::integer;
    select * into product_row from public.products
      where id = product_id and is_active = true for update;
    if not found or coalesce(product_row.stock,0) < item_qty then
      raise exception 'Product stock changed while placing your order.';
    end if;
    insert into public.order_items (order_id, product_id, product_name, unit_price, qty)
    values (order_id, product_id, product_row.name, product_row.price, item_qty);
    update public.products set stock = stock - item_qty where id = product_id;
  end loop;

  insert into public.payments (order_id, user_id, payment_method, amount, status)
  values (order_id, current_user_id, p_payment_method, order_total, 'pending');

  return order_id;
end;
$$;
revoke all on function public.place_order(text, text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, text, jsonb) to authenticated;

revoke insert, update, delete on public.orders, public.order_items, public.payments from anon, authenticated;
grant select on public.orders, public.order_items, public.payments to authenticated;
