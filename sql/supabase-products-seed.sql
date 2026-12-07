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


-- Additional products from the supplied phone price sheets and sample category additions.
-- Avon and non-phone prices are sample values; verify before selling.
insert into public.products (
  name, category, price, old_price, image_url, description
)
select
  seed.name, seed.category, seed.price, seed.old_price, seed.image_url, seed.description
from (values
  ('Apple iPhone XR', 'Electronics', 210, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'iPhone XR as listed in the supplied price sheet.'),
  ('Apple iPhone 11', 'Electronics', 240, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'iPhone 11 as listed in the supplied price sheet.'),
  ('Apple iPhone 12', 'Electronics', 285, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'iPhone 12 as listed in the supplied price sheet.'),
  ('Apple iPhone 13', 'Electronics', 365, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'iPhone 13 as listed in the supplied price sheet.'),
  ('Apple iPhone 12 Pro', 'Electronics', 340, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'iPhone 12 Pro as listed in the supplied price sheet.'),
  ('Apple iPhone 13 Pro', 'Electronics', 490, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'iPhone 13 Pro as listed in the supplied price sheet.'),
  ('Apple iPhone 12 Pro Max', 'Electronics', 400, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'iPhone 12 Pro Max as listed in the supplied price sheet.'),
  ('Apple iPhone 13 Pro Max', 'Electronics', 500, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'iPhone 13 Pro Max as listed in the supplied price sheet.'),
  ('Apple iPhone 14 Pro Max', 'Electronics', 590, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'iPhone 14 Pro Max as listed in the supplied price sheet.'),
  ('Apple iPhone 15 Pro Max', 'Electronics', 880, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'iPhone 15 Pro Max as listed in the supplied price sheet.'),
  ('Apple iPhone 16 Pro Max', 'Electronics', 1150, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'iPhone 16 Pro Max as listed in the supplied price sheet.'),
  ('Apple iPhone 17 Pro Max', 'Electronics', 1640, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'iPhone 17 Pro Max as listed in the supplied price sheet.'),
  ('Samsung Galaxy S26 Ultra 512GB', 'Electronics', 1300, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '512GB Samsung Galaxy S26 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S26 Ultra 256GB', 'Electronics', 1050, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S26 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S25 Ultra 512GB', 'Electronics', 1100, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '512GB Samsung Galaxy S25 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S25 Ultra 256GB', 'Electronics', 900, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S25 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S24 Ultra 512GB', 'Electronics', 850, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '512GB Samsung Galaxy S24 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S24 Ultra 256GB', 'Electronics', 750, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S24 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S24+ 256GB', 'Electronics', 480, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S24+ as listed in the supplied price sheet.'),
  ('Samsung Galaxy S24 FE 256GB', 'Electronics', 430, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S24 FE as listed in the supplied price sheet.'),
  ('Samsung Galaxy S24 256GB', 'Electronics', 480, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S24 as listed in the supplied price sheet.'),
  ('Samsung Galaxy S23 Ultra 512GB', 'Electronics', 600, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '512GB Samsung Galaxy S23 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S23 Ultra 256GB', 'Electronics', 530, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S23 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S23+ 256GB', 'Electronics', 480, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S23+ as listed in the supplied price sheet.'),
  ('Samsung Galaxy S23 FE 256GB', 'Electronics', 400, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S23 FE as listed in the supplied price sheet.'),
  ('Samsung Galaxy S23 FE 128GB', 'Electronics', 370, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S23 FE as listed in the supplied price sheet.'),
  ('Samsung Galaxy S23 256GB', 'Electronics', 360, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S23 as listed in the supplied price sheet.'),
  ('Samsung Galaxy S23 128GB', 'Electronics', 340, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S23 as listed in the supplied price sheet.'),
  ('Samsung Galaxy S22 Ultra 512GB', 'Electronics', 480, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '512GB Samsung Galaxy S22 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S22 Ultra 256GB', 'Electronics', 400, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S22 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S22 Ultra 128GB', 'Electronics', 370, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S22 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S22+ 256GB', 'Electronics', 340, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S22+ as listed in the supplied price sheet.'),
  ('Samsung Galaxy S22+ 128GB', 'Electronics', 200, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S22+ as listed in the supplied price sheet.'),
  ('Samsung Galaxy S22 256GB', 'Electronics', 280, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S22 as listed in the supplied price sheet.'),
  ('Samsung Galaxy S21 Ultra 256GB', 'Electronics', 330, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S21 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S21 Ultra 128GB', 'Electronics', 270, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S21 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S21+ 256GB', 'Electronics', 250, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S21+ as listed in the supplied price sheet.'),
  ('Samsung Galaxy S21+ 128GB', 'Electronics', 230, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S21+ as listed in the supplied price sheet.'),
  ('Samsung Galaxy S21 FE 128GB', 'Electronics', 180, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S21 FE as listed in the supplied price sheet.'),
  ('Samsung Galaxy S21 128GB', 'Electronics', 220, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S21 as listed in the supplied price sheet.'),
  ('Samsung Galaxy S20 Ultra 256GB', 'Electronics', 250, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S20 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S20 Ultra 128GB', 'Electronics', 230, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S20 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy S20+ 256GB', 'Electronics', 200, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy S20+ as listed in the supplied price sheet.'),
  ('Samsung Galaxy S20+ 128GB', 'Electronics', 180, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S20+ as listed in the supplied price sheet.'),
  ('Samsung Galaxy S20 128GB', 'Electronics', 200, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S20 as listed in the supplied price sheet.'),
  ('Samsung Galaxy S20 FE 128GB', 'Electronics', 160, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy S20 FE as listed in the supplied price sheet.'),
  ('Samsung Galaxy S23 Ultra 256GB - Small LCD', 'Electronics', 430, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy S23 Ultra 256GB entry under the Small LCD section of the supplied price sheet.'),
  ('Samsung Galaxy S22 Ultra 256GB - Small LCD', 'Electronics', 350, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy S22 Ultra 256GB entry under the Small LCD section of the supplied price sheet.'),
  ('Samsung Galaxy S22 Ultra 128GB - Small LCD', 'Electronics', 300, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy S22 Ultra 128GB entry under the Small LCD section of the supplied price sheet.'),
  ('Samsung Galaxy S21 Ultra 128GB - Small LCD', 'Electronics', 250, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy S21 Ultra 128GB entry under the Small LCD section of the supplied price sheet.'),
  ('Samsung Galaxy Note20 Ultra 256GB', 'Electronics', 250, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy Note20 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy Note20 Ultra 128GB', 'Electronics', 200, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy Note20 Ultra as listed in the supplied price sheet.'),
  ('Samsung Galaxy Note10+ 256GB', 'Electronics', 190, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy Note10+ as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Flip6 256GB', 'Electronics', 480, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy Z Flip6 as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Flip5 256GB', 'Electronics', 380, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy Z Flip5 as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Flip4 256GB', 'Electronics', 230, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', '256GB Samsung Galaxy Z Flip4 as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Flip4 128GB', 'Electronics', 270, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy Z Flip4 as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Flip3 128GB', 'Electronics', 230, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', '128GB Samsung Galaxy Z Flip3 as listed in the supplied price sheet.'),
  ('Samsung Galaxy A57 8/256GB', 'Electronics', 430, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A57 8/256GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A56 8/128GB', 'Electronics', 390, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A56 8/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A56 8/256GB', 'Electronics', 420, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A56 8/256GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A37 6/128GB', 'Electronics', 350, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A37 6/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A36 6/128GB', 'Electronics', 300, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A36 6/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A26 6/128GB', 'Electronics', 270, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A26 6/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A17 4/128GB', 'Electronics', 220, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A17 4/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A16 6/128GB', 'Electronics', 190, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A16 6/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A07 4/128GB', 'Electronics', 170, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A07 4/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A07 4/64GB', 'Electronics', 142, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A07 4/64GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A06 4/128GB', 'Electronics', 157, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A06 4/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy A06 4/64GB', 'Electronics', 135, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy A06 4/64GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy M56 8/256GB', 'Electronics', 375, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy M56 8/256GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy M36 6/128GB', 'Electronics', 280, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy M36 6/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy M17 4/128GB', 'Electronics', 205, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy M17 4/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy M07 4/64GB', 'Electronics', 145, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy M07 4/64GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy F56 8/256GB', 'Electronics', 350, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy F56 8/256GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy F70e 4/128GB', 'Electronics', 200, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy F70e 4/128GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy F07 4/64GB', 'Electronics', 145, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy F07 4/64GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy Tab A11 4/64GB', 'Electronics', 190, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Tab A11 4/64GB tablet as listed in the supplied price sheet.'),
  ('Samsung Galaxy Tab A11 8/128GB', 'Electronics', 260, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Tab A11 8/128GB tablet as listed in the supplied price sheet.'),
  ('Samsung Galaxy Tab A11 Plus 6/128GB', 'Electronics', 300, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Tab A11 Plus 6/128GB tablet as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Fold8 Ultra 12/512GB', 'Electronics', 1850, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Z Fold8 Ultra 12/512GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Fold8 Ultra 12/256GB', 'Electronics', 1750, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Z Fold8 Ultra 12/256GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Fold8 12/256GB', 'Electronics', 1600, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Z Fold8 12/256GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Fold7 12/256GB', 'Electronics', 1450, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Z Fold7 12/256GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Fold6 12/256GB', 'Electronics', 900, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Z Fold6 12/256GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Fold5 12/256GB', 'Electronics', 650, NULL, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Z Fold5 12/256GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Fold4 12/256GB', 'Electronics', 550, NULL, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Z Fold4 12/256GB as listed in the supplied price sheet.'),
  ('Samsung Galaxy Z Fold3 12/256GB', 'Electronics', 500, NULL, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85', 'Samsung Galaxy Z Fold3 12/256GB as listed in the supplied price sheet.'),
  ('Avon Skin So Soft Original Bath Oil', 'Beauty', 16, NULL, 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85', 'Avon Skin So Soft bath oil. Sample price; confirm current product and price before listing for sale.'),
  ('Avon Anew Vitamin C Serum', 'Beauty', 29, NULL, 'https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85', 'Avon Anew serum. Sample price; confirm current product and price before listing for sale.'),
  ('Avon Far Away Eau de Parfum', 'Beauty', 30, NULL, 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=85', 'Avon Far Away fragrance. Sample price; confirm current product and price before listing for sale.'),
  ('Avon Ultra Color Lipstick', 'Beauty', 12, NULL, 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=85', 'Avon Ultra Color lipstick. Sample price; confirm current product and price before listing for sale.'),
  ('Avon Lash Genius Mascara', 'Beauty', 14, NULL, 'https://images.unsplash.com/photo-1631214540242-4c8f7e9d8e90?auto=format&fit=crop&w=900&q=85', 'Avon mascara. Sample price; confirm current product and price before listing for sale.'),
  ('Everyday Leather Tote', 'Fashion', 72, NULL, 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85', 'A structured everyday tote with room for daily essentials.'),
  ('Relaxed Cotton T-Shirt', 'Fashion', 24, NULL, 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85', 'A soft, easy-fitting cotton T-shirt for everyday wear.'),
  ('Stoneware Mug Set', 'Home', 28, NULL, 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=85', 'A pair of simple stoneware mugs for coffee, tea and everyday use.'),
  ('Woven Storage Basket', 'Home', 36, NULL, 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85', 'A woven basket for keeping blankets, toys and household essentials organized.'),
  ('Cork Yoga Blocks - Pair', 'Sports', 22, NULL, 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=900&q=85', 'A pair of sturdy yoga blocks for support during stretching and practice.'),
  ('Insulated Sports Bottle', 'Sports', 20, NULL, 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=85', 'A reusable insulated bottle for workouts and daily hydration.')
) as seed(name, category, price, old_price, image_url, description)
where not exists (
  select 1
  from public.products as existing
  where lower(existing.name) = lower(seed.name)
);
