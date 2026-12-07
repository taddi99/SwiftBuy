-- Optional starter catalog copied from js/products.js.
-- Product names, prices, and stock are sample values; verify them before selling.
-- Re-running this file skips products whose names already exist.

insert into public.products (
  name, category, price, old_price, image_url, description
)
select
  seed.name, seed.category, seed.price, seed.old_price, seed.image_url, seed.description
from (values
  ('Aero Wireless Headphones', 'Electronics', 129, 189, 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=85', 'Comfort-fit wireless headphones with rich sound, clear calls and all-day battery life.'),
  ('Pulse Smart Watch', 'Electronics', 199, 259, 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85', 'A bright everyday smartwatch with activity tracking, notifications and a long-lasting battery.'),
  ('Lumen Desk Lamp', 'Home', 49, 72, 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85', 'A warm, adjustable desk lamp that brings focused light to workspaces and bedside tables.'),
  ('Cloud Runner Sneakers', 'Fashion', 89, 120, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85', 'Lightweight everyday sneakers with a cushioned sole and breathable upper.'),
  ('True Wireless Earbuds', 'Electronics', 79, 109, 'https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?auto=format&fit=crop&w=900&q=85', 'Compact Bluetooth earbuds with a pocket charging case and crisp, balanced sound.'),
  ('Everyday Canvas Backpack', 'Fashion', 59, 84, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85', 'A roomy, durable backpack with organized pockets for commuting and weekend trips.'),
  ('Daily Glow Face Serum', 'Beauty', 22, 34, 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85', 'A lightweight daily facial serum made for a simple, hydrating skincare routine.'),
  ('Studio Mechanical Keyboard', 'Electronics', 119, 159, 'https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=900&q=85', 'A tactile mechanical keyboard with a compact layout for home or office setups.'),
  ('Pour-Over Coffee Set', 'Home', 39, 56, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85', 'A simple pour-over brewer and server set for slow mornings and fresh coffee.'),
  ('Linen Day Dress', 'Fashion', 69, 98, 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=85', 'An easy-fitting warm-weather dress in a light, breathable fabric.'),
  ('Sculpt Ceramic Vase', 'Home', 32, 48, 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=900&q=85', 'A sculptural ceramic vase that makes a thoughtful accent for shelves and tables.'),
  ('Soft Blend Brush Set', 'Beauty', 28, 42, 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85', 'A versatile set of soft makeup brushes for blending and everyday application.'),
  ('Core Grip Yoga Mat', 'Sports', 35, 52, 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=900&q=85', 'A supportive, grippy exercise mat for stretching, yoga and home workouts.'),
  ('Indoor Training Ball', 'Sports', 26, 39, 'https://images.unsplash.com/photo-1519861531473-9200262188bf?auto=format&fit=crop&w=900&q=85', 'A durable all-purpose ball for practice sessions and casual games.'),
  ('Pocket Bluetooth Speaker', 'Electronics', 54, 79, 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=85', 'A portable wireless speaker with room-filling sound and a travel-friendly design.'),
  ('Classic Everyday Sunglasses', 'Fashion', 45, 68, 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85', 'Timeless lightweight sunglasses for daily wear and sunny days out.'),
  ('Instant Film Camera', 'Electronics', 99, 139, 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85', 'A compact camera for capturing everyday moments and sharing them in print.'),
  ('Soft Knit Throw Blanket', 'Home', 58, 82, 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85', 'A cozy textured throw that adds an extra layer of warmth to your sofa or bed.')
) as seed(name, category, price, old_price, image_url, description)
where not exists (
  select 1
  from public.products as existing
  where lower(existing.name) = lower(seed.name)
);


-- Remove previously seeded phone models while keeping Samsung tablets.
delete from public.products
where name ilike 'Apple iPhone %'
   or (name ilike 'Samsung Galaxy %' and name not ilike 'Samsung Galaxy Tab %');

-- Ten new non-phone products per category, plus the earlier non-phone additions.
-- Avon and non-phone prices are sample values; verify before selling.
insert into public.products (
  name, category, price, old_price, image_url, description
)
select
  seed.name, seed.category, seed.price, NULL::numeric, seed.image_url, seed.description
from (values
  ('Samsung Galaxy Tab A11 4/64GB', 'Electronics', 190, NULL, 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Tab A11 4/64GB tablet as listed in the supplied price sheet.'),
  ('Samsung Galaxy Tab A11 8/128GB', 'Electronics', 260, NULL, 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Tab A11 8/128GB tablet as listed in the supplied price sheet.'),
  ('Samsung Galaxy Tab A11 Plus 6/128GB', 'Electronics', 300, NULL, 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Tab A11 Plus 6/128GB tablet as listed in the supplied price sheet.'),
  ('Avon Skin So Soft Original Bath Oil', 'Beauty', 16, NULL, 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85', 'Avon Skin So Soft bath oil. Sample price; confirm current product and price before listing for sale.'),
  ('Avon Anew Vitamin C Serum', 'Beauty', 29, NULL, 'https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85', 'Avon Anew serum. Sample price; confirm current product and price before listing for sale.'),
  ('Avon Far Away Eau de Parfum', 'Beauty', 30, NULL, 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=85', 'Avon Far Away fragrance. Sample price; confirm current product and price before listing for sale.'),
  ('Avon Ultra Color Lipstick', 'Beauty', 12, NULL, 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=85', 'Avon Ultra Color lipstick. Sample price; confirm current product and price before listing for sale.'),
  ('Avon Lash Genius Mascara', 'Beauty', 14, NULL, 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85', 'Avon mascara. Sample price; confirm current product and price before listing for sale.'),
  ('Everyday Leather Tote', 'Fashion', 72, NULL, 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85', 'A structured everyday tote with room for daily essentials.'),
  ('Relaxed Cotton T-Shirt', 'Fashion', 24, NULL, 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85', 'A soft, easy-fitting cotton T-shirt for everyday wear.'),
  ('Stoneware Mug Set', 'Home', 28, NULL, 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=85', 'A pair of simple stoneware mugs for coffee, tea and everyday use.'),
  ('Woven Storage Basket', 'Home', 36, NULL, 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85', 'A woven basket for keeping blankets, toys and household essentials organized.'),
  ('Cork Yoga Blocks - Pair', 'Sports', 22, NULL, 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=900&q=85', 'A pair of sturdy yoga blocks for support during stretching and practice.'),
  ('Insulated Sports Bottle', 'Sports', 20, NULL, 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=85', 'A reusable insulated bottle for workouts and daily hydration.'),
  ('Precision Wireless Mouse', 'Electronics', 32, NULL, 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=900&q=85', 'A comfortable wireless mouse for work, study and everyday browsing.'),
  ('USB-C Multiport Hub', 'Electronics', 42, NULL, 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=900&q=85', 'A compact multiport hub for connecting everyday accessories to a laptop.'),
  ('20,000mAh Power Bank', 'Electronics', 39, NULL, 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=900&q=85', 'A portable high-capacity power bank for charging compatible devices on the go.'),
  ('Portable SSD 1TB', 'Electronics', 99, NULL, 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=900&q=85', 'A pocket-sized external solid-state drive for storing and moving files.'),
  ('Full HD USB Webcam', 'Electronics', 58, NULL, 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=85', 'A plug-and-play webcam for video calls, classes and streaming.'),
  ('USB Condenser Microphone', 'Electronics', 69, NULL, 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=900&q=85', 'A desktop USB microphone for clear voice capture during calls and recording.'),
  ('Wireless Gaming Controller', 'Electronics', 64, NULL, 'https://images.unsplash.com/photo-1592840496694-26d035b52b48?auto=format&fit=crop&w=900&q=85', 'A wireless game controller for compatible gaming systems and PCs.'),
  ('Adjustable Laptop Stand', 'Electronics', 45, NULL, 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=900&q=85', 'An adjustable stand that raises a laptop for a more comfortable desk setup.'),
  ('Wireless Charging Pad', 'Electronics', 28, NULL, 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?auto=format&fit=crop&w=900&q=85', 'A slim wireless charging pad for compatible phones and earbuds.'),
  ('Portable Mini Projector', 'Electronics', 149, NULL, 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=900&q=85', 'A compact projector for movie nights and presentations in dim rooms.'),
  ('Canvas Crossbody Bag', 'Fashion', 46, NULL, 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85', 'A lightweight crossbody bag with room for daily essentials.'),
  ('Slim Leather Card Holder', 'Fashion', 24, NULL, 'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=85', 'A compact card holder with a simple profile for everyday carry.'),
  ('Classic Denim Jacket', 'Fashion', 68, NULL, 'https://images.unsplash.com/photo-1543076447-215ad9ba6923?auto=format&fit=crop&w=900&q=85', 'A versatile denim jacket for layering through changing seasons.'),
  ('Soft Knit Cardigan', 'Fashion', 58, NULL, 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=85', 'A soft knit cardigan that layers comfortably over everyday outfits.'),
  ('Everyday Pullover Hoodie', 'Fashion', 52, NULL, 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85', 'A relaxed pullover hoodie for casual days and cool evenings.'),
  ('Lightweight Printed Scarf', 'Fashion', 29, NULL, 'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?auto=format&fit=crop&w=900&q=85', 'A lightweight printed scarf that adds an easy finishing touch.'),
  ('Classic Woven Belt', 'Fashion', 27, NULL, 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85', 'A woven belt with an adjustable fit for everyday outfits.'),
  ('Everyday Running Cap', 'Fashion', 22, NULL, 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=900&q=85', 'A lightweight cap with a curved brim for sunny days and casual runs.'),
  ('Leather Loafer Shoes', 'Fashion', 84, NULL, 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=900&q=85', 'Classic slip-on loafers for smart-casual outfits and everyday wear.'),
  ('Relaxed Fit Chinos', 'Fashion', 54, NULL, 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85', 'A versatile pair of relaxed-fit chinos for workdays and weekends.'),
  ('French Press Coffee Maker', 'Home', 34, NULL, 'https://images.unsplash.com/photo-1517256673644-36ad11246d21?auto=format&fit=crop&w=900&q=85', 'A simple French press for brewing fresh coffee at home.'),
  ('Textured Cushion Cover Set', 'Home', 32, NULL, 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=85', 'A pair of textured cushion covers to refresh a sofa or reading nook.'),
  ('Ceramic Table Lamp', 'Home', 65, NULL, 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85', 'A ceramic-base table lamp that adds warm light to a bedside or living room.'),
  ('Indoor Planter Pot', 'Home', 26, NULL, 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=900&q=85', 'A clean-lined planter pot for adding greenery to shelves and windowsills.'),
  ('Cotton Bedding Set', 'Home', 89, NULL, 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=900&q=85', 'A breathable cotton bedding set for a comfortable bedroom refresh.'),
  ('Minimal Wall Clock', 'Home', 31, NULL, 'https://images.unsplash.com/photo-1563861826100-9cb868fdbe1c?auto=format&fit=crop&w=900&q=85', 'A simple wall clock with a clean face for kitchens and living spaces.'),
  ('Everyday Cookware Set', 'Home', 115, NULL, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85', 'A practical cookware set for preparing everyday meals at home.'),
  ('Framed Botanical Wall Art', 'Home', 38, NULL, 'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=900&q=85', 'A framed botanical print for adding a calm accent to a room.'),
  ('Stackable Storage Bins', 'Home', 35, NULL, 'https://images.unsplash.com/photo-1593085260707-5377ba37f868?auto=format&fit=crop&w=900&q=85', 'Stackable storage bins for organizing closets, shelves and utility spaces.'),
  ('Plush Bath Towel Set', 'Home', 44, NULL, 'https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=900&q=85', 'A soft towel set for everyday use in the bathroom or guest room.'),
  ('Gentle Foaming Face Cleanser', 'Beauty', 18, NULL, 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85', 'A gentle foaming cleanser for a simple daily skincare routine.'),
  ('Daily Hydration Face Cream', 'Beauty', 25, NULL, 'https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85', 'A lightweight face cream for everyday moisturizing.'),
  ('Mineral Sunscreen SPF 30', 'Beauty', 21, NULL, 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=900&q=85', 'A mineral sunscreen for daily sun protection. Follow the product label directions.'),
  ('Overnight Face Cream', 'Beauty', 33, NULL, 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=900&q=85', 'A rich overnight cream for a simple evening skincare routine.'),
  ('Balancing Facial Toner', 'Beauty', 19, NULL, 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85', 'A refreshing facial toner for use after cleansing.'),
  ('Tinted Lip Balm Duo', 'Beauty', 14, NULL, 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=85', 'A pair of tinted lip balms for a touch of everyday color.'),
  ('Nourishing Hand Cream', 'Beauty', 13, NULL, 'https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85', 'A travel-friendly hand cream for daily use.'),
  ('Gentle Body Wash', 'Beauty', 17, NULL, 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85', 'A gentle body wash for everyday bathing.'),
  ('Makeup Brush Cleaning Set', 'Beauty', 16, NULL, 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85', 'A brush-cleaning mat and cleanser bottle for makeup tool care.'),
  ('Rose Water Face Mist', 'Beauty', 18, NULL, 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?auto=format&fit=crop&w=900&q=85', 'A fine facial mist for a refreshing step in a skincare routine.'),
  ('Resistance Band Set', 'Sports', 26, NULL, 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=900&q=85', 'A set of resistance bands for versatile home workouts and warm-ups.'),
  ('Adjustable Dumbbell Pair', 'Sports', 89, NULL, 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=900&q=85', 'An adjustable dumbbell pair for strength sessions at home.'),
  ('Speed Jump Rope', 'Sports', 19, NULL, 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=85', 'A lightweight speed rope for cardio workouts and warm-ups.'),
  ('High-Density Foam Roller', 'Sports', 28, NULL, 'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=900&q=85', 'A firm foam roller for post-workout stretching and mobility routines.'),
  ('Training Duffel Bag', 'Sports', 48, NULL, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85', 'A roomy duffel bag with space for gym clothes and training essentials.'),
  ('Padded Training Gloves', 'Sports', 24, NULL, 'https://images.unsplash.com/photo-1579758629938-03607ccdbaba?auto=format&fit=crop&w=900&q=85', 'Padded workout gloves for added grip during training sessions.'),
  ('Outdoor Basketball', 'Sports', 32, NULL, 'https://images.unsplash.com/photo-1519861531473-9200262188bf?auto=format&fit=crop&w=900&q=85', 'A durable basketball for casual games and outdoor practice.'),
  ('Running Waist Pack', 'Sports', 25, NULL, 'https://images.unsplash.com/photo-1538805060514-97d9cc17730c?auto=format&fit=crop&w=900&q=85', 'A lightweight waist pack for carrying small essentials on a run.'),
  ('Aerobic Step Platform', 'Sports', 46, NULL, 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=85', 'A stable step platform for low-impact cardio and home fitness routines.'),
  ('Adjustable Ankle Weights', 'Sports', 29, NULL, 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=85', 'A pair of adjustable ankle weights for walking and strength workouts.')
) as seed(name, category, price, old_price, image_url, description)
where not exists (
  select 1
  from public.products as existing
  where lower(existing.name) = lower(seed.name)
);
