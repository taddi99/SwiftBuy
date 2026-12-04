-- Run in Supabase SQL Editor after tadiwachirinda2@gmail.com has signed up in Supabase Auth.
-- This promotes the existing Auth account to admin and is safe to rerun.
-- Create/invite the Auth user in Supabase first; do not store a password in SQL.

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

  insert into public.profiles(id, email, full_name, phone, role)
  select admin_user_id, 'tadiwachirinda2@gmail.com', 'Tadiwanashe Chirinda',
         case
           when raw_user_meta_data ->> 'phone' ~ '^\+[1-9][0-9]{7,14}$'
             then raw_user_meta_data ->> 'phone'
           else null
         end,
         'admin'
    from auth.users
   where id = admin_user_id
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        phone = coalesce(public.profiles.phone, excluded.phone),
        role = 'admin';
end
$$;
