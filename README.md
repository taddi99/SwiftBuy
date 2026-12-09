# SwiftBuy x Supabase

Responsive storefront with a local product catalogue and optional Supabase-backed products, carts, wishlists, orders, product reviews, and editable homepage hero content. Product photography in the local catalogue is loaded from Unsplash; catalogue prices are sample data.

## Structure
```
swiftbuy-supabase/
├── index.html            # Main storefront
├── admin.html            # Role-protected store dashboard
├── invoice.html          # Owner/admin-protected order invoice
├── reset-password.html   # Supabase recovery link and password form
├── favicon.svg           # SwiftBuy browser tab icon
├── css/
│   ├── style.css         # Storefront styling
│   ├── invoice.css       # Invoice and print/PDF styling
│   └── reset-password.css
├── js/
│   ├── products.js       # Demo fallback catalogue (used if Supabase not configured)
│   ├── supabase-config.js# Loads public Supabase config from the local server
│   ├── supabase.js       # DB layer: auth, profiles, orders, payments, products
│   ├── app.js            # Storefront, cart, required sign-in, checkout and invoice
│   ├── invoice-whatsapp.js # Shared invoice message and WhatsApp link builder
│   ├── invoice.js        # Supabase-backed invoice, PDF, print and WhatsApp actions
│   ├── reset-password.js # Verify recovery token and update password
│   └── admin.js          # Customer, order, product and payment dashboard
├── server.js             # Local static server and public Supabase config endpoint
├── api/config.js         # Vercel function for public Supabase config
├── sql/
│   ├── supabase-schema.sql       # Base schema and storefront policies
│   ├── supabase-order-history-setup.sql # Order image snapshots and status history
│   ├── supabase-admin-setup.sql  # Secure product-entry and homepage settings permissions
│   ├── grant-admin.sql           # Grants product access to store admin
│   └── supabase-products-seed.sql # Optional Unsplash-photo starter catalog
├── vercel.json           # Static Vercel deployment config
├── assets/
└── README.md
```

## Setup — 5 minutes
1. Go to https://supabase.com/dashboard > New Project (free) > note the DB password.
2. In **SQL Editor**, run `sql/supabase-schema.sql`, then run `sql/supabase-admin-setup.sql`. For an existing installation, run `sql/supabase-order-history-setup.sql` after both setup scripts to enable customer order history, durable product-image snapshots, status timelines, and the configurable Admin WhatsApp destination. The history migration is safe to rerun.
3. Optionally run `sql/supabase-products-seed.sql` to add the starter catalog, Avon examples, and ten new products in each category with Unsplash photos. Avon and additional category prices are samples; verify product details before selling. The script also removes the previously seeded iPhone and Samsung phone listings (but keeps tablets).
4. Ensure `.env.local` contains `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Set the public SwiftBuy WhatsApp destination in `js/supabase-config.js` (`SWIFTBUY_CONFIG.whatsapp`). Never put a secret or service_role key in this file.
5. Start the app with `node server.js` and open `http://127.0.0.1:8000`. Do not open `index.html` directly with a `file://` URL; confirmation links need the HTTP app URL. The local server reads `.env.local`, exposes only the public URL and publishable key through `/api/config`, serves durable `/orders/<order-number>` invoice links, and blocks access to dotfiles.
6. In Supabase **Authentication > Providers > Email**, verify email confirmation is enabled. Under **Authentication > URL Configuration**, set the production Site URL and allow the storefront and reset-password routes (for local development, `http://127.0.0.1:8000/**`; for production, `https://swiftbuy-smoky.vercel.app/**`). Configure custom SMTP if confirmation or recovery emails are not delivered reliably.
7. In **Authentication > Email Templates > Reset Password**, link directly to the recovery page using `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=recovery">Reset password</a>`. The sign-in form's **Forgot password?** action requests the email; the reset page verifies the token and updates the password.
8. Create the intended admin account through the normal **Sign up** form using its email, a country-code phone number, and a password. Confirm the email if required. The password is never stored in the repository.
9. Run `sql/grant-admin.sql` in the SQL Editor to set that account's `profiles.role` to `admin`. The configured seed email is `tadiwachirinda2@gmail.com`. This promotes an existing Auth user; create/invite it through Supabase Auth first because SQL must not manufacture or store a user's password. If the seed account's phone is missing or invalid, set its `profiles.phone` to a valid E.164 number before signing in.
10. Customers and admins use the same sign-in form. Admin accounts are redirected to `/admin.html`; that page checks the profile role and sends non-admins back to the store. Only `tadiwachirinda2@gmail.com` sees the **Admin roles** tab. The super admin confirms their Supabase account password to unlock it, then can promote or demote users who already have an account. Role changes are enforced by database functions; no service-role key or separate password is stored by the app.
11. Customers must sign in before checkout. Orders are inserted atomically using current product prices and stock, with invoice and payment records saved in Supabase. Ecocash selection is recorded as pending; connect a payment provider separately to process real Ecocash transactions.
12. Profile pictures and admin product uploads use separate Supabase Storage buckets with owner/admin policies.

