-- Run after supabase-schema.sql to enable secure, browser-based product entry.

create table if not exists public.store_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.store_admins enable row level security;
revoke all on table public.store_admins from anon, authenticated;

create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

update public.profiles p
set role = 'admin'
from public.store_admins a
where a.user_id = p.id and p.role <> 'admin';

revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;

create or replace function public.admin_delete_customer(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_store_admin()) then
    raise exception 'Admin access required.';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'You cannot delete the account you are signed in with.';
  end if;
  if not exists (
    select 1 from public.profiles where id = p_user_id and role = 'customer'
  ) then
    raise exception 'Customer account not found.';
  end if;
  delete from auth.users where id = p_user_id;
end;
$$;
revoke all on function public.admin_delete_customer(uuid) from public;
grant execute on function public.admin_delete_customer(uuid) to authenticated;


create or replace function public.admin_set_order_status(p_order_id bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_order public.orders%rowtype;
begin
  if not (select public.is_store_admin()) then
    raise exception 'Admin access required.';
  end if;
  if p_status is null or p_status not in ('pending','confirmed','processing','paid','shipped','delivered','cancelled') then
    raise exception 'Invalid order status.';
  end if;
  select * into current_order
  from public.orders
  where id = p_order_id
  for update;
  if not found then
    raise exception 'Order not found.';
  end if;
  update public.orders set status = p_status where id = p_order_id;
  if p_status = 'delivered' and current_order.payment_method = 'Pay on Delivery' then
    update public.payments
    set status = 'paid'
    where order_id = p_order_id
      and payment_method = 'Pay on Delivery'
      and status = 'pending';
  end if;
end;
$$;
revoke all on function public.admin_set_order_status(bigint,text) from public;
grant execute on function public.admin_set_order_status(bigint,text) to authenticated;

create or replace function public.admin_mark_payment_paid(p_payment_id bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  linked_order_id bigint;
  payment_status text;
  linked_order_status text;
begin
  if not (select public.is_store_admin()) then
    raise exception 'Admin access required.';
  end if;
  select order_id into linked_order_id
  from public.payments
  where id = p_payment_id;
  if not found then
    raise exception 'Payment not found.';
  end if;
  select status into linked_order_status
  from public.orders
  where id = linked_order_id
  for update;
  if not found then
    raise exception 'Linked order not found.';
  end if;
  select status into payment_status
  from public.payments
  where id = p_payment_id
  for update;
  if not found then
    raise exception 'Payment not found.';
  end if;
  if payment_status not in ('pending','paid') then
    raise exception 'Only pending payments can be marked as paid.';
  end if;
  update public.payments set status = 'paid' where id = p_payment_id;
  if linked_order_status in ('pending','processing') then
    update public.orders set status = 'confirmed' where id = linked_order_id;
    linked_order_status := 'confirmed';
  end if;
  return linked_order_status;
end;
$$;
revoke all on function public.admin_mark_payment_paid(bigint) from public;
grant execute on function public.admin_mark_payment_paid(bigint) to authenticated;

with order_adjustments as materialized (
  select id, greatest(subtotal - discount, 0) as adjusted_total
  from public.orders
  where shipping > 0
),
payment_adjustments as (
  update public.payments p
  set amount = case when p.status = 'paid' then p.amount else adjustments.adjusted_total end
  from order_adjustments adjustments
  where p.order_id = adjustments.id
  returning p.order_id
)
update public.orders o
set shipping = 0,
    total = adjustments.adjusted_total,
    credit_due = greatest(
      coalesce((
        select sum(p.amount)
        from public.payments p
        where p.order_id = o.id and p.status = 'paid'
      ), 0) - adjustments.adjusted_total,
      0
    )
from order_adjustments adjustments
where o.id = adjustments.id;

grant insert, update, delete on public.products to authenticated;
grant usage, select on sequence public.products_id_seq to authenticated;

drop policy if exists "products admin read" on public.products;
create policy "products admin read"
  on public.products for select to authenticated
  using ((select public.is_store_admin()));

drop policy if exists "products admin insert" on public.products;
create policy "products admin insert"
  on public.products for insert to authenticated
  with check ((select public.is_store_admin()));

drop policy if exists "products admin update" on public.products;
create policy "products admin update"
  on public.products for update to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

drop policy if exists "products admin delete" on public.products;
create policy "products admin delete"
  on public.products for delete to authenticated
  using ((select public.is_store_admin()));

drop policy if exists "profiles admin read" on public.profiles;
create policy "profiles admin read"
  on public.profiles for select to authenticated
  using ((select public.is_store_admin()));

drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update"
  on public.profiles for update to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

drop policy if exists "orders admin read" on public.orders;
create policy "orders admin read"
  on public.orders for select to authenticated
  using ((select public.is_store_admin()));

drop policy if exists "orders admin update" on public.orders;
create policy "orders admin update"
  on public.orders for update to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

drop policy if exists "orders admin delete" on public.orders;
create policy "orders admin delete"
  on public.orders for delete to authenticated
  using ((select public.is_store_admin()));

drop policy if exists "order items admin read" on public.order_items;
create policy "order items admin read"
  on public.order_items for select to authenticated
  using ((select public.is_store_admin()));

drop policy if exists "payments admin read" on public.payments;
create policy "payments admin read"
  on public.payments for select to authenticated
  using ((select public.is_store_admin()));

drop policy if exists "payments admin update" on public.payments;
create policy "payments admin update"
  on public.payments for update to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

drop policy if exists "payments admin delete" on public.payments;
create policy "payments admin delete"
  on public.payments for delete to authenticated
  using ((select public.is_store_admin()));

grant update, delete on public.orders, public.payments to authenticated;
grant select, update on public.profiles to authenticated;

grant delete on public.reviews to authenticated;
drop policy if exists "reviews admin select" on public.reviews;
create policy "reviews admin select" on public.reviews
  for select to authenticated using ((select public.is_store_admin()));
drop policy if exists "reviews admin update" on public.reviews;
create policy "reviews admin update" on public.reviews
  for update to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));
