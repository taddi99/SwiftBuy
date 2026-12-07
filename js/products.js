// SwiftBuy's local catalogue. Replace or supplement these records with products in Supabase.
window.SWIFTBUY_PRODUCTS = [
  {id:1,name:"Aero Wireless Headphones",cat:"Electronics",price:129,old:189,rating:4.8,reviews:2314,image_url:"https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=85",tone:"#ffe8dc",desc:"Comfort-fit wireless headphones with rich sound, clear calls and all-day battery life.",badge:"Bestseller"},
  {id:2,name:"Pulse Smart Watch",cat:"Electronics",price:199,old:259,rating:4.7,reviews:1842,image_url:"https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85",tone:"#e3f2ff",desc:"A bright everyday smartwatch with activity tracking, notifications and a long-lasting battery."},
  {id:3,name:"Lumen Desk Lamp",cat:"Home",price:49,old:72,rating:4.6,reviews:923,image_url:"https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85",tone:"#fff1c4",desc:"A warm, adjustable desk lamp that brings focused light to workspaces and bedside tables."},
  {id:4,name:"Cloud Runner Sneakers",cat:"Fashion",price:89,old:120,rating:4.8,reviews:3120,image_url:"https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85",tone:"#eaffd8",badge:"New",desc:"Lightweight everyday sneakers with a cushioned sole and breathable upper."},
  {id:5,name:"True Wireless Earbuds",cat:"Electronics",price:79,old:109,rating:4.6,reviews:1640,image_url:"https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?auto=format&fit=crop&w=900&q=85",tone:"#fce4f1",desc:"Compact Bluetooth earbuds with a pocket charging case and crisp, balanced sound."},
  {id:6,name:"Everyday Canvas Backpack",cat:"Fashion",price:59,old:84,rating:4.7,reviews:728,image_url:"https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85",tone:"#e0f5e9",desc:"A roomy, durable backpack with organized pockets for commuting and weekend trips."},
  {id:7,name:"Daily Glow Face Serum",cat:"Beauty",price:22,old:34,rating:4.5,reviews:2109,image_url:"https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85",tone:"#ece5ff",desc:"A lightweight daily facial serum made for a simple, hydrating skincare routine."},
  {id:8,name:"Studio Mechanical Keyboard",cat:"Electronics",price:119,old:159,rating:4.8,reviews:1056,image_url:"https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=900&q=85",tone:"#e5f4ff",desc:"A tactile mechanical keyboard with a compact layout for home or office setups."},
  {id:9,name:"Pour-Over Coffee Set",cat:"Home",price:39,old:56,rating:4.7,reviews:814,image_url:"https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85",tone:"#fff0dc",desc:"A simple pour-over brewer and server set for slow mornings and fresh coffee."},
  {id:10,name:"Linen Day Dress",cat:"Fashion",price:69,old:98,rating:4.6,reviews:592,image_url:"https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=85",tone:"#ffe9ed",desc:"An easy-fitting warm-weather dress in a light, breathable fabric."},
  {id:11,name:"Sculpt Ceramic Vase",cat:"Home",price:32,old:48,rating:4.7,reviews:467,image_url:"https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=900&q=85",tone:"#f8e9dc",desc:"A sculptural ceramic vase that makes a thoughtful accent for shelves and tables."},
  {id:12,name:"Soft Blend Brush Set",cat:"Beauty",price:28,old:42,rating:4.6,reviews:978,image_url:"https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85",tone:"#fce5f1",desc:"A versatile set of soft makeup brushes for blending and everyday application."},
  {id:13,name:"Core Grip Yoga Mat",cat:"Sports",price:35,old:52,rating:4.8,reviews:1271,image_url:"https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=900&q=85",tone:"#e5f3e5",desc:"A supportive, grippy exercise mat for stretching, yoga and home workouts."},
  {id:14,name:"Indoor Training Ball",cat:"Sports",price:26,old:39,rating:4.5,reviews:645,image_url:"https://images.unsplash.com/photo-1519861531473-9200262188bf?auto=format&fit=crop&w=900&q=85",tone:"#fff0cf",desc:"A durable all-purpose ball for practice sessions and casual games."},
  {id:15,name:"Pocket Bluetooth Speaker",cat:"Electronics",price:54,old:79,rating:4.7,reviews:1830,image_url:"https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=85",tone:"#e5edff",desc:"A portable wireless speaker with room-filling sound and a travel-friendly design."},
  {id:16,name:"Classic Everyday Sunglasses",cat:"Fashion",price:45,old:68,rating:4.6,reviews:534,image_url:"https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85",tone:"#fff0dc",desc:"Timeless lightweight sunglasses for daily wear and sunny days out."},
  {id:17,name:"Instant Film Camera",cat:"Electronics",price:99,old:139,rating:4.8,reviews:761,image_url:"https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85",tone:"#f0e9ff",desc:"A compact camera for capturing everyday moments and sharing them in print."},
  {id:18,name:"Soft Knit Throw Blanket",cat:"Home",price:58,old:82,rating:4.7,reviews:689,image_url:"https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85",tone:"#f5e5d7",desc:"A cozy textured throw that adds an extra layer of warmth to your sofa or bed."}
];

