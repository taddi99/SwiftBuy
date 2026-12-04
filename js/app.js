let products = window.SWIFTBUY_PRODUCTS || [];
let cart = JSON.parse(localStorage.getItem('swiftbuy_cart') || '[]');
let wishlist = JSON.parse(localStorage.getItem('swiftbuy_wishlist') || '[]');
let currentProduct = null;
let pendingCheckout = false;
let accountDisplayName = '';
let currentInvoice = null;
const $ = selector => document.querySelector(selector);
const money = amount => '$' + Number(amount || 0).toFixed(2);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));
const findProduct = id => products.find(product => Number(product.id) === Number(id));
const imageUrl = product => product.image_url || product.image || '';

function renderFeaturedProduct(){
  const product = products[0];
  if(!product){
    $('#featuredDeal').innerHTML = useSupabase
      ? '<div class="featured-empty"><p class="deal-label">FEATURED DEAL</p><h2 class="deal-title">No active products yet</h2><p>Add active products to your Supabase products table to feature them here.</p></div>'
      : '';
    return;
  }
  const discount = product.old > product.price ? Math.round((1 - product.price / product.old) * 100) : 0;
  const ratingText = Number(product.reviews) > 0
    ? `<span>★</span> ${Number(product.rating || 0).toFixed(1)} · ${Number(product.reviews).toLocaleString()} reviews`
    : 'No reviews yet';
  $('#featuredDeal').innerHTML = `
    <div class="deal-top">
      <div><p class="deal-label">FEATURED DEAL</p><h2 class="deal-title">${escapeHtml(product.name)}</h2></div>
      <img class="deal-image" src="${escapeHtml(imageUrl(product))}" alt="${escapeHtml(product.name)}" loading="eager">
    </div>
    <p class="deal-rating">${ratingText}</p>
    <div class="deal-price-row"><span class="deal-price">${money(product.price)}</span>${product.old ? `<span class="deal-old">${money(product.old)}</span>` : ''}${discount ? `<span class="deal-save">SAVE ${discount}%</span>` : ''}</div>
    <button class="deal-button" onclick="openProduct(${Number(product.id)})">Quick view & add</button>`;
}

function render(){
  const query = ($('#searchInput').value || '').trim().toLowerCase();
  const category = $('#catFilter').value;
  const sort = $('#sortFilter').value;
  const maxPrice = Number($('#priceFilter').value || 220);
  let list = products.filter(product =>
    (!category || product.cat === category) &&
    Number(product.price) <= maxPrice &&
    product.name.toLowerCase().includes(query)
  );
  if(sort === 'price-asc') list.sort((a,b) => a.price - b.price);
  if(sort === 'price-desc') list.sort((a,b) => b.price - a.price);
  if(sort === 'rating') list.sort((a,b) => b.rating - a.rating);

  $('#countLabel').textContent = `${list.length} products found`;
  $('#grid').innerHTML = list.map(product => {
    const discount = product.old > product.price ? Math.round((1 - product.price / product.old) * 100) : 0;
    const ratingText = Number(product.reviews) > 0
      ? `<span class="stars">★★★★★</span> ${Number(product.rating || 0).toFixed(1)} (${Number(product.reviews).toLocaleString()})`
      : '<span class="muted">No reviews yet</span>';
    return `
      <article class="card">
        <div class="card-visual" style="--tone:${escapeHtml(product.tone || '#f4e9de')}">
          <img src="${escapeHtml(imageUrl(product))}" alt="${escapeHtml(product.name)}" loading="lazy">
          ${product.badge ? `<span class="card-badge">${escapeHtml(product.badge)}</span>` : ''}
          ${discount ? `<span class="discount-badge">−${discount}%</span>` : ''}
          <button class="quick-view" onclick="openProduct(${Number(product.id)})">◎ Quick view</button>
          <button class="heart ${wishlist.some(id => Number(id) === Number(product.id)) ? 'active' : ''}" aria-label="Add ${escapeHtml(product.name)} to wishlist" onclick="toggleWish(${Number(product.id)})">${wishlist.some(id => Number(id) === Number(product.id)) ? '♥' : '♡'}</button>
        </div>
        <div class="card-body">
          <div class="card-category">${escapeHtml(product.cat)}</div>
          <h3 class="card-title">${escapeHtml(product.name)}</h3>
          <div class="card-rating">${ratingText}</div>
          <div class="card-price-row"><span class="card-price">${money(product.price)}</span>${product.old ? `<span class="card-old">${money(product.old)}</span>` : ''}</div>
          <button class="add-button" onclick="addToCart(${Number(product.id)})">Add to bag</button>
        </div>
      </article>`;
  }).join('') || `<p class="empty-state">${!products.length && useSupabase
    ? 'Supabase is connected, but there are no active products in your products table yet.'
    : 'No products match those filters. Try another search or price range.'}</p>`;
  renderFeaturedProduct();
  updateCartUI();
  updateAccountHeader();
}

