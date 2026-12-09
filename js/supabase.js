// SwiftBuy x Supabase — database layer (replaces localStorage)
// Requires: <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
// Load order in index.html: supabase-config.js -> supabase.js -> app.js
// If SUPABASE_URL is still the placeholder, app.js falls back to js/products.js demo data.

let supabaseClient = null;
let supabaseUser = null;
let useSupabase = false;
let isStoreAdmin = false;
const STORE_SUPER_ADMIN_EMAIL = 'tadiwachirinda2@gmail.com';
const DEFAULT_STOREFRONT_SETTINGS = Object.freeze({
  sale_tag:'✧ SPRING SALE · ENDS SUNDAY',
  headline_first:'Everything you love,',
  headline_second:'delivered',
  headline_highlight:'fast.',
  description:'Top-rated tech, fashion and home picks with free delivery on every order and easy 30-day returns.',
  cta_label:'Shop the sale',
  note_one:'Featured deal ends soon',
  note_two:'Free delivery on every order',
  hero_background:'#171411',
  hero_accent:'#ff4a24',
  hero_highlight:'#ffc928',
  admin_whatsapp_number:(window.SWIFTBUY_CONFIG && window.SWIFTBUY_CONFIG.whatsapp) || '263789708239'
});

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
  return data.map(p=>({ id:p.id, name:p.name, cat:p.category, price:Number(p.price), old:Number(p.old_price||p.price), rating:Number(p.rating||4.5), reviews:p.reviews||0, image_url:p.image_url||'', desc:p.description||'', stock:p.stock, colors:p.colors||[], sizes:p.sizes||[] }));
}
async function dbGetReviewSummaries(productIds){
  if(!productIds.length) return [];
  const { data, error } = await supabaseClient.from('reviews')
    .select('product_id,rating').eq('status','approved').in('product_id',productIds.map(String));
  if(error) throw error;
  return data || [];
}
async function dbGetProductReviews(productId){
  const { data, error } = await supabaseClient.from('reviews')
    .select('id,product_id,user_id,user_name,rating,comment,status,admin_reply,created_at')
    .eq('product_id',String(productId)).eq('status','approved').order('created_at',{ascending:false});
  if(error) throw error;
  return data || [];
}
async function dbGetOwnProductReview(productId){
  if(!supabaseUser) return null;
  const { data, error } = await supabaseClient.from('reviews')
    .select('id,product_id,user_id,user_name,rating,comment,status,admin_reply,created_at')
    .eq('product_id',String(productId)).eq('user_id',supabaseUser.id).maybeSingle();
  if(error) throw error;
  return data;
}
async function dbCreateReview({productId,userName,rating,comment}){
  if(!supabaseUser) throw new Error('Sign in before writing a review.');
  const { data, error } = await supabaseClient.from('reviews').insert({
    product_id:String(productId),user_id:supabaseUser.id,user_name:userName,rating,comment
  }).select('id,product_id,user_id,user_name,rating,comment,status,admin_reply,created_at').single();
  if(error) throw error;
  return data;
}
async function dbUpdateReview(reviewId,{rating,comment}){
  if(!supabaseUser) throw new Error('Sign in before editing a review.');
  const { data, error } = await supabaseClient.from('reviews').update({rating,comment})
    .eq('id',reviewId).eq('user_id',supabaseUser.id).select('id').single();
  if(error) throw error;
  return data;
}
async function dbDeleteReview(reviewId){
  if(!supabaseUser) throw new Error('Sign in before deleting a review.');
  const { error } = await supabaseClient.from('reviews').delete().eq('id',reviewId);
  if(error) throw error;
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
async function dbGetStorefrontSettings(){
  const { data, error } = await supabaseClient.from('storefront_settings').select('*').eq('id',true).single();
  if(error) throw error;
  return data;
}
async function dbAdminSaveStorefrontSettings(settings){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { data, error } = await supabaseClient.from('storefront_settings')
    .upsert({id:true,...settings,updated_at:new Date().toISOString()},{onConflict:'id'}).select('*').single();
  if(error) throw error;
  return data;
}
async function dbGetAdminProducts(){
  return dbSelectAll('products', '*', 'created_at');
}
async function dbCreateProduct(product){
  if(!isStoreAdmin) throw new Error('You do not have permission to add products.');
  const { data, error } = await supabaseClient.from('products').insert(product).select('id').single();
  if(error) throw error;
  return data.id;
}
async function dbUpdateProduct(id, product){
  if(!isStoreAdmin) throw new Error('You do not have permission to edit products.');
  const { error } = await supabaseClient.from('products').update(product).eq('id', id);
  if(error) throw error;
}
async function dbDeleteProduct(id){
  if(!isStoreAdmin) throw new Error('You do not have permission to delete products.');
  const { error } = await supabaseClient.from('products').delete().eq('id', id);
  if(error) throw error;
}
async function dbUploadProductImage(file){
  if(!isStoreAdmin) throw new Error('You do not have permission to upload product images.');
  const extensions = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'};
  if(!extensions[file.type]) throw new Error('Choose a JPG, PNG, WebP, or GIF image.');
  if(file.size > 10 * 1024 * 1024) throw new Error('Product image must be 10 MB or smaller.');
  const path = `${supabaseUser.id}/${crypto.randomUUID()}.${extensions[file.type]}`;
  const { error } = await supabaseClient.storage.from('product-images').upload(path, file, {
    cacheControl:'3600', contentType:file.type, upsert:false
  });
  if(error) throw error;
  return supabaseClient.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

// --- Account profile ---
async function dbGetProfile(){
  if(!supabaseUser) return null;
  const { data, error } = await supabaseClient.from('profiles')
    .select('id,email,full_name,phone,address,city,avatar_url,role,created_at')
    .eq('id', supabaseUser.id).maybeSingle();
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
  if(!supabaseUser) throw new Error('Sign in before placing an order.');
  const { data: orderId, error } = await supabaseClient.rpc('place_order', {
    p_address:customer.address,
    p_city:customer.city,
    p_phone:customer.phone,
    p_payment_method:customer.payment,
    p_promo_code:'',
    p_items:items.map(item => ({product_id:item.product.id,qty:item.qty}))
  });
  if(error) throw error;
  return dbGetOrderInvoice(orderId);
}
async function dbGetOrderInvoice(orderId){
  const [{ data: order, error: orderError }, { data: items, error: itemError }] = await Promise.all([
    supabaseClient.from('orders').select('*').eq('id', orderId).single(),
    supabaseClient.from('order_items').select('*').eq('order_id', orderId).order('id')
  ]);
  if(orderError) throw orderError;
  if(itemError) throw itemError;
  return {...order, items:items||[]};
}

async function dbGetMyOrders(){
  if(!supabaseUser) throw new Error('Sign in to view your orders.');
  const orders = [];
  for(let offset=0;;offset+=1000){
    const { data, error } = await supabaseClient.from('orders')
      .select('id,user_id,order_number,invoice_number,customer_name,phone,address,city,payment_method,subtotal,discount,shipping,total,credit_due,status,created_at')
      .eq('user_id',supabaseUser.id)
      .order('created_at',{ascending:false})
      .range(offset,offset+999);
    if(error) throw error;
    orders.push(...(data||[]));
    if(!data || data.length<1000) break;
  }
  if(!orders.length) return [];
  const orderIds = orders.map(order => order.id);
  const items = [];
  for(let offset=0;offset<orderIds.length;offset+=500){
    for(let itemOffset=0;;itemOffset+=1000){
      const { data, error } = await supabaseClient.from('order_items')
        .select('id,order_id,product_name,product_image_url,unit_price,qty')
        .in('order_id',orderIds.slice(offset,offset+500))
        .order('id')
        .range(itemOffset,itemOffset+999);
      if(error) throw error;
      items.push(...(data||[]));
      if(!data || data.length<1000) break;
    }
  }
  const itemsByOrder = new Map();
  items.forEach(item => {
    if(!itemsByOrder.has(String(item.order_id))) itemsByOrder.set(String(item.order_id),[]);
    itemsByOrder.get(String(item.order_id)).push(item);
  });
  return orders
    .filter(order => String(order.user_id) === String(supabaseUser.id))
    .map(order => ({...order,items:itemsByOrder.get(String(order.id))||[]}));
}
async function dbGetOrderStatusHistory(orderId){
  if(!supabaseUser) throw new Error('Sign in to view your order.');
  const { data, error } = await supabaseClient.from('order_status_history')
    .select('status,changed_at').eq('order_id',orderId).order('id',{ascending:true});
  if(error) throw error;
  return data || [];
}

async function dbGetMyOrderInvoiceByNumber(orderNumber){
  if(!supabaseUser) throw new Error('Sign in to view your order.');
  const userId = supabaseUser.id;
  const { data:order, error:orderError } = await supabaseClient.from('orders')
    .select('id,user_id,order_number,invoice_number,customer_name,email,phone,address,city,payment_method,subtotal,discount,shipping,total,credit_due,status,created_at')
    .eq('order_number',orderNumber).eq('user_id',userId).maybeSingle();
  if(orderError) throw orderError;
  if(!order || String(order.user_id) !== String(userId)) throw new Error('Order not found.');
  const [{data:items,error:itemError},{data:payments,error:paymentError},
    {data:history,error:historyError},{data:settings,error:settingsError}] = await Promise.all([
    supabaseClient.from('order_items').select('product_name,unit_price,qty').eq('order_id',order.id).order('id'),
    supabaseClient.from('payments').select('payment_method,amount,status,reference,created_at').eq('order_id',order.id).order('id'),
    supabaseClient.from('order_status_history').select('status,changed_at').eq('order_id',order.id).order('id'),
    supabaseClient.from('storefront_settings').select('admin_whatsapp_number').eq('id',true).maybeSingle()
  ]);
  if(itemError) throw itemError;
  if(paymentError) throw paymentError;
  if(historyError) throw historyError;
  if(settingsError) throw settingsError;
  return {
    ...order,
    items:items||[],
    payments:payments||[],
    status_history:history||[],
    admin_whatsapp_number:settings?.admin_whatsapp_number || window.SWIFTBUY_CONFIG?.whatsapp || ''
  };
}

async function dbSelectAll(table, columns='*', orderBy='created_at'){
  const rows = [];
  const pageSize = 1000;
  for(let offset=0;;offset+=pageSize){
    const { data, error } = await supabaseClient.from(table).select(columns).order(orderBy, {ascending:false}).range(offset, offset+pageSize-1);
    if(error) throw error;
    rows.push(...(data||[]));
    if(!data || data.length < pageSize) return rows;
  }
}
async function dbAdminGetCustomers(){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const rows = [];
  for(let offset=0;;offset+=1000){
    const { data, error } = await supabaseClient.from('profiles').select('*').eq('role','customer')
      .order('created_at',{ascending:false}).range(offset,offset+999);
    if(error) throw error;
    rows.push(...(data||[]));
    if(!data || data.length<1000) return rows;
  }
}
async function dbAdminGetOrders(){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  return dbSelectAll('orders');
}
async function dbAdminGetOrderItems(){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  return dbSelectAll('order_items','*','id');
}
async function dbAdminGetPayments(){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  return dbSelectAll('payments');
}
async function dbAdminGetReviews(){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  return dbSelectAll('reviews','id,product_id,user_id,user_name,rating,comment,status,admin_reply,created_at','created_at');
}
async function dbAdminSetReviewStatus(id,status){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { error } = await supabaseClient.rpc('admin_set_review_status',{
    p_review_id:id,p_status:status
  });
  if(error) throw error;
}
async function dbAdminReplyToReview(id,reply){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { error } = await supabaseClient.rpc('admin_reply_to_review',{
    p_review_id:id,p_reply:reply
  });
  if(error) throw error;
}
async function dbAdminDeleteReview(id){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { error } = await supabaseClient.from('reviews').delete().eq('id',id);
  if(error) throw error;
}
async function dbAdminSaveReviewApproval(required){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { data, error } = await supabaseClient.from('storefront_settings')
    .update({review_approval_required:Boolean(required),updated_at:new Date().toISOString()})
    .eq('id',true).select('review_approval_required').single();
  if(error) throw error;
  return data.review_approval_required;
}
async function dbAdminSetOrderStatus(id, status){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { error } = await supabaseClient.rpc('admin_set_order_status',{p_order_id:id,p_status:status});
  if(error) throw error;
}
async function dbAdminMarkPaymentPaid(id){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { data, error } = await supabaseClient.rpc('admin_mark_payment_paid',{p_payment_id:id});
  if(error) throw error;
  return data;
}
async function dbAdminSetPaymentStatus(id, status){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { error } = await supabaseClient.from('payments').update({status}).eq('id',id);
  if(error) throw error;
}
async function dbAdminDeletePayment(id){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { error } = await supabaseClient.from('payments').delete().eq('id',id);
  if(error) throw error;
}
async function dbAdminUpdateCustomer(id, profile){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { error } = await supabaseClient.from('profiles').update(profile).eq('id',id).eq('role','customer');
  if(error) throw error;
}
async function dbAdminDeleteCustomer(id){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { error } = await supabaseClient.rpc('admin_delete_customer',{p_user_id:id});
  if(error) throw error;
}
async function dbSuperAdminGetRoles(){
  const { data, error } = await supabaseClient.rpc('super_admin_list_roles');
  if(error) throw error;
  return data || [];
}
async function dbSuperAdminAddRole(email){
  const { error } = await supabaseClient.rpc('super_admin_add_role',{p_email:email});
  if(error) throw error;
}
async function dbSuperAdminRemoveRole(email){
  const { error } = await supabaseClient.rpc('super_admin_remove_role',{p_email:email});
  if(error) throw error;
}
async function dbAdminDeleteOrder(id){
  if(!isStoreAdmin) throw new Error('Admin access required.');
  const { error } = await supabaseClient.from('orders').delete().eq('id',id);
  if(error) throw error;
}

// --- Auth ---
function getEmailConfirmationRedirectUrl(){
  const currentUrl = new URL(window.location.href);
  if(currentUrl.protocol === 'file:') return 'http://127.0.0.1:8000/index.html';
  return new URL('./index.html', currentUrl).href;
}

function getPasswordResetRedirectUrl(){
  const currentUrl = new URL(window.location.href);
  if(currentUrl.protocol === 'file:') return 'http://127.0.0.1:8000/reset-password.html';
  return new URL('./reset-password.html', currentUrl).href;
}

async function signUp(email, password, fullName, phone){
  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options:{
      data:{full_name:fullName,phone},
      emailRedirectTo:getEmailConfirmationRedirectUrl()
    }
  });
  if(error) throw error;
  if(data.user && data.user.identities && data.user.identities.length === 0){
    throw new Error('An account with this email already exists. Log in instead.');
  }
  supabaseUser = data.session?.user || null;
  return {confirmationRequired:!data.session};
}
async function resendSignupConfirmation(email){
  const { error } = await supabaseClient.auth.resend({
    type:'signup',
    email,
    options:{emailRedirectTo:getEmailConfirmationRedirectUrl()}
  });
  if(error) throw error;
}
async function signIn(email, phone, password){
  const { data, error } = await supabaseClient.auth.signInWithPassword({email,password});
  if(error) throw error;
  supabaseUser = data.user;
  try{
    const profile = await dbGetProfile();
    if(!profile || profile.phone !== phone){
      await supabaseClient.auth.signOut();
      supabaseUser = null;
      throw new Error('The email and phone number do not match our records.');
    }
    isStoreAdmin = await dbIsStoreAdmin();
    if(isStoreAdmin){
      location.assign('admin.html');
      return {isAdmin:true};
    }
    return {isAdmin:false};
  }catch(error){
    if(supabaseUser){
      await supabaseClient.auth.signOut();
      supabaseUser = null;
    }
    throw error;
  }
}
async function signOut(){
  const { error } = await supabaseClient.auth.signOut();
  if(error) throw error;
  supabaseUser = null;
  isStoreAdmin = false;
  location.reload();
}
async function syncFromSupabase(){
  if(window.reloadShopData) await window.reloadShopData();
  if(window.updateAccountHeader) window.updateAccountHeader();
}
