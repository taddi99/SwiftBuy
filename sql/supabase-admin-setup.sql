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
    from public.store_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;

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

-- After creating the tadiwachirinda2@gmail.com Supabase Auth account, run
-- sql/grant-admin.sql in the SQL Editor to grant product-entry access.