function updateAccountHeader(){
  const name = $('#headerUser');
  const logout = $('#headerLogout');
  const account = $('.account-button');
  if(!name || !logout || !account) return;
  const signedIn = Boolean(useSupabase && supabaseUser);
  name.hidden = !signedIn;
  logout.hidden = !signedIn;
  account.hidden = signedIn;
  name.textContent = signedIn ? accountDisplayName || supabaseUser.user_metadata?.full_name || supabaseUser.email : '';
}

function updatePriceRange(){
  const maxPrice = products.reduce((maximum, product) => Math.max(maximum, Math.ceil(Number(product.price) || 0)), 220);
  $('#priceFilter').max = maxPrice;
  $('#priceFilter').value = maxPrice;
  $('#priceLabel').textContent = '$' + maxPrice;
}

function setCategory(category){
  $('#catFilter').value = category;
  document.querySelectorAll('.category-link').forEach(button => {
    button.classList.toggle('active', button.dataset.category === category);
  });
  render();
}

function persistCart(){
  localStorage.setItem('swiftbuy_cart', JSON.stringify(cart));
  if(useSupabase && supabaseUser){
    Promise.all(cart.map(item => dbUpsertCart(item.id, item.qty))).catch(error => console.error('Could not sync cart:', error));
  }
}

function addToCart(id, quantity=1){
  const product = findProduct(id);
  if(!product) return;
  const qty = Math.max(1, Number(quantity) || 1);
  const item = cart.find(entry => Number(entry.id) === Number(id));
  if(item) item.qty += qty;
  else cart.push({id:product.id, qty});
  persistCart();
  render();
  openCart();
}

function toggleWish(id){
  const product = findProduct(id);
  if(!product) return;
  const exists = wishlist.some(itemId => Number(itemId) === Number(id));
  wishlist = exists ? wishlist.filter(itemId => Number(itemId) !== Number(id)) : [...wishlist, product.id];
  localStorage.setItem('swiftbuy_wishlist', JSON.stringify(wishlist));
  if(useSupabase && supabaseUser){
    dbToggleWishlist(product.id, exists).catch(error => console.error('Could not sync wishlist:', error));
  }
  render();
}

function updateCartUI(){
  const validItems = cart.map(item => ({...item, product:findProduct(item.id)})).filter(item => item.product);
  const count = validItems.reduce((sum,item) => sum + item.qty, 0);
  const subtotal = validItems.reduce((sum,item) => sum + Number(item.product.price) * item.qty, 0);
  const promo = ($('#promoInput').value || '').trim().toUpperCase();
  const discount = promo === 'SWIFT10' ? subtotal * 0.1 : 0;
  const shipping = subtotal === 0 || subtotal - discount >= 75 ? 0 : 6.99;
  $('#cartCount').textContent = count;
  $('#wishCount').textContent = `(${wishlist.length})`;
  $('#cartItems').innerHTML = validItems.map(item => `
    <div class="cart-item">
      <img src="${escapeHtml(imageUrl(item.product))}" alt="">
      <div class="cart-item-info">
        <b class="cart-item-name">${escapeHtml(item.product.name)}</b>
        <div class="muted">${money(item.product.price)} each</div>
        <div class="qty-control"><button aria-label="Decrease quantity" onclick="changeQty(${Number(item.id)},-1)">−</button><span>${item.qty}</span><button aria-label="Increase quantity" onclick="changeQty(${Number(item.id)},1)">+</button><button class="remove-button" onclick="removeItem(${Number(item.id)})">Remove</button></div>
      </div>
      <b>${money(item.product.price * item.qty)}</b>
    </div>`).join('') || '<p class="empty-bag">Your bag is empty. Find something you love.</p>';
  $('#subtotal').textContent = money(subtotal);
  $('#discountLine').textContent = '-' + money(discount);
  $('#shippingLine').textContent = shipping === 0 ? 'FREE' : money(shipping);
  $('#totalLine').textContent = money(subtotal - discount + shipping);
}