## Vercel
Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the Vercel project's Environment Variables. `api/config.js` serves only these public values to the storefront; `.env.local` is local-only and is not deployed. The optional starter catalog must be run separately in the Supabase SQL Editor.

## How it works
| Before (localStorage) | Now (Supabase / Postgres) |
|---|---|
| products in `products.js` | `products` table, fetched with `dbGetProducts()` |
| cart in localStorage | `cart_items` per user, synced on every change |
| wishlist in localStorage | `wishlist_items` per user |
| fake order number | `orders` + `order_items` rows with invoice numbers and payment records |
| no login | Supabase Auth (email/password) with required E.164 phone and profile |

Checkout requires an authenticated customer. Logged-in users get their cart/wishlist saved across devices. The account modal includes **My Profile**, **My Orders**, and **My Addresses**; order history is owner-scoped, searchable, and filterable. Addresses are shown from the customer profile and past orders. Invoice/order links remain available at `/orders/<order-number>`. Invoice pages check ownership (or store-admin access) before showing order data and include PDF, print, and WhatsApp actions.

Admins can download the currently filtered orders and the full product catalogue as Excel-compatible CSV files from their respective dashboard tabs. Store admins can update the storefront banner text and colors in the **Storefront** tab, with a matching live preview.

## RLS notes
- Products: public read (active only); admin CRUD is gated by `profiles.role = 'admin'`.
- Profiles: customers can read/update their own profile; admins can read and edit customer details. A database trigger prevents role escalation through the public client.
- Cart/wishlist and payments: only the owner can read or change their cart/wishlist; payments are created with orders and visible to their owner or admins.
- Orders: created through the authenticated `place_order` function, which validates stock and prices; customers can read only their own orders and admins can manage all orders. Invoice links query by order number and also verify ownership in the client. `order_status_history` is readable only by the order owner or a store admin; its trigger records new status changes.
- Reviews: approved reviews are public; pending and hidden reviews are restricted to their author and admins. Authenticated users can create and edit only their own review, with one review per user/product. Only the review owner or a store admin can delete. The admin dashboard stores approval mode in `storefront_settings`, and saves review status/replies in `reviews`.
- Avatars are publicly readable for display; uploads are limited to the owner's folder. Product images are public for the storefront and uploads are admin-only.
- If you get an RLS error, verify both SQL setup files have been run and the intended Auth user has `profiles.role = 'admin'`.

## Discounts / shipping
- Product discounts are shown on sale items using their current and original prices. Coupon-code promotions have been removed. Delivery is free on every new order. Running `sql/supabase-admin-setup.sql` sets delivery to zero on historical orders and recalculates totals. It preserves amounts already marked paid and records any excess in `orders.credit_due` for credit/refund review; pending or failed payment amounts are adjusted to the new order total.

Customer account deletion uses an admin-only database function; it removes the Auth profile and shopping cart while retaining historical orders, invoices, and payment records. No service-role key is exposed to the browser.
