-- Run in Supabase SQL Editor after tadiwachirinda2@gmail.com has signed up in Supabase Auth.
-- This grants product-management access to that account and is safe to rerun.

do $$
declare
  admin_user_id uuid;
begin
  select id
    into admin_user_id
    from auth.users
   where lower(email) = lower('tadiwachirinda2@gmail.com')
   limit 1;

  if admin_user_id is null then
    raise exception 'No Supabase Auth user found for tadiwachirinda2@gmail.com. Sign up first, then rerun this script.';
  end if;

  insert into public.store_admins(user_id)
  values (admin_user_id)
  on conflict (user_id) do nothing;
end
$$;