drop policy if exists "reviews admin delete" on public.reviews;
create policy "reviews admin delete" on public.reviews
  for delete to authenticated using ((select public.is_store_admin()));

create or replace function public.admin_set_review_status(p_review_id uuid,p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_store_admin()) then
    raise exception 'Admin access required.';
  end if;
  if p_status is null or p_status not in ('pending','approved','hidden') then
    raise exception 'Invalid review status.';
  end if;
  update public.reviews set status = p_status where id = p_review_id;
  if not found then
    raise exception 'Review not found.';
  end if;
end;
$$;
revoke all on function public.admin_set_review_status(uuid,text) from public;
grant execute on function public.admin_set_review_status(uuid,text) to authenticated;

create or replace function public.admin_reply_to_review(p_review_id uuid,p_reply text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reply text := pg_catalog.btrim(coalesce(p_reply,''));
begin
  if not (select public.is_store_admin()) then
    raise exception 'Admin access required.';
  end if;
  if v_reply = '' or pg_catalog.char_length(v_reply) > 1000 then
    raise exception 'Reply must contain 1 to 1000 characters.';
  end if;
  update public.reviews set admin_reply = v_reply where id = p_review_id;
  if not found then
    raise exception 'Review not found.';
  end if;
end;
$$;
revoke all on function public.admin_reply_to_review(uuid,text) from public;
grant execute on function public.admin_reply_to_review(uuid,text) to authenticated;

-- Homepage hero content is publicly readable and editable only by store admins.
create table if not exists public.storefront_settings (
  id boolean primary key default true check (id),
  sale_tag text not null,
  headline_first text not null,
  headline_second text not null,
  headline_highlight text not null,
  description text not null,
  cta_label text not null,
  note_one text not null,
  note_two text not null,
  updated_at timestamptz not null default now()
);
alter table public.storefront_settings
  add column if not exists review_approval_required boolean not null default false;
alter table public.storefront_settings drop column if exists promo_code;
alter table public.storefront_settings drop column if exists promo_percent;
alter table public.storefront_settings enable row level security;
grant select on public.storefront_settings to anon, authenticated;
grant insert, update on public.storefront_settings to authenticated;

drop policy if exists "storefront settings are public" on public.storefront_settings;
create policy "storefront settings are public"
  on public.storefront_settings for select
  using (true);
drop policy if exists "storefront settings admin insert" on public.storefront_settings;
create policy "storefront settings admin insert"
  on public.storefront_settings for insert to authenticated
  with check ((select public.is_store_admin()));
drop policy if exists "storefront settings admin update" on public.storefront_settings;
create policy "storefront settings admin update"
  on public.storefront_settings for update to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

create or replace function public.enforce_review_moderation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select public.is_store_admin()),false) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := case
      when coalesce((
        select settings.review_approval_required
        from public.storefront_settings settings
        where settings.id = true
      ),false) then 'pending'
      else 'approved'
    end;
    new.admin_reply := null;
  elsif new.status is distinct from old.status
     or new.admin_reply is distinct from old.admin_reply then
    raise exception 'Only store admins can change review moderation or replies.';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_review_moderation() from public;
drop trigger if exists reviews_moderation_guard on public.reviews;
create trigger reviews_moderation_guard
  before insert or update on public.reviews
  for each row execute function public.enforce_review_moderation();

insert into public.storefront_settings (
  id, sale_tag, headline_first, headline_second, headline_highlight,
  description, cta_label, note_one, note_two
) values (
  true, '✧ SPRING SALE · ENDS SUNDAY', 'Everything you love,', 'delivered',
  'fast.', 'Top-rated tech, fashion and home picks with free delivery on every order and easy 30-day returns.',
  'Shop the sale', 'Featured deal ends soon', 'Free delivery on every order'
) on conflict (id) do nothing;

update public.storefront_settings
set description = 'Top-rated tech, fashion and home picks with free delivery on every order and easy 30-day returns.'
where id = true
  and description = 'Top-rated tech, fashion and home picks with free shipping over $75 and easy 30-day returns.';
update public.storefront_settings
set note_two = 'Free delivery on every order'
where id = true and note_two = 'Free shipping over $75';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Product images are publicly readable" on storage.objects;
create policy "Product images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'product-images');
drop policy if exists "Admins upload product images" on storage.objects;
create policy "Admins upload product images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_store_admin())
  );
drop policy if exists "Admins update product images" on storage.objects;
create policy "Admins update product images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_store_admin())
  )
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_store_admin())
  );
drop policy if exists "Admins delete product images" on storage.objects;
create policy "Admins delete product images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_store_admin())
  );

-- After creating the tadiwachirinda2@gmail.com Supabase Auth account, run
-- sql/grant-admin.sql in the SQL Editor to set profiles.role = 'admin'.
