# SwiftBuy x Supabase

Responsive storefront with a local product catalogue and optional Supabase-backed products, carts, wishlists, and orders. Product photography in the local catalogue is loaded from Unsplash; catalogue prices and review counts are sample data.

## Structure
```
swiftbuy-supabase/
├── index.html            # Main storefront
├── admin-login.html      # Admin-only sign-in
├── admin.html            # Admin product dashboard
├── css/style.css         # All styling
├── js/
│   ├── products.js       # Demo fallback catalogue (used if Supabase not configured)
│   ├── supabase-config.js# Loads public Supabase config from the local server
│   ├── supabase.js       # DB layer: products, cart, wishlist, orders, profiles, auth
│   ├── app.js            # Cart, wishlist, filters, checkout and profile photo
│   └── admin.js          # Admin sign-in and dashboard
├── server.js             # Local static server and public Supabase config endpoint
├── api/config.js         # Vercel function for public Supabase config
├── sql/
│   ├── supabase-schema.sql       # Base schema and storefront policies
│   ├── supabase-admin-setup.sql  # Secure product-entry permissions
│   ├── grant-admin.sql           # Grants product access to store admin
│   └── supabase-products-seed.sql # Optional Unsplash-photo starter catalog
├── vercel.json           # Static Vercel deployment config
├── assets/
└── README.md
```

## Setup — 5 minutes
1. Go to https://supabase.com/dashboard > New Project (free) > note the DB password.
2. In **SQL Editor**, run `sql/supabase-schema.sql`, then run `sql/supabase-admin-setup.sql`. If your database was already set up, run both again to add the avatar storage and admin dashboard policies.
3. Optionally run `sql/supabase-products-seed.sql` to add the starter catalog with Unsplash photos. Product names, prices, and stock are sample values; verify them before selling.
4. Ensure `.env.local` contains `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never put a secret or service_role key in this file.
5. Start the app with `node server.js` and open `http://127.0.0.1:8000`. The local server reads `.env.local`, exposes only the public URL and publishable key through `/api/config`, and blocks access to dotfiles.
6. In the storefront, click **Account > Sign Up** and create the `tadiwachirinda2@gmail.com` account. Enter your password in the sign-up form; don't save it in project files. Confirm the email if required.
7. In the Supabase SQL Editor, run `sql/grant-admin.sql`. It grants admin access and saves the full name to the profile. Visit **Admin sign in** from the Account dialog (or open `/admin-login.html`) and sign in with that approved account. Successful sign-in opens the separate admin dashboard where products can be added.
8. Signed-in customers can upload a profile picture from **Account > Profile picture**. The SQL setup creates an `avatars` bucket with a 5 MB image limit and per-user upload permissions.

## Vercel
Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the Vercel project's Environment Variables. `api/config.js` serves only these public values to the storefront; `.env.local` is local-only and is not deployed. The optional starter catalog must be run separately in the Supabase SQL Editor.

## How it works
| Before (localStorage) | Now (Supabase / Postgres) |
|---|---|
| products in `products.js` | `products` table, fetched with `dbGetProducts()` |
| cart in localStorage | `cart_items` per user, synced on every change |
| wishlist in localStorage | `wishlist_items` per user |
| fake order number | `orders` + `order_items` rows, real order_number |
| no login | Supabase Auth (email/password), profile auto-created |

Guest checkout still works: orders insert with `user_id = null`. Logged-in users get their cart/wishlist saved across devices.

## RLS notes
- Products: public read (active only).
- Product inserts and edits: approved admin accounts only, managed through `store_admins`.
- Cart/wishlist/profiles: only the owner (`auth.uid() = user_id`).
- Profile photos: publicly readable for display; each user can upload or replace only their own avatar.
- Orders: anyone can insert, users can only read their own.
- If you get "row-level security" errors, check you ran both SQL files and added your signed-in account to `store_admins`.

## Promo / shipping (same as before)
- Code `SWIFT10` = 10% off. Free shipping on orders of $75 or more, else $6.99.

## Next steps you can ask for
- Product editing and deletion in the admin dashboard
- Order history page ("My Orders")
- Stock decrement on checkout + low-stock alerts
