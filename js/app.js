let products = window.SWIFTBUY_PRODUCTS || [];
let cart = JSON.parse(localStorage.getItem('swiftbuy_cart') || '[]');
let wishlist = JSON.parse(localStorage.getItem('swiftbuy_wishlist') || '[]');
let currentProduct = null;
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

function showProductAdmin(){
  if(!useSupabase || !supabaseUser || !isStoreAdmin){
    alert('Product management is restricted to approved store admins.');
    return;
  }
  $('#modalTitle').textContent = 'Add a product';
  $('#modalBody').innerHTML = `
    <form class="product-admin-form" onsubmit="createProduct(event)">
      <label>Product name<input name="name" required maxlength="120"></label>
      <div class="row">
        <label>Category<select name="category" required><option>Electronics</option><option>Fashion</option><option>Home</option><option>Beauty</option><option>Sports</option></select></label>
        <label>Price<input name="price" type="number" min="0" step="0.01" required></label>
      </div>
      <div class="row">
        <label>Compare-at price<input name="old_price" type="number" min="0" step="0.01"></label>
        <label>Stock<input name="stock" type="number" min="0" step="1" value="100" required></label>
      </div>
      <label>Product photo URL<input name="image_url" type="url" placeholder="https://..." required></label>
      <label>Description<textarea name="description" rows="3" maxlength="2000"></textarea></label>
      <label class="check-row"><input name="is_active" type="checkbox" checked> Publish this product in the storefront</label>
      <p class="form-message" id="productAdminMessage" role="status"></p>
      <button class="checkout-button" type="submit">Save product to Supabase</button>
    </form>`;
  $('#modal').classList.add('show');
}

async function createProduct(event){
  event.preventDefault();
  if(!isStoreAdmin) return;
  const form = event.target;
  const submitButton = form.querySelector('button[type="submit"]');
  const product = {
    name:form.elements.name.value.trim(),
    category:form.elements.category.value,
    price:Number(form.elements.price.value),
    old_price:form.elements.old_price.value ? Number(form.elements.old_price.value) : null,
    image_url:form.elements.image_url.value.trim(),
    description:form.elements.description.value.trim(),
    stock:Number(form.elements.stock.value),
    is_active:form.elements.is_active.checked
  };
  submitButton.disabled = true;
  $('#productAdminMessage').textContent = 'Saving product…';
  try{
    await dbCreateProduct(product);
    await reloadShopData();
    $('#modalTitle').textContent = 'Product saved';
    $('#modalBody').innerHTML = '<p>Your product was added to Supabase.</p><button class="checkout-button" onclick="closeModal()">Done</button>';
  }catch(error){
    console.error('Could not save product to Supabase:', error);
    $('#productAdminMessage').textContent = 'Could not save product: ' + error.message;
    submitButton.disabled = false;
  }
}

function checkout(){
  if(!cart.some(item => findProduct(item.id))) return alert('Your bag is empty');
  $('#modalTitle').textContent = 'Checkout';
  $('#modalBody').innerHTML = `
    <form onsubmit="placeOrder(event)">
      <input required placeholder="Full name" autocomplete="name">
      <input required type="email" placeholder="Email" autocomplete="email">
      <input required placeholder="Delivery address" autocomplete="street-address">
      <div class="row"><input required placeholder="City" autocomplete="address-level2"><input required placeholder="Phone" autocomplete="tel"></div>
      <label for="paymentMethod">Payment</label>
      <select id="paymentMethod"><option>Card</option><option>Pay on Delivery</option><option>Mobile Money</option></select>
      <input placeholder="Card number (if card)" inputmode="numeric">
      <button class="checkout-button" style="width:100%">Place order · <span id="checkoutTotal"></span></button>
    </form>`;
  $('#checkoutTotal').textContent = $('#totalLine').textContent;
  $('#modal').classList.add('show');
}

async function placeOrder(event){
  event.preventDefault();
  const form = event.target;
  const customer = {name:form[0].value,email:form[1].value,address:form[2].value,city:form[3].value,phone:form[4].value,payment:form[5].value,promo:$('#promoInput').value || ''};
  const items = cart.map(item => ({product:findProduct(item.id),qty:item.qty})).filter(item => item.product);
  const subtotal = items.reduce((sum,item) => sum + item.product.price * item.qty, 0);
  const discount = customer.promo.trim().toUpperCase() === 'SWIFT10' ? subtotal * 0.1 : 0;
  const shipping = subtotal - discount >= 75 ? 0 : 6.99;
  const totals = {subtotal,discount,shipping,total:subtotal - discount + shipping};
  let orderNumber;
  try{
    if(useSupabase){ orderNumber = await dbCreateOrder({customer,totals,items}); await dbClearCart(); }
    else orderNumber = 'SB-' + Math.floor(100000 + Math.random() * 900000);
  }catch(error){ alert('Order failed: ' + error.message); return; }
  cart = [];
  persistCart();
  render();
  $('#modalTitle').textContent = 'Order confirmed';
  $('#modalBody').innerHTML = `<p>Thanks for your order! Your confirmation number is <b>${escapeHtml(orderNumber)}</b>.</p><p>We’ll send delivery updates to your email.</p><button class="checkout-button" onclick="closeModal();closeCart()">Continue shopping</button>`;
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
    if(savedCart) cart = savedCart;
  }catch(error){ console.error('Could not load cart from Supabase:', error); }
  try{
    const savedWishlist = await dbGetWishlist();
    if(savedWishlist) wishlist = savedWishlist;
  }catch(error){ console.error('Could not load wishlist from Supabase:', error); }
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