function changeQty(id, delta){
  const item = cart.find(entry => Number(entry.id) === Number(id));
  if(!item) return;
  item.qty += delta;
  if(item.qty <= 0) cart = cart.filter(entry => Number(entry.id) !== Number(id));
  persistCart();
  if(useSupabase && supabaseUser) dbUpsertCart(id, Math.max(0, item.qty)).catch(error => console.error('Could not sync cart:', error));
  render();
}

function removeItem(id){
  cart = cart.filter(item => Number(item.id) !== Number(id));
  persistCart();
  if(useSupabase && supabaseUser) dbUpsertCart(id, 0).catch(error => console.error('Could not sync cart:', error));
  render();
}

function openCart(){ $('#drawer').classList.add('open'); $('#overlay').classList.add('show'); }
function closeCart(){ $('#drawer').classList.remove('open'); $('#overlay').classList.remove('show'); }

function openProduct(id){
  currentProduct = findProduct(id);
  if(!currentProduct) return;
  const product = currentProduct;
  const ratingText = Number(product.reviews) > 0
    ? `<span class="stars">★★★★★</span> ${Number(product.rating || 0).toFixed(1)} (${Number(product.reviews).toLocaleString()} reviews)`
    : '<span class="muted">No reviews yet</span>';
  $('#modalTitle').textContent = product.name;
  $('#modalBody').innerHTML = `
    <img class="product-detail-image" src="${escapeHtml(imageUrl(product))}" alt="${escapeHtml(product.name)}">
    <p class="product-detail-description">${escapeHtml(product.desc || '')}</p>
    <p>${ratingText} · ${escapeHtml(product.cat)}</p>
    <p><span class="product-detail-price">${money(product.price)}</span> ${product.old ? `<span class="card-old">${money(product.old)}</span>` : ''}</p>
    <label for="modalQty">Quantity</label><input id="modalQty" type="number" value="1" min="1">
    <button class="checkout-button" style="width:100%" onclick="addToCart(${Number(product.id)},document.getElementById('modalQty').value);closeModal()">Add to bag — ${money(product.price)}</button>`;
  $('#modal').classList.add('show');
}

function closeModal(){ $('#modal').classList.remove('show'); }

function showWishlist(){
  const savedProducts = products.filter(product => wishlist.some(id => Number(id) === Number(product.id)));
  $('#modalTitle').textContent = 'Your wishlist';
  $('#modalBody').innerHTML = savedProducts.length ? savedProducts.map(product => `
    <div class="cart-item wishlist-item">
      <img src="${escapeHtml(imageUrl(product))}" alt="">
      <div class="cart-item-info"><b class="cart-item-name">${escapeHtml(product.name)}</b><div>${money(product.price)}</div></div>
      <button class="checkout-button" onclick="addToCart(${Number(product.id)});closeModal()">Add to bag</button>
    </div>`).join('') : '<p class="empty-bag">Your wishlist is empty. Tap a heart to save a favorite.</p>';
  $('#modal').classList.add('show');
}

async function uploadProfilePhoto(event){
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const message = $('#profilePhotoMessage');
  const file = form.elements.photo.files[0];
  if(!file) return;
  button.disabled = true;
  message.textContent = 'Uploading picture…';
  try{
    const avatarUrl = await dbUploadAvatar(file);
    const image = $('.profile-avatar');
    image.src = avatarUrl;
    image.hidden = false;
    message.textContent = 'Profile picture saved.';
  }catch(error){
    console.error('Could not upload profile picture:', error);
    message.textContent = 'Could not save picture: ' + error.message;
  }finally{
    button.disabled = false;
  }
}

