// SwiftBuy x Supabase — database layer (replaces localStorage)
// Requires: <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
// Load order in index.html: supabase-config.js -> supabase.js -> app.js
// If SUPABASE_URL is still the placeholder, app.js falls back to js/products.js demo data.

let supabaseClient = null;
let supabaseUser = null;
let useSupabase = false;
let isStoreAdmin = false;

async function initSupabase(){
  if(!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY){ console.warn('SwiftBuy: Supabase not configured — using local products.'); return false; }
  if(!window.supabase?.createClient) throw new Error('Supabase JS failed to load from the CDN.');
  supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  const { data, error } = await supabaseClient.auth.getSession();
  if(error) throw error;
  supabaseUser = data?.session?.user || null;
  useSupabase = true;
  supabaseClient.auth.onAuthStateChange((_e, session)=>{ supabaseUser = session?.user || null; syncFromSupabase(); });
  return true;
}

// --- Products ---
async function dbGetProducts(){
  const { data, error } = await supabaseClient.from('products').select('*').eq('is_active', true).order('id');
  if(error) throw error;
  return data.map(p=>({ id:p.id, name:p.name, cat:p.category, price:Number(p.price), old:Number(p.old_price||p.price), rating:Number(p.rating||4.5), reviews:p.reviews||0, image_url:p.image_url||'', desc:p.description||'', stock:p.stock }));
}

// --- Cart (DB when logged in, localStorage as guest fallback) ---
async function dbGetCart(){
  if(!supabaseUser) return null;
  const { data, error } = await supabaseClient.from('cart_items').select('product_id, qty').eq('user_id', supabaseUser.id);
  if(error) throw error;
  return (data||[]).map(r=>({id:r.product_id, qty:r.qty}));
}
async function dbUpsertCart(id, qty){
  if(!supabaseUser) return false;
  const { error } = qty<=0
    ? await supabaseClient.from('cart_items').delete().eq('user_id', supabaseUser.id).eq('product_id', id)
    : await supabaseClient.from('cart_items').upsert({user_id:supabaseUser.id, product_id:id, qty}, {onConflict:'user_id,product_id'});
  if(error) throw error;
  return true;
}
async function dbClearCart(){
  if(!supabaseUser) return;
  const { error } = await supabaseClient.from('cart_items').delete().eq('user_id', supabaseUser.id);
  if(error) throw error;
}

// --- Wishlist ---
async function dbGetWishlist(){
  if(!supabaseUser) return null;
  const { data, error } = await supabaseClient.from('wishlist_items').select('product_id').eq('user_id', supabaseUser.id);
  if(error) throw error;
  return (data||[]).map(r=>r.product_id);
}
async function dbToggleWishlist(id, inList){
  if(!supabaseUser) return false;
  const { error } = inList
    ? await supabaseClient.from('wishlist_items').delete().eq('user_id', supabaseUser.id).eq('product_id', id)
    : await supabaseClient.from('wishlist_items').insert({user_id:supabaseUser.id, product_id:id});
  if(error) throw error;
  return true;
}

async function dbIsStoreAdmin(){
  if(!supabaseUser) return false;
  const { data, error } = await supabaseClient.rpc('is_store_admin');
  if(error) throw error;
  return data === true;
}
async function dbGetAdminProducts(){
  const { data, error } = await supabaseClient.from('products').select('*').order('created_at', {ascending:false});
  if(error) throw error;
  return data || [];
}
async function dbCreateProduct(product){
  if(!isStoreAdmin) throw new Error('You do not have permission to add products.');
  const { data, error } = await supabaseClient.from('products').insert(product).select('id').single();
  if(error) throw error;
  return data.id;
}

// --- Account profile ---
async function dbGetProfile(){
  if(!supabaseUser) return null;
  const { data, error } = await supabaseClient.from('profiles').select('avatar_url').eq('id', supabaseUser.id).maybeSingle();
  if(error) throw error;
  return data;
}
async function dbUploadAvatar(file){
  if(!supabaseUser) throw new Error('Sign in before uploading a profile picture.');
  if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) throw new Error('Choose a JPG, PNG, WebP, or GIF image.');
  if(file.size > 5 * 1024 * 1024) throw new Error('Image must be 5 MB or smaller.');
  const extension = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[file.type];
  const objectPath = `${supabaseUser.id}/profile.${extension}`;
  const { error: uploadError } = await supabaseClient.storage.from('avatars').upload(objectPath, file, {
    cacheControl:'3600', upsert:true, contentType:file.type
  });
  if(uploadError) throw uploadError;
  const { data } = supabaseClient.storage.from('avatars').getPublicUrl(objectPath);
  const avatarUrl = data.publicUrl;
  const { error: profileError } = await supabaseClient.from('profiles').upsert({
    id:supabaseUser.id,
    email:supabaseUser.email,
    full_name:supabaseUser.user_metadata?.full_name || '',
    avatar_url:avatarUrl
  });
  if(profileError) throw profileError;
  return `${avatarUrl}?updated=${Date.now()}`;
}

// --- Orders ---
async function dbCreateOrder({customer, totals, items}){
  const orderNumber = 'SB-'+Math.floor(100000+Math.random()*900000);
  const { data: order, error } = await supabaseClient.from('orders').insert({
    order_number: orderNumber, user_id: supabaseUser?.id || null,
    customer_name: customer.name, email: customer.email, address: customer.address,
    city: customer.city, phone: customer.phone, payment_method: customer.payment,
    promo_code: customer.promo || null, subtotal: totals.subtotal, discount: totals.discount,
    shipping: totals.shipping, total: totals.total, status:'pending'
  }).select().single();
  if(error) throw error;
  const rows = items.map(i=>({ order_id: order.id, product_id: i.product.id, product_name: i.product.name, unit_price: i.product.price, qty: i.qty }));
  const { error: e2 } = await supabaseClient.from('order_items').insert(rows);
  if(e2) throw e2;
  return orderNumber;
}

// --- Auth ---
async function signUp(email, password, fullName){
  const { error } = await supabaseClient.auth.signUp({ email, password, options:{ data:{ full_name: fullName } } });
  if(error) alert(error.message); else alert('Check your email to confirm, then log in.');
}
async function signIn(email, password){
  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if(error) alert(error.message);
}
async function signOut(){
  const { error } = await supabaseClient.auth.signOut();
  if(error){ alert(error.message); return; }
  location.reload();
}
async function syncFromSupabase(){ /* called on auth change — app.js re-loads cart/wishlist */ if(window.reloadShopData) window.reloadShopData(); }
