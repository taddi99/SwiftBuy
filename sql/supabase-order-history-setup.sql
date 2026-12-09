-- Run after supabase-schema.sql and the existing admin setup.
-- Adds historical order images, status events, and the admin WhatsApp contact.

alter table public.order_items add column if not exists product_image_url text;
update public.order_items item
set product_image_url = product.image_url
from public.products product
where item.product_id = product.id
  and item.product_image_url is null
  and product.image_url is not null;

create or replace function public.snapshot_order_item_image()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.product_image_url is null and new.product_id is not null then
    select image_url into new.product_image_url
    from public.products
    where id = new.product_id;
  end if;
  return new;
end;
$$;
revoke all on function public.snapshot_order_item_image() from public;
drop trigger if exists order_items_snapshot_image on public.order_items;
create trigger order_items_snapshot_image
  before insert on public.order_items
  for each row execute function public.snapshot_order_item_image();

create table if not exists public.order_status_history (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  status text not null,
  changed_at timestamptz
);
create index if not exists order_status_history_order_id_id_idx
  on public.order_status_history(order_id,id);
alter table public.order_status_history enable row level security;
revoke all on public.order_status_history from anon, authenticated;
grant select on public.order_status_history to authenticated;

drop policy if exists "order status history owner and admin read" on public.order_status_history;
create policy "order status history owner and admin read"
  on public.order_status_history for select to authenticated
  using (
    exists (
      select 1 from public.orders order_row
      where order_row.id = order_id and order_row.user_id = (select auth.uid())
    )
    or exists (
      select 1 from public.profiles profile
      where profile.id = (select auth.uid()) and profile.role = 'admin'
    )
  );

create or replace function public.record_order_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history(order_id,status,changed_at)
    values (new.id,coalesce(new.status,'pending'),coalesce(new.created_at,now()));
  elsif new.status is distinct from old.status then
    insert into public.order_status_history(order_id,status,changed_at)
    values (new.id,coalesce(new.status,'pending'),now());
  end if;
  return new;
end;
$$;
revoke all on function public.record_order_status_history() from public;
drop trigger if exists orders_record_status_history on public.orders;
create trigger orders_record_status_history
  after insert or update of status on public.orders
  for each row execute function public.record_order_status_history();

insert into public.order_status_history(order_id,status,changed_at)
select order_row.id,'pending',order_row.created_at
from public.orders order_row
where not exists (
  select 1 from public.order_status_history history
  where history.order_id = order_row.id and history.status = 'pending'
);
insert into public.order_status_history(order_id,status,changed_at)
select order_row.id,order_row.status,null
from public.orders order_row
where order_row.status is not null
  and order_row.status <> 'pending'
  and not exists (
    select 1 from public.order_status_history history
    where history.order_id = order_row.id and history.status = order_row.status
  );

alter table public.storefront_settings
  add column if not exists admin_whatsapp_number text not null default '263789708239';