async function checkout(){
  if(!cart.some(item => findProduct(item.id))) return alert('Your bag is empty');
  if(!useSupabase){
    $('#modalTitle').textContent = 'Sign in required';
    $('#modalBody').innerHTML = '<p>Sign-in and checkout are unavailable until Supabase is configured.</p>';
    $('#modal').classList.add('show');
    return;
  }
  if(!supabaseUser){
    pendingCheckout = true;
    showAuth('login');
    return;
  }
  let profile = null;
  try{
    profile = await dbGetProfile();
  }catch(error){
    console.error('Could not load checkout profile:', error);
    alert('Could not load your account details: ' + error.message);
    return;
  }
  const items = cart.map(item => ({...item,product:findProduct(item.id)})).filter(item => item.product);
  const subtotal = items.reduce((sum,item) => sum + Number(item.product.price) * item.qty, 0);
  const promo = ($('#promoInput').value || '').trim().toUpperCase();
  const discount = promo === 'SWIFT10' ? subtotal * 0.1 : 0;
  const shipping = subtotal - discount >= 75 ? 0 : 6.99;
  $('#modalTitle').textContent = 'Checkout';
  $('#modalBody').innerHTML = `
    <div class="checkout-items">${items.map(item => `<div class="checkout-line"><span>${escapeHtml(item.product.name)} × ${item.qty}</span><b>${money(item.product.price * item.qty)}</b></div>`).join('')}</div>
    <div class="checkout-totals"><p>Subtotal <b>${money(subtotal)}</b></p><p>Discount <b>-${money(discount)}</b></p><p>Delivery <b>${shipping === 0 ? 'FREE' : money(shipping)}</b></p><h3>Total <span>${money(subtotal-discount+shipping)}</span></h3></div>
    <form id="checkoutForm" class="checkout-form" onsubmit="placeOrder(event)">
      <label>Delivery address<input name="address" required maxlength="250" autocomplete="street-address" value="${escapeHtml(profile?.address || '')}"></label>
      <div class="row"><label>City<input name="city" required maxlength="100" autocomplete="address-level2" value="${escapeHtml(profile?.city || '')}"></label><label>Phone number<input name="phone" type="tel" required pattern="\\+[1-9][0-9]{7,14}" title="Use a valid international format, for example +263771234567" autocomplete="tel" value="${escapeHtml(profile?.phone || '')}"></label></div>
      <label>Payment method<select name="payment" required><option>Ecocash</option><option>Pay on Delivery</option></select></label>
      <p class="form-message" id="checkoutMessage" role="status" aria-live="polite"></p>
      <button class="checkout-button" style="width:100%">Place order · ${money(subtotal-discount+shipping)}</button>
    </form>`;
  $('#modal').classList.add('show');
}

async function placeOrder(event){
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const message = $('#checkoutMessage');
  const customer = {
    address:form.elements.address.value.trim(),
    city:form.elements.city.value.trim(),
    phone:form.elements.phone.value.trim(),
    payment:form.elements.payment.value,
    promo:$('#promoInput').value || ''
  };
  const items = cart.map(item => ({product:findProduct(item.id),qty:item.qty})).filter(item => item.product);
  if(!/^\+[1-9]\d{7,14}$/.test(customer.phone)){
    message.textContent = 'Enter a valid phone number with country code.';
    return;
  }
  button.disabled = true;
  message.textContent = 'Placing your order…';
  try{
    currentInvoice = await dbCreateOrder({customer,items});
    await dbClearCart();
  }catch(error){
    console.error('Order failed:', error);
    message.textContent = 'Order failed: ' + error.message;
    button.disabled = false;
    return;
  }
  cart = [];
  persistCart();
  accountDisplayName = currentInvoice.customer_name;
  await reloadShopData();
  render();
  showInvoice(currentInvoice);
}