const addedProducts = [
  ["Samsung Galaxy Tab A11 4/64GB","Electronics",190,"Samsung Galaxy Tab A11 4/64GB tablet as listed in the supplied price sheet.","https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=900&q=85"],
  ["Samsung Galaxy Tab A11 8/128GB","Electronics",260,"Samsung Galaxy Tab A11 8/128GB tablet as listed in the supplied price sheet.","https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=900&q=85"],
  ["Samsung Galaxy Tab A11 Plus 6/128GB","Electronics",300,"Samsung Galaxy Tab A11 Plus 6/128GB tablet as listed in the supplied price sheet.","https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=900&q=85"],
  ["Avon Skin So Soft Original Bath Oil","Beauty",16,"Avon Skin So Soft bath oil. Sample price; confirm current product and price before listing for sale.","https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85"],
  ["Avon Anew Vitamin C Serum","Beauty",29,"Avon Anew serum. Sample price; confirm current product and price before listing for sale.","https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=85"],
  ["Avon Far Away Eau de Parfum","Beauty",30,"Avon Far Away fragrance. Sample price; confirm current product and price before listing for sale.","https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=85"],
  ["Avon Ultra Color Lipstick","Beauty",12,"Avon Ultra Color lipstick. Sample price; confirm current product and price before listing for sale.","https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=85"],
  ["Avon Lash Genius Mascara","Beauty",14,"Avon mascara. Sample price; confirm current product and price before listing for sale.","https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85"],
  ["Everyday Leather Tote","Fashion",72,"A structured everyday tote with room for daily essentials.","https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85"],
  ["Relaxed Cotton T-Shirt","Fashion",24,"A soft, easy-fitting cotton T-shirt for everyday wear.","https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85"],
  ["Stoneware Mug Set","Home",28,"A pair of simple stoneware mugs for coffee, tea and everyday use.","https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=85"],
  ["Woven Storage Basket","Home",36,"A woven basket for keeping blankets, toys and household essentials organized.","https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85"],
  ["Cork Yoga Blocks - Pair","Sports",22,"A pair of sturdy yoga blocks for support during stretching and practice.","https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=900&q=85"],
  ["Insulated Sports Bottle","Sports",20,"A reusable insulated bottle for workouts and daily hydration.","https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=85"]
].map(([name, cat, price, desc, image], index) => {
  return {
    id: window.SWIFTBUY_PRODUCTS.length + index + 1,
    name,
    cat,
    price,
    rating: 0,
    reviews: 0,
    image_url: image,
    tone: cat === "Beauty" ? "#fce5f1" : "#e5f4ff",
    desc
  };
});

window.SWIFTBUY_PRODUCTS.push(...addedProducts);