function invoiceRows(invoice){
  return invoice.items.map(item => `<tr><td>${escapeHtml(item.product_name)}</td><td>${Number(item.qty)}</td><td>${money(item.unit_price)}</td><td>${money(Number(item.unit_price)*Number(item.qty))}</td></tr>`).join('');
}
function invoiceMarkup(invoice){
  const date = new Date(invoice.created_at).toLocaleString();
  return `<section class="invoice">
    <p class="eyebrow">SWIFTBUY INVOICE</p><h2>${escapeHtml(invoice.invoice_number || invoice.order_number)}</h2>
    <p><b>Order:</b> ${escapeHtml(invoice.order_number)} · <b>Date:</b> ${escapeHtml(date)}</p>
    <div class="invoice-customer"><b>${escapeHtml(invoice.customer_name)}</b><br>${escapeHtml(invoice.email)}<br>${escapeHtml(invoice.phone)}<br>${escapeHtml(invoice.address)}${invoice.city ? ', '+escapeHtml(invoice.city) : ''}</div>
    <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${invoiceRows(invoice)}</tbody></table>
    <div class="invoice-totals"><p>Subtotal <b>${money(invoice.subtotal)}</b></p><p>Discount <b>-${money(invoice.discount)}</b></p><p>Delivery fee <b>${money(invoice.shipping)}</b></p><h3>Total <span>${money(invoice.total)}</span></h3></div>
    <p>Payment method: <b>${escapeHtml(invoice.payment_method)}</b></p>
  </section>`;
}
function showInvoice(invoice){
  $('#modalTitle').textContent = 'Order confirmed';
  const invoiceText = `Invoice ${invoice.invoice_number || invoice.order_number}\\nOrder #${invoice.order_number}\\nDate: ${new Date(invoice.created_at).toLocaleString()}\\nCustomer: ${invoice.customer_name}\\nEmail: ${invoice.email}\\nPhone: ${invoice.phone}\\nItems: ${invoice.items.map(item => `${item.product_name} x ${item.qty} @ ${money(item.unit_price)}`).join('; ')}\\nDelivery fee: ${money(invoice.shipping)}\\nTotal: ${money(invoice.total)}\\nPayment: ${invoice.payment_method}`;
  const phone = invoice.phone.replace(/\D/g,'');
  const whatsappText = `Hello ${invoice.customer_name}, Thank you for your order from SwiftBuy. Order #${invoice.order_number} - Total: ${money(invoice.total)}. Your invoice is attached / below:\\n${invoiceText}`;
  const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(whatsappText)}`;
  $('#modalBody').innerHTML = `${invoiceMarkup(invoice)}<div class="invoice-actions"><button class="checkout-button" onclick="downloadInvoice()">Download / Print invoice</button><a class="checkout-button whatsapp-button" href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">Send Invoice to WhatsApp</a></div><button class="footer-account" onclick="closeModal();closeCart()">Continue shopping</button>`;
  $('#modal').classList.add('show');
}
function downloadInvoice(){
  if(!currentInvoice) return;
  const documentHtml = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(currentInvoice.invoice_number)}</title><style>body{font:16px Arial,sans-serif;color:#1a1512;background:#fff8ec;margin:40px}.invoice{max-width:760px;margin:auto;padding:32px;background:#fff;border:1px solid #e8dccb;border-radius:16px}.invoice table{width:100%;border-collapse:collapse;margin:24px 0}.invoice th,.invoice td{text-align:left;padding:10px;border-bottom:1px solid #e8dccb}.invoice-totals{max-width:320px;margin-left:auto}.invoice-totals p,.invoice-totals h3{display:flex;justify-content:space-between}</style></head><body>${invoiceMarkup(currentInvoice)}<script>window.onload=()=>window.print();</script></body></html>`;
  const printWindow = window.open('', '_blank');
  if(!printWindow){ alert('Allow pop-ups to print or save your invoice.'); return; }
  printWindow.document.write(documentHtml);
  printWindow.document.close();
}

function applyPromo(){
  const valid = ($('#promoInput').value || '').trim().toUpperCase() === 'SWIFT10';
  updateCartUI();
  alert(valid ? 'Promo applied: 10% off!' : 'Invalid code. Try SWIFT10.');
}

async function reloadShopData(){
  if(!useSupabase) return;
  try{
    products = await dbGetProducts();
    updatePriceRange();
  }catch(error){
    console.error('Could not load products from Supabase:', error);
    products = [];
    render();
    return;
  }
  try{
    const savedCart = await dbGetCart();
    if(savedCart){
      if(pendingCheckout){
        const mergedCart = new Map(savedCart.map(item => [Number(item.id), {id:item.id,qty:Number(item.qty)}]));
        cart.forEach(item => {
          const existing = mergedCart.get(Number(item.id));
          if(existing) existing.qty += Number(item.qty);
          else mergedCart.set(Number(item.id), {id:item.id,qty:Number(item.qty)});
        });
        cart = [...mergedCart.values()];
        await Promise.all(cart.map(item => dbUpsertCart(item.id,item.qty)));
      }else{
        cart = savedCart;
      }
    }
  }catch(error){ console.error('Could not load cart from Supabase:', error); }
  try{
    const savedWishlist = await dbGetWishlist();
    if(savedWishlist) wishlist = savedWishlist;
  }catch(error){ console.error('Could not load wishlist from Supabase:', error); }
  try{
    const profile = await dbGetProfile();
    accountDisplayName = profile?.full_name || '';
  }catch(error){ console.error('Could not load account profile:', error); }
  try{
    isStoreAdmin = await dbIsStoreAdmin();
  }catch(error){
    isStoreAdmin = false;
    console.error('Could not verify store admin access:', error);
  }
  render();
}
window.reloadShopData = reloadShopData;

$('#searchInput').addEventListener('input', render);
$('#priceFilter').addEventListener('input', event => {
  $('#priceLabel').textContent = '$' + event.target.value;
  render();
});
$('#sortFilter').addEventListener('change', render);
document.addEventListener('keydown', event => { if(event.key === 'Escape'){ closeModal(); closeCart(); } });

(async()=>{
  try{
    if(window.supabaseConfigReady) await window.supabaseConfigReady;
    await initSupabase();
  }
  catch(error){ console.error('Could not initialize Supabase; using the local catalogue:', error); }
  if(useSupabase) await reloadShopData();
  render();
})();
