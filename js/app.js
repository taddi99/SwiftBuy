let products = window.SWIFTBUY_PRODUCTS || [];
let cart = JSON.parse(localStorage.getItem('swiftbuy_cart') || '[]');
let wishlist = JSON.parse(localStorage.getItem('swiftbuy_wishlist') || '[]');
let currentProduct = null;
let pendingCheckout = false;
let accountDisplayName = '';
let currentInvoice = null;
let authMode = 'login';
let customerOrders = [];
let customerOrdersLoaded = false;
let customerOrdersLoading = false;
let customerOrdersError = '';
let customerOrderStatusFilter = 'all';
let accountProfileSnapshot = null;
let activeQuickViewOrderId = null;
let selectedOrder = null;
let showInvoiceModal = false;
let customerInvoiceLoading = false;
let customerInvoiceError = '';
let customerInvoiceActionMode = '';
let customerInvoiceRequestId = 0;
let customerInvoiceReturnFocus = null;
let storefrontSettings = {...DEFAULT_STOREFRONT_SETTINGS};
let reviewSummaries = new Map();
let reviewSummariesReady = true;
let reviewSummaryFailed = false;
let productReviewRows = [];
let productReviewState = 'idle';
let productReviewError = '';
let productReviewRating = 0;
let editingProductReviewId = null;
let productReviewNotice = '';
const $ = selector => document.querySelector(selector);
const money = amount => '$' + Number(amount || 0).toFixed(2);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));
const findProduct = id => products.find(product => Number(product.id) === Number(id));
const imageUrl = product => product.image_url || product.image || '';
const productDiscountPercent = (price, oldPrice) => Number(oldPrice) > Number(price)
  ? Math.round((Number(oldPrice) - Number(price)) / Number(oldPrice) * 100)
  : 0;

function summarizeProductReviews(rows){
  const count = rows.length;
  return {
    count,
    average:count ? rows.reduce((sum,review) => sum + Number(review.rating || 0),0) / count : 0
  };
}

function productRatingMarkup(productId){
  if(reviewSummaryFailed) return '<span class="muted">Reviews unavailable</span>';
  if(!reviewSummariesReady) return '<span class="muted">Loading reviews…</span>';
  const summary = reviewSummaries.get(String(productId)) || {count:0,average:0};
  if(!summary.count) return '<span class="muted">No reviews yet</span>';
  return `<span class="stars">★★★★★</span> (${summary.average.toFixed(1)}) (${summary.count.toLocaleString()} ${summary.count === 1 ? 'review' : 'reviews'})`;
}

function setProductReviewSummary(productId, rows){
  reviewSummaries.set(String(productId),summarizeProductReviews(rows));
}

function renderFeaturedProduct(){
  const product = products[0];
  if(!product){
    $('#featuredDeal').innerHTML = useSupabase
      ? '<div class="featured-empty"><p class="deal-label">FEATURED DEAL</p><h2 class="deal-title">No active products yet</h2><p>Add active products to your Supabase products table to feature them here.</p></div>'
      : '';
    return;
  }
  const discount = productDiscountPercent(product.price, product.old);
  const ratingText = productRatingMarkup(product.id);
  $('#featuredDeal').innerHTML = `
    <div class="deal-top">
      <div><p class="deal-label">FEATURED DEAL</p><h2 class="deal-title">${escapeHtml(product.name)}</h2></div>
      <img class="deal-image" src="${escapeHtml(imageUrl(product))}" alt="${escapeHtml(product.name)}" loading="eager">
    </div>
    <p class="deal-rating">${ratingText}</p>
    <div class="deal-price-row"><span class="deal-price">${money(product.price)}</span>${discount ? `<span class="deal-old">${money(product.old)}</span><span class="deal-save">SAVE ${discount}%</span>` : ''}</div>
    <button class="deal-button" onclick="openProduct(${Number(product.id)})">Quick view & add</button>`;
}

function renderStorefrontSettings(){
  const settings = storefrontSettings;
  const hero = document.querySelector('.hero');
  hero.style.setProperty('--hero-background', validHeroColor(settings.hero_background, DEFAULT_STOREFRONT_SETTINGS.hero_background));
  hero.style.setProperty('--hero-accent', validHeroColor(settings.hero_accent, DEFAULT_STOREFRONT_SETTINGS.hero_accent));
  hero.style.setProperty('--hero-highlight', validHeroColor(settings.hero_highlight, DEFAULT_STOREFRONT_SETTINGS.hero_highlight));
  $('#heroSaleTag').textContent = settings.sale_tag;
  $('#heroTitle').innerHTML = `${escapeHtml(settings.headline_first)}<br>${escapeHtml(settings.headline_second)} <span>${escapeHtml(settings.headline_highlight)}</span>`;
  $('#heroDescription').textContent = settings.description;
  $('#heroCta').firstChild.textContent = settings.cta_label + ' ';
  $('#heroNoteOne').textContent = `◷  ${settings.note_one}`;
  $('#heroNoteTwo').textContent = `♧  ${settings.note_two}`;
}

function validHeroColor(value, fallback){
  return /^#[\da-f]{6}$/i.test(String(value || '')) ? value : fallback;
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
  if(sort === 'rating') list.sort((a,b) =>
    (reviewSummaries.get(String(b.id))?.average || 0) - (reviewSummaries.get(String(a.id))?.average || 0)
  );

  $('#countLabel').textContent = `${list.length} products found`;
  $('#grid').innerHTML = list.map(product => {
    const discount = productDiscountPercent(product.price, product.old);
    const ratingText = productRatingMarkup(product.id);
    return `
      <article class="card" onclick="if(!event.target.closest('button'))openProduct(${Number(product.id)})">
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
          <div class="card-price-row"><span class="card-price">${money(product.price)}</span>${discount ? `<span class="card-old">${money(product.old)}</span>` : ''}</div>
          <button class="add-button" onclick="addToCart(${Number(product.id)})">Add to bag</button>
        </div>
      </article>`;
  }).join('') || `<p class="empty-state">${!products.length && useSupabase
    ? 'Supabase is connected, but there are no active products in your products table yet.'
    : 'No products match those filters. Try another search or price range.'}</p>`;
  renderFeaturedProduct();
  renderStorefrontSettings();
  updateCartUI();
  updateAccountHeader();
}

function updateAccountHeader(){
  const name = $('#headerUser');
  const adminLink = $('#headerAdminLink');
  const logout = $('#headerLogout');
  if(!name || !logout) return;
  const signedIn = Boolean(useSupabase && supabaseUser);
  name.hidden = !signedIn;
  if(adminLink) adminLink.hidden = !(signedIn && isStoreAdmin);
  logout.hidden = !signedIn;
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
  const discount = 0;
  const shipping = 0;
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
  prepareStandardModal();
  currentProduct = findProduct(id);
  if(!currentProduct) return;
  const product = currentProduct;
  productReviewRows = [];
  productReviewState = 'loading';
  productReviewError = '';
  productReviewRating = 0;
  editingProductReviewId = null;
  productReviewNotice = '';
  $('#modalTitle').textContent = product.name;
  $('#modalBody').innerHTML = `
    <img class="product-detail-image" src="${escapeHtml(imageUrl(product))}" alt="${escapeHtml(product.name)}">
    <p class="product-detail-description">${escapeHtml(product.desc || '')}</p>
    <p>${productRatingMarkup(product.id)} · ${escapeHtml(product.cat)}</p>
    <p><span class="product-detail-price">${money(product.price)}</span> ${product.old ? `<span class="card-old">${money(product.old)}</span>` : ''}</p>
    <label for="modalQty">Quantity</label><input id="modalQty" type="number" value="1" min="1">
    <button class="checkout-button" style="width:100%" onclick="addToCart(${Number(product.id)},document.getElementById('modalQty').value);closeModal()">Add to bag — ${money(product.price)}</button>
    <section class="product-reviews" id="productReviewsSection" aria-label="Product reviews"></section>`;
  $('#modal').classList.add('show');
  renderProductReviews();
  loadProductReviews(product.id);
}

function reviewStars(rating){
  const score = Math.max(0,Math.min(5,Math.round(Number(rating) || 0)));
  return `<span class="review-stars" aria-label="${score} out of 5 stars">${'★'.repeat(score)}${'☆'.repeat(5-score)}</span>`;
}

function renderProductReviews(){
  const section = document.getElementById('productReviewsSection');
  if(!section || !currentProduct) return;
  const productId = String(currentProduct.id);
  const summary = reviewSummaries.get(productId) || summarizeProductReviews([]);
  const ownReview = supabaseUser && productReviewRows.find(review => review.user_id === supabaseUser.id);
  let writeArea;

  if(!supabaseUser){
    writeArea = '<a class="review-login-button" href="login.html">Log in to write a review</a>';
  }else if(productReviewState === 'loading'){
    writeArea = '<p class="muted">Checking your review status…</p>';
  }else if(productReviewState === 'error'){
    writeArea = '';
  }else if(ownReview && ownReview.status === 'pending' && editingProductReviewId !== ownReview.id){
    writeArea = '<p class="review-existing">Your review is awaiting approval.</p>';
  }else if(ownReview && ownReview.status === 'hidden' && editingProductReviewId !== ownReview.id){
    writeArea = '<p class="review-existing">Your review is hidden from the store.</p>';
  }else if(ownReview && editingProductReviewId !== ownReview.id){
    writeArea = `<p class="review-existing">You already reviewed this product.</p>`;
  }else{
    const editingReview = ownReview && editingProductReviewId === ownReview.id ? ownReview : null;
    writeArea = `<form class="review-form" onsubmit="submitProductReview(event)">
      <label>Your rating</label>
      <div class="review-star-picker" role="group" aria-label="Choose a rating">
        ${[1,2,3,4,5].map(value => `<button type="button" data-review-rating="${value}" aria-label="${value} star${value === 1 ? '' : 's'}" aria-pressed="${productReviewRating === value}" class="${productReviewRating >= value ? 'selected' : ''}" onclick="setProductReviewRating(${value})">★</button>`).join('')}
      </div>
      <label for="reviewComment">Your review</label>
      <textarea id="reviewComment" name="comment" rows="3" maxlength="2000" placeholder="Write your review..." required>${escapeHtml(editingReview?.comment || '')}</textarea>
      <div class="review-form-actions">
        <button class="checkout-button" type="submit">${editingReview ? 'Save Review' : 'Submit Review'}</button>
        ${editingReview ? '<button class="secondary-button" type="button" onclick="cancelProductReviewEdit()">Cancel</button>' : ''}
      </div>
    </form>`;
  }

  const reviewList = productReviewState === 'loading'
    ? '<p class="muted">Loading reviews…</p>'
    : productReviewState === 'error'
    ? `<p class="review-error">${escapeHtml(productReviewError)}</p><button class="secondary-button" type="button" onclick="loadProductReviews(${Number(currentProduct.id)})">Try again</button>`
    : productReviewRows.some(review => review.status === 'approved')
    ? `<div class="review-list">${productReviewRows.filter(review => review.status === 'approved').map(review => {
      const isOwner = Boolean(supabaseUser && review.user_id === supabaseUser.id);
      const canDelete = isOwner || isStoreAdmin;
      return `<article class="review-item">
        <div class="review-item-heading"><strong>${escapeHtml(review.user_name || 'SwiftBuy customer')}</strong><span>${reviewStars(review.rating)}</span></div>
        <time datetime="${escapeHtml(review.created_at)}">${escapeHtml(new Date(review.created_at).toLocaleDateString())}</time>
        ${review.comment ? `<p>${escapeHtml(review.comment)}</p>` : ''}
        ${review.admin_reply ? `<p class="review-reply"><strong>SwiftBuy replied:</strong> ${escapeHtml(review.admin_reply)}</p>` : ''}
        ${isOwner || canDelete ? `<div class="review-item-actions">${isOwner ? `<button class="secondary-button" type="button" onclick="editProductReview('${escapeHtml(review.id)}')">Edit</button>` : ''}${canDelete ? `<button class="danger-button" type="button" onclick="deleteProductReview('${escapeHtml(review.id)}')">Delete</button>` : ''}</div>` : ''}
      </article>`;
    }).join('')}</div>`
    : '<p class="muted">Be the first to review this product</p>';

  section.innerHTML = `<div class="reviews-heading">
      <div><h3>Reviews</h3><span>${summary.count.toLocaleString()} ${summary.count === 1 ? 'review' : 'reviews'}</span></div>
      <div class="reviews-average"><strong>${summary.count ? summary.average.toFixed(1) : '—'}</strong><span class="${summary.count ? 'stars' : 'review-stars review-stars-empty'}">${summary.count ? '★★★★★' : '☆☆☆☆☆'}</span></div>
    </div>
    <p class="review-feedback" id="productReviewFeedback" role="status" ${productReviewNotice ? '' : 'hidden'}>${escapeHtml(productReviewNotice)}</p>
    ${writeArea}
    ${reviewList}`;
}

async function loadProductReviews(productId){
  productReviewState = 'loading';
  productReviewError = '';
  renderProductReviews();
  try{
    const approvedReviews = useSupabase ? await dbGetProductReviews(productId) : [];
    const ownReview = useSupabase ? await dbGetOwnProductReview(productId) : null;
    productReviewRows = ownReview && !approvedReviews.some(review => review.id === ownReview.id)
      ? [...approvedReviews,ownReview].sort((a,b) => new Date(b.created_at) - new Date(a.created_at))
      : approvedReviews;
    setProductReviewSummary(productId,approvedReviews);
    productReviewState = 'ready';
  }catch(error){
    console.error('Could not load product reviews:',error);
    productReviewRows = [];
    productReviewError = 'Could not load reviews. Please try again.';
    productReviewState = 'error';
  }
  if(!currentProduct || String(currentProduct.id) !== String(productId)) return;
  render();
  renderProductReviews();
}

function setProductReviewRating(rating){
  productReviewRating = Math.max(1,Math.min(5,Number(rating) || 0));
  document.querySelectorAll('#productReviewsSection [data-review-rating]').forEach(button => {
    const selected = Number(button.dataset.reviewRating) <= productReviewRating;
    button.classList.toggle('selected',selected);
    button.setAttribute('aria-pressed',String(Number(button.dataset.reviewRating) === productReviewRating));
  });
}

function editProductReview(reviewId){
  const review = productReviewRows.find(item => item.id === reviewId);
  if(!review || !supabaseUser || review.user_id !== supabaseUser.id) return;
  editingProductReviewId = review.id;
  productReviewRating = Number(review.rating);
  productReviewNotice = '';
  renderProductReviews();
}

function cancelProductReviewEdit(){
  editingProductReviewId = null;
  productReviewRating = 0;
  renderProductReviews();
}

async function submitProductReview(event){
  event.preventDefault();
  if(!currentProduct || !supabaseUser) return;
  const form = event.currentTarget;
  const comment = form.elements.comment.value.trim();
  if(productReviewRating < 1 || productReviewRating > 5){
    productReviewNotice = 'Choose a star rating before submitting.';
    renderProductReviews();
    return;
  }
  if(!comment){
    productReviewNotice = 'Write a comment before submitting.';
    renderProductReviews();
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = 'Submitting…';
  productReviewNotice = 'Submitting review…';
  const feedback = document.getElementById('productReviewFeedback');
  if(feedback){
    feedback.hidden = false;
    feedback.textContent = productReviewNotice;
  }
  try{
    const productId = currentProduct.id;
    if(editingProductReviewId){
      await dbUpdateReview(editingProductReviewId,{rating:productReviewRating,comment});
      productReviewNotice = 'Review updated.';
      editingProductReviewId = null;
    }else{
      const profile = await dbGetProfile();
      const userName = profile?.full_name?.trim() || supabaseUser.user_metadata?.full_name?.trim() || supabaseUser.email;
      const createdReview = await dbCreateReview({productId,userName,rating:productReviewRating,comment});
      productReviewNotice = createdReview.status === 'pending'
        ? 'Thank you! Your review is awaiting approval.'
        : 'Thank you! Your review was posted.';
    }
    productReviewRating = 0;
    await loadProductReviews(productId);
  }catch(error){
    console.error('Could not submit product review:',error);
    productReviewNotice = error.code === '23505'
      ? 'You already reviewed this product.'
      : 'Could not save your review: ' + error.message;
    renderProductReviews();
  }finally{
    if(button.isConnected) button.disabled = false;
  }
}

async function deleteProductReview(reviewId){
  const review = productReviewRows.find(item => item.id === reviewId);
  if(!review || !(supabaseUser && (review.user_id === supabaseUser.id || isStoreAdmin))) return;
  if(!confirm('Delete this review?')) return;
  try{
    await dbDeleteReview(reviewId);
    productReviewNotice = 'Review deleted.';
    await loadProductReviews(currentProduct.id);
  }catch(error){
    console.error('Could not delete product review:',error);
    productReviewNotice = 'Could not delete the review: ' + error.message;
    renderProductReviews();
  }
}

function closeModal(){
  $('#modal').classList.remove('show');
  prepareStandardModal();
}

function prepareStandardModal(){
  $('#modalBox').classList.remove('auth-modal');
  $('#modal').classList.remove('auth-modal-overlay');
  $('#authSplit').hidden = true;
  $('#modalContent').hidden = false;
}

function accountMarkup(profile,avatarUrl){
  return `<h1>My Account</h1>
    <nav class="account-tabs" role="tablist" aria-label="Account sections">
      <button class="account-tab active" type="button" role="tab" aria-selected="true" data-account-tab="profile">My Profile</button>
      <button class="account-tab" type="button" role="tab" aria-selected="false" data-account-tab="orders">My Orders</button>
      <button class="account-tab" type="button" role="tab" aria-selected="false" data-account-tab="addresses">My Addresses</button>
    </nav>
    <section class="account-tab-panel" role="tabpanel" data-account-panel="profile">
      <div class="account-profile"><img class="profile-avatar" src="${escapeHtml(avatarUrl)}" alt="Profile photo" ${avatarUrl ? '' : 'hidden'} onerror="this.hidden=true"><p><b>${escapeHtml(profile?.full_name || supabaseUser.user_metadata?.full_name || supabaseUser.email)}</b><br><span class="muted">${escapeHtml(supabaseUser.email)}</span></p></div>
      <form class="profile-photo-form" onsubmit="uploadProfilePhoto(event)"><label for="profilePhoto">Profile picture</label><input id="profilePhoto" name="photo" type="file" accept="image/*" required><p class="form-message" id="profilePhotoMessage" role="status"></p><button class="checkout-button" type="submit">Save picture</button></form>
    </section>
    <section class="account-tab-panel" role="tabpanel" data-account-panel="orders" hidden>
      <div class="my-orders-toolbar" id="myOrdersToolbar">
        <input id="myOrdersSearch" type="search" placeholder="Search order number or product" aria-label="Search my orders">
        <div class="admin-filter-buttons" role="group" aria-label="Filter my orders">
          <button class="admin-filter-button active" type="button" data-my-order-filter="all">All</button>
          <button class="admin-filter-button" type="button" data-my-order-filter="pending">Pending</button>
          <button class="admin-filter-button" type="button" data-my-order-filter="delivered">Delivered</button>
          <button class="admin-filter-button" type="button" data-my-order-filter="cancelled">Cancelled</button>
        </div>
      </div>
      <p class="my-orders-message" id="myOrdersMessage" role="status" aria-live="polite">Your orders will appear here.</p>
      <div class="my-orders-list" id="myOrdersList"></div>
      <div class="customer-order-quick-view" id="customerOrderQuickView" hidden></div>
    </section>
    <section class="account-tab-panel" role="tabpanel" data-account-panel="addresses" hidden>
      <h2>My Addresses</h2>
      <div id="savedAddresses"></div>
    </section>
    <div class="account-actions">${isStoreAdmin ? '<a class="checkout-button admin-account-link" href="admin.html">Go to Admin Dashboard →</a>' : ''}<button class="footer-account" onclick="signOut().catch(error=>alert(error.message))">Log Out</button></div>`;
}

function setAccountTab(tab){
  const selectedTab = document.querySelector(`[data-account-tab="${tab}"]`);
  if(!selectedTab) return;
  document.querySelectorAll('[data-account-tab]').forEach(button => {
    const active = button === selectedTab;
    button.classList.toggle('active',active);
    button.setAttribute('aria-selected',String(active));
  });
  document.querySelectorAll('[data-account-panel]').forEach(panel => {
    panel.hidden = panel.dataset.accountPanel !== tab;
  });
  if((tab === 'orders' || tab === 'addresses') && !customerOrdersLoaded && !customerOrdersLoading) loadCustomerOrders();
}

function renderCustomerAddresses(){
  const container = document.getElementById('savedAddresses');
  if(!container) return;
  if(customerOrdersLoading){
    container.innerHTML = '<p class="my-orders-message">Loading your saved addresses…</p>';
    return;
  }
  if(customerOrdersError){
    container.innerHTML = `<p class="my-orders-message">${escapeHtml(customerOrdersError)}</p>`;
    return;
  }
  const addresses = new Map();
  const addAddress = (address,city,phone) => {
    const text = [address,city].filter(Boolean).join(', ').trim();
    if(text) addresses.set(text.toLowerCase(),{text,phone:phone||''});
  };
  addAddress(accountProfileSnapshot?.address,accountProfileSnapshot?.city,accountProfileSnapshot?.phone);
  customerOrders.forEach(order => addAddress(order.address,order.city,order.phone));
  container.innerHTML = addresses.size
    ? [...addresses.values()].map(({text,phone}) => `<article class="saved-address-card"><h3>Delivery address</h3><p>${escapeHtml(text)}</p>${phone ? `<p>${escapeHtml(phone)}</p>` : ''}</article>`).join('')
    : '<article class="saved-address-card"><p>No saved delivery address yet. Your address will appear here after you place an order.</p></article>';
}

function customerOrderDate(value){
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
}

function renderCustomerOrders(){
  const message = document.getElementById('myOrdersMessage');
  const list = document.getElementById('myOrdersList');
  const quickView = document.getElementById('customerOrderQuickView');
  const toolbar = document.getElementById('myOrdersToolbar');
  if(!message || !list || !quickView || !toolbar) return;
  if(activeQuickViewOrderId && renderCustomerQuickView()) return;
  activeQuickViewOrderId = null;
  quickView.hidden = true;
  toolbar.hidden = false;
  message.hidden = false;
  list.hidden = false;
  if(customerOrdersLoading){
    message.textContent = 'Loading your orders…';
    list.innerHTML = '';
    return;
  }
  if(customerOrdersError){
    message.textContent = customerOrdersError;
    list.innerHTML = '<button class="secondary-button" type="button" onclick="loadCustomerOrders()">Try again</button>';
    return;
  }
  const query = (document.getElementById('myOrdersSearch')?.value || '').trim().toLowerCase();
  const orders = customerOrders.filter(order => {
    const status = String(order.status || 'pending').toLowerCase();
    const haystack = [order.order_number,...(order.items||[]).map(item => item.product_name)].join(' ').toLowerCase();
    const statusMatches = customerOrderStatusFilter === 'all' ||
      (customerOrderStatusFilter === 'pending' ? status === 'pending' : status === customerOrderStatusFilter);
    return statusMatches && (!query || haystack.includes(query));
  });
  message.textContent = customerOrders.length
    ? `${orders.length} of ${customerOrders.length} orders`
    : '';
  if(!customerOrders.length){
    message.textContent = '';
    list.innerHTML = '<div class="my-orders-empty"><p>You have no orders yet.</p><button class="checkout-button" type="button" onclick="closeModal();document.getElementById(\'shop\').scrollIntoView({behavior:\'smooth\'})">Shop Now</button></div>';
    return;
  }
  if(!orders.length){
    list.innerHTML = '<p class="my-orders-empty">No orders match your search or filter.</p>';
    return;
  }
  list.innerHTML = orders.map(order => {
    const items = order.items || [];
    const itemCount = items.reduce((count,item) => count + (Number(item.qty)||0),0);
    const itemSummary = items.map(item => `${escapeHtml(item.product_name)} ×${Number(item.qty)||0}`).join(', ');
    const firstImageItem = items.find(item => item.product_image_url);
    const firstImage = firstImageItem?.product_image_url;
    const normalizedStatus = String(order.status || 'pending').toLowerCase().replace(/[^a-z0-9-]/g,'');
    return `<article class="my-order-card" data-my-order-card="${escapeHtml(order.id)}" aria-label="Tap to quick view order ${escapeHtml(order.order_number)}">
      ${firstImage ? `<img class="my-order-image" src="${escapeHtml(firstImage)}" alt="${escapeHtml(firstImageItem.product_name || 'Order item')}" loading="lazy">` : '<div class="my-order-image my-order-image-empty" aria-hidden="true">SB</div>'}
      <div class="my-order-details">
        <div class="my-order-heading"><h3><button class="my-order-quick-trigger" type="button" data-my-order-quick-view="${escapeHtml(order.id)}" aria-label="Quick view order ${escapeHtml(order.order_number)}">${escapeHtml(order.order_number)}</button></h3><span class="my-order-status status-${normalizedStatus}">${escapeHtml(String(order.status || 'Pending').replace(/_/g,' ').replace(/\b\w/g,char => char.toUpperCase()))}</span></div>
        <p class="my-order-meta">${customerOrderDate(order.created_at)} · ${itemCount} ${itemCount === 1 ? 'item' : 'items'}</p>
        <p class="my-order-items">${itemSummary || 'No item details available'}</p>
        <p class="my-order-meta">Payment: ${escapeHtml(order.payment_method || '—')}</p>
        <div class="my-order-bottom"><strong>${money(order.total)}</strong><div class="my-order-actions"><button class="secondary-button" type="button" data-my-order-invoice="${escapeHtml(order.order_number)}">View Invoice</button><button class="checkout-button" type="button" data-my-order-view="${escapeHtml(order.id)}">View Order</button></div></div>
      </div>
    </article>`;
  }).join('');
}

function renderCustomerQuickView(){
  const panel = document.getElementById('customerOrderQuickView');
  const toolbar = document.getElementById('myOrdersToolbar');
  const message = document.getElementById('myOrdersMessage');
  const list = document.getElementById('myOrdersList');
  const order = customerOrders.find(row => String(row.id) === String(activeQuickViewOrderId));
  if(!panel || !toolbar || !message || !list || !order) return false;
  const status = String(order.status || 'pending');
  const normalizedStatus = status.toLowerCase().replace(/[^a-z0-9-]/g,'');
  const itemRows = (order.items || []).map(item => {
    const quantity = Number(item.qty) || 0;
    const price = Number(item.unit_price) || 0;
    return `<li class="customer-order-quick-item">
      ${item.product_image_url
        ? `<img src="${escapeHtml(item.product_image_url)}" alt="" loading="lazy">`
        : '<span class="customer-order-quick-placeholder" aria-hidden="true">SB</span>'}
      <span class="customer-order-quick-item-name">${escapeHtml(item.product_name)} ×${quantity}</span>
      <strong>${money(price*quantity)}</strong>
    </li>`;
  }).join('');
  toolbar.hidden = true;
  message.hidden = true;
  list.hidden = true;
  panel.hidden = false;
  panel.innerHTML = `<button class="secondary-button customer-order-back" type="button" data-my-order-back>← Back to My Orders</button>
    <div class="customer-order-quick-heading"><div><p class="my-order-meta">${customerOrderDate(order.created_at)}</p><h3>${escapeHtml(order.order_number)}</h3></div><span class="my-order-status status-${normalizedStatus}">${escapeHtml(status.replace(/_/g,' ').replace(/\b\w/g,char => char.toUpperCase()))}</span></div>
    <ul class="customer-order-quick-items">${itemRows || '<li class="my-order-meta">No item details available.</li>'}</ul>
    <div class="customer-order-quick-info"><p><b>Payment</b><span>${escapeHtml(order.payment_method || '—')}</span></p><p><b>Delivery address</b><span>${escapeHtml([order.address,order.city].filter(Boolean).join(', ') || '—')}</span></p><p><b>Phone</b><span>${escapeHtml(order.phone || '—')}</span></p></div>
    <div class="customer-order-quick-total"><span>Total</span><strong>${money(order.total)}</strong></div>
    <div class="customer-order-quick-actions"><button class="secondary-button" type="button" data-my-order-invoice="${escapeHtml(order.order_number)}">View Invoice</button></div>`;
  return true;
}

function customerInvoiceMarkup(order){
  const invoiceNumber = order.invoice_number || order.order_number;
  const invoiceDay = new Date(order.created_at);
  const dateLabel = Number.isNaN(invoiceDay.getTime())
    ? '—'
    : invoiceDay.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
  const rows = (order.items || []).map(item => {
    const quantity = Number(item.qty) || 0;
    const price = Number(item.unit_price) || 0;
    return `<tr><td>${escapeHtml(item.product_name)}</td><td>${quantity}</td><td>${money(price)}</td><td>${money(price*quantity)}</td></tr>`;
  }).join('');
  const paid = (order.payments || []).filter(payment => payment.status === 'paid')
    .reduce((sum,payment) => sum + (Number(payment.amount)||0),0);
  const ecocashReference = (order.payments || []).find(payment =>
    String(payment.payment_method || '').toLowerCase().includes('ecocash') && payment.reference
  )?.reference;
  const timeline = [
    {status:'pending',label:'Ordered',date:order.created_at},
    {status:'confirmed',label:'Confirmed'},
    {status:'shipped',label:'Shipped'},
    {status:'delivered',label:'Delivered'}
  ];
  const rawStatus = String(order.status || 'pending').toLowerCase();
  const currentStatus = ['processing','paid'].includes(rawStatus) ? 'confirmed' : rawStatus;
  const currentIndex = timeline.findIndex(step => step.status === currentStatus);
  const history = order.status_history || [];
  const timelineRows = timeline.map((step,index) => {
    const event = history.find(row => row.status === step.status ||
      (step.status === 'confirmed' && ['processing','paid'].includes(row.status)));
    const date = event?.changed_at || step.date;
    const complete = currentStatus === 'cancelled' ? index === 0 : index <= Math.max(currentIndex,0);
    return `<li class="customer-invoice-timeline-step${complete ? ' complete' : ''}"><span class="customer-invoice-timeline-dot" aria-hidden="true"></span><span><b>${step.label}</b>${date ? `<small>${escapeHtml(customerOrderDate(date))}</small>` : ''}</span></li>`;
  }).join('');
  const cancelledEvent = history.find(row => row.status === 'cancelled');
  return `<section class="customer-invoice-document" id="customerInvoiceDocument">
    <header class="customer-invoice-header">
      <div><p class="customer-invoice-brand">SwiftBuy</p><p class="customer-invoice-muted">Customer invoice</p></div>
      <div><h2 id="customerInvoiceDialogTitle">INVOICE</h2><p><b>Invoice No:</b> ${escapeHtml(invoiceNumber)}</p><p><b>Order:</b> ${escapeHtml(order.order_number)}</p><p><b>Date:</b> ${escapeHtml(dateLabel)}</p></div>
    </header>
    <div class="customer-invoice-address"><div><b>Customer</b><span>${escapeHtml(order.customer_name || '—')}</span><span>${escapeHtml(order.email || '')}</span><span>${escapeHtml(order.phone || '—')}</span></div><div><b>Delivery address</b><span>${escapeHtml([order.address,order.city].filter(Boolean).join(', ') || '—')}</span></div></div>
    <div class="customer-invoice-table-wrap"><table class="customer-invoice-table"><thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No items found for this order.</td></tr>'}</tbody></table></div>
    <div class="customer-invoice-summary">
      <div class="customer-invoice-payment"><p><b>Payment</b><span>${escapeHtml(order.payment_method || '—')}</span></p>${ecocashReference ? `<p><b>Ecocash code</b><span>${escapeHtml(ecocashReference)}</span></p>` : ''}<p><b>Status</b><span class="my-order-status status-${escapeHtml(rawStatus.replace(/[^a-z0-9-]/g,''))}">${escapeHtml(rawStatus.replace(/_/g,' ').replace(/\b\w/g,char => char.toUpperCase()))}</span></p></div>
      <div class="customer-invoice-totals"><p><span>Subtotal</span><b>${money(order.subtotal)}</b></p>${Number(order.shipping)>0?`<p><span>Delivery</span><b>${money(order.shipping)}</b></p>`:''}${Number(order.discount)>0?`<p><span>Discount</span><b>-${money(order.discount)}</b></p>`:''}<p class="total"><span>Total</span><b>${money(order.total)}</b></p><p><span>Amount paid</span><b>${money(paid)}</b></p></div>
    </div>
    <section class="customer-invoice-timeline"><h3>Order status timeline</h3><ol>${timelineRows}</ol>${currentStatus === 'cancelled' ? `<p class="timeline-cancelled">Order cancelled${cancelledEvent?.changed_at ? ` · ${escapeHtml(customerOrderDate(cancelledEvent.changed_at))}` : ''}</p>` : ''}</section>
  </section>`;
}

function renderCustomerInvoiceModal(){
  const modal = document.getElementById('customerInvoiceModal');
  const content = document.getElementById('customerInvoiceContent');
  if(!modal || !content || !showInvoiceModal) return;
  modal.hidden = false;
  modal.setAttribute('aria-hidden','false');
  modal.classList.add('show');
  if(customerInvoiceLoading){
    content.innerHTML = '<p class="customer-invoice-state">Loading your invoice…</p>';
    return;
  }
  if(customerInvoiceError){
    content.innerHTML = `<p class="customer-invoice-state error">${escapeHtml(customerInvoiceError)}</p>`;
    return;
  }
  if(!selectedOrder) return;
  const order = selectedOrder;
  const invoiceNumber = order.invoice_number || order.order_number;
  const messageFor = mode => mode === 'admin'
    ? `Hi SwiftBuy, please resend my invoice. Order: ${order.order_number}, Invoice: ${invoiceNumber}, Total: ${money(order.total)}.`
    : `Hi, please send me my SwiftBuy invoice. Order: ${order.order_number}, Invoice: ${invoiceNumber}, Total: ${money(order.total)}.`;
  const actionForm = customerInvoiceActionMode
    ? `<form class="customer-invoice-whatsapp-form" id="customerInvoiceWhatsAppForm" data-customer-invoice-form="${customerInvoiceActionMode}">
        <h3>${customerInvoiceActionMode === 'admin' ? 'Resend this invoice to Admin' : 'Send this invoice to My WhatsApp'}</h3>
        <label>Your Name<input name="name" type="text" maxlength="120" value="${escapeHtml(order.customer_name || '')}" required></label>
        <label>Your WhatsApp Number<input name="phone" type="tel" value="${escapeHtml(order.phone || '')}" required></label>
        <label>Message<textarea name="message" rows="4" required>${escapeHtml(messageFor(customerInvoiceActionMode))}</textarea></label>
        <div class="customer-invoice-form-actions"><button class="checkout-button" type="submit">Confirm Send on WhatsApp</button><button class="secondary-button" type="button" data-cancel-customer-invoice-form>Cancel - Back to Invoice</button></div>
      </form>`
    : `<div class="customer-invoice-actions">
        <button class="checkout-button" type="button" data-customer-invoice-download>Download PDF</button>
        <button class="secondary-button" type="button" data-customer-invoice-print>Print Invoice</button>
        <button class="secondary-button" type="button" data-open-customer-invoice-form="admin">Resend to Admin on WhatsApp</button>
        <button class="secondary-button" type="button" data-open-customer-invoice-form="self">Send to My WhatsApp</button>
      </div>`;
  content.innerHTML = `${customerInvoiceMarkup(order)}${actionForm}<p class="customer-invoice-feedback" id="customerInvoiceFeedback" role="status" aria-live="polite"></p>`;
}

async function openCustomerInvoice(orderNumber,trigger=document.activeElement){
  const ownerId = supabaseUser?.id;
  if(!ownerId || !orderNumber) return;
  customerInvoiceRequestId++;
  const requestId = customerInvoiceRequestId;
  customerInvoiceReturnFocus = trigger instanceof HTMLElement ? trigger : null;
  selectedOrder = null;
  showInvoiceModal = true;
  customerInvoiceLoading = true;
  customerInvoiceError = '';
  customerInvoiceActionMode = '';
  renderCustomerInvoiceModal();
  document.querySelector('[data-close-customer-invoice]')?.focus();
  try{
    const order = await dbGetMyOrderInvoiceByNumber(orderNumber);
    if(requestId !== customerInvoiceRequestId || !showInvoiceModal) return;
    if(!supabaseUser || String(order.user_id) !== String(supabaseUser.id) || String(order.user_id) !== String(ownerId)){
      throw new Error('Order not found.');
    }
    selectedOrder = order;
  }catch(error){
    console.error('Could not load customer invoice:',error);
    if(requestId === customerInvoiceRequestId) customerInvoiceError = error.message || 'Could not load this invoice.';
  }finally{
    if(requestId === customerInvoiceRequestId && showInvoiceModal){
      customerInvoiceLoading = false;
      renderCustomerInvoiceModal();
    }
  }
}

function closeCustomerInvoice(){
  if(!showInvoiceModal) return;
  showInvoiceModal = false;
  customerInvoiceRequestId++;
  customerInvoiceLoading = false;
  customerInvoiceError = '';
  customerInvoiceActionMode = '';
  selectedOrder = null;
  const modal = document.getElementById('customerInvoiceModal');
  if(modal){
    modal.hidden = true;
    modal.setAttribute('aria-hidden','true');
    modal.classList.remove('show');
  }
  document.getElementById('customerInvoiceContent').innerHTML = '';
  if(customerInvoiceReturnFocus?.isConnected) customerInvoiceReturnFocus.focus();
  customerInvoiceReturnFocus = null;
}

function downloadCustomerInvoicePdf(){
  const feedback = document.getElementById('customerInvoiceFeedback');
  if(typeof window.html2pdf !== 'function'){
    feedback.textContent = 'PDF export is unavailable. Use Print Invoice and choose Save as PDF.';
    return;
  }
  const invoiceNumber = (selectedOrder?.invoice_number || selectedOrder?.order_number || 'SwiftBuy')
    .replace(/[^a-z0-9-]/gi,'-');
  const button = document.querySelector('[data-customer-invoice-download]');
  button.disabled = true;
  feedback.textContent = 'Preparing PDF…';
  window.html2pdf().set({
    margin:0.35,
    filename:`SwiftBuy-${invoiceNumber}.pdf`,
    image:{type:'jpeg',quality:0.98},
    html2canvas:{scale:2,useCORS:true,backgroundColor:'#FFF8EC'},
    jsPDF:{unit:'in',format:'a4',orientation:'portrait'},
    pagebreak:{mode:['css','legacy']}
  }).from(document.getElementById('customerInvoiceDocument')).save()
    .then(() => { feedback.textContent = 'PDF downloaded.'; })
    .catch(error => {
      console.error('Could not generate customer invoice PDF:',error);
      feedback.textContent = 'Could not generate the PDF. Use Print Invoice and choose Save as PDF.';
    })
    .finally(() => { if(button.isConnected) button.disabled = false; });
}

function confirmCustomerInvoiceWhatsApp(form){
  if(!selectedOrder || !customerInvoiceActionMode) return;
  const name = form.elements.name.value.trim();
  const phone = form.elements.phone.value.trim();
  const message = form.elements.message.value.trim();
  if(!name || !phone || !message){
    document.getElementById('customerInvoiceFeedback').textContent = 'Enter your name, WhatsApp number, and message.';
    return;
  }
  const targetPhone = customerInvoiceActionMode === 'admin'
    ? selectedOrder.admin_whatsapp_number
    : phone;
  const messageWithSender = `${message}\nName: ${name}\nWhatsApp: ${phone}`;
  const url = window.buildWhatsAppUrl(targetPhone,messageWithSender);
  if(!url){
    document.getElementById('customerInvoiceFeedback').textContent = customerInvoiceActionMode === 'admin'
      ? 'The admin WhatsApp number is not configured.'
      : 'Enter a valid WhatsApp number.';
    return;
  }
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  document.getElementById('customerInvoiceFeedback').textContent = customerInvoiceActionMode === 'admin'
    ? 'WhatsApp opened. Admin will resend your invoice.'
    : 'WhatsApp opened with your invoice message.';
}

function openCustomerOrderQuickView(orderId){
  if(!customerOrders.some(order => String(order.id) === String(orderId))) return;
  activeQuickViewOrderId = String(orderId);
  renderCustomerOrders();
}

function closeCustomerOrderQuickView(){
  activeQuickViewOrderId = null;
  renderCustomerOrders();
}

async function loadCustomerOrders(){
  if(customerOrdersLoading || !supabaseUser) return;
  customerOrdersLoading = true;
  customerOrdersError = '';
  renderCustomerOrders();
  try{
    customerOrders = (await dbGetMyOrders()).filter(order => String(order.user_id) === String(supabaseUser.id));
    customerOrdersLoaded = true;
  }catch(error){
    console.error('Could not load customer orders:',error);
    customerOrdersError = 'Could not load your orders: ' + error.message;
  }finally{
    customerOrdersLoading = false;
    renderCustomerOrders();
    renderCustomerAddresses();
  }
}

async function showAuth(mode='login'){
  if(!supabaseUser) authMode = mode;
  let profile = null;
  if(useSupabase && supabaseUser){
    try{
      profile = await dbGetProfile();
    }catch(error){
      console.error('Could not load account profile:', error);
    }
  }
  accountProfileSnapshot = profile;
  const avatarUrl = profile?.avatar_url || supabaseUser?.user_metadata?.avatar_url || '';
  const content = !useSupabase
    ? '<h1>Welcome Back</h1><p class="auth-subtitle">Sign in to continue to SwiftBuy</p><p class="form-message auth-message">Supabase is not connected. Check <b>.env.local</b> and start the app with <code>node server.js</code>.</p>'
    : supabaseUser
    ? accountMarkup(profile,avatarUrl)
    : authMode === 'recovery'
    ? `<h1>Reset your password</h1><p class="auth-subtitle">Enter your email and we'll send you a password reset link.</p><form class="auth-form" onsubmit="requestPasswordReset(event)"><label>Email<input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label><p class="form-message auth-message" id="authMessage" role="status" aria-live="polite"></p><button class="auth-submit" type="submit">Send reset link</button></form><p class="auth-switch">Remembered your password? <button type="button" onclick="showAuth('login')">Back to login</button></p>`
    : authMode === 'signup'
    ? `<h1>Create your account</h1><p class="auth-subtitle">Join SwiftBuy in seconds</p><form class="auth-form" onsubmit="handleAuthSubmit(event)"><label>Full Name<input name="full_name" type="text" autocomplete="name" placeholder="Your full name" maxlength="120" required></label><label>Email<input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label><label>Phone Number<input name="phone" type="tel" autocomplete="tel" placeholder="+263771234567" pattern="\\+[1-9][0-9]{7,14}" title="Include country code, e.g. +263771234567" required></label><label>Password<span class="auth-password-wrap"><input id="authPassword" name="password" type="password" autocomplete="new-password" placeholder="••••••••" minlength="8" required><button class="password-toggle" type="button" aria-label="Show password" aria-pressed="false" onclick="toggleAuthPassword('authPassword',this)">${passwordEyeIcon()}</button></span></label><label>Confirm Password<span class="auth-password-wrap"><input id="authConfirmPassword" name="confirm_password" type="password" autocomplete="new-password" placeholder="••••••••" minlength="8" required><button class="password-toggle" type="button" aria-label="Show password" aria-pressed="false" onclick="toggleAuthPassword('authConfirmPassword',this)">${passwordEyeIcon()}</button></span></label><p class="form-message auth-message" id="authMessage" role="status" aria-live="polite"></p><button class="auth-submit" type="submit">Create account</button></form><p class="auth-switch">Already have an account? <button type="button" onclick="showAuth('login')">Log in</button></p>`
    : `<h1>Welcome Back</h1><p class="auth-subtitle">Sign in to continue to SwiftBuy</p><form class="auth-form" onsubmit="handleAuthSubmit(event)"><label>Email<input name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label><label>Phone Number<input name="phone" type="tel" autocomplete="tel" placeholder="+263771234567" pattern="\\+[1-9][0-9]{7,14}" title="Include country code, e.g. +263771234567" required></label><label>Password<span class="auth-password-wrap"><input id="authPassword" name="password" type="password" autocomplete="current-password" placeholder="••••••••" required><button class="password-toggle" type="button" aria-label="Show password" aria-pressed="false" onclick="toggleAuthPassword('authPassword',this)">${passwordEyeIcon()}</button></span></label><p class="form-message auth-message" id="authMessage" role="status" aria-live="polite"></p><button class="auth-submit" type="submit">Continue</button></form><p class="auth-switch"><button type="button" onclick="showAuth('recovery')">Forgot password?</button></p><div class="auth-divider"></div><button class="google-button" type="button" onclick="showGoogleAuthNotice()"><span class="google-mark" aria-hidden="true">G</span>or continue with Google</button><p class="auth-switch">Don't have an account? <button type="button" onclick="showAuth('signup')">Sign up</button></p>`;
  $('#authPanelContent').innerHTML = content;
  renderCustomerAddresses();
  const authMessage = $('#authPanelContent .auth-message');
  if(authMessage){
    const recovery = document.createElement('div');
    recovery.id = 'authRecovery';
    recovery.className = 'auth-recovery';
    recovery.hidden = true;
    authMessage.insertAdjacentElement('afterend', recovery);
  }
  $('#modalBox').classList.add('auth-modal');
  $('#modal').classList.add('auth-modal-overlay');
  $('#modalContent').hidden = true;
  $('#authSplit').hidden = false;
  $('#modal').classList.add('show');
}

function passwordEyeIcon(){
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
}

async function requestPasswordReset(event){
  event.preventDefault();
  const form = event.currentTarget;
  const message = form.querySelector('.auth-message');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  message.textContent = 'Sending reset link…';
  try{
    if(!useSupabase || !supabaseClient) throw new Error('Password reset is unavailable until Supabase is configured.');
    const {error} = await supabaseClient.auth.resetPasswordForEmail(form.elements.email.value.trim(), {
      redirectTo:getPasswordResetRedirectUrl()
    });
    if(error) throw error;
    message.textContent = 'If an account exists for that email, a password reset link has been sent.';
  }catch(error){
    console.error('Could not send password reset email:', error);
    message.textContent = 'Could not send the reset link: ' + error.message;
  }finally{
    button.disabled = false;
  }
}

function toggleAuthPassword(id, button){
  const input = document.getElementById(id);
  if(!input) return;
  const showing = input.type === 'password';
  input.type = showing ? 'text' : 'password';
  button.setAttribute('aria-label', showing ? 'Hide password' : 'Show password');
  button.setAttribute('aria-pressed', String(showing));
}

function showGoogleAuthNotice(){
  const message = $('#authMessage');
  if(message) message.textContent = 'Google sign-in is not configured for this store yet. Use email, phone number, and password.';
}

async function resendConfirmationEmail(){
  const emailInput = $('#authPanelContent .auth-form input[name="email"]');
  const message = $('#authMessage');
  const recovery = $('#authRecovery');
  if(!emailInput || !emailInput.value.trim() || !emailInput.checkValidity()){
    if(message) message.textContent = 'Enter a valid email address above.';
    emailInput?.focus();
    return;
  }
  const button = recovery?.querySelector('button');
  if(button) button.disabled = true;
  if(message) message.textContent = 'Sending confirmation email…';
  try{
    await resendSignupConfirmation(emailInput.value.trim());
    if(message) message.textContent = 'Confirmation email sent. Check your inbox and spam folder.';
    if(recovery) recovery.hidden = true;
  }catch(error){
    console.error('Could not resend confirmation email:', error);
    if(message) message.textContent = 'Could not resend confirmation email: ' + error.message;
  }finally{
    if(button?.isConnected) button.disabled = false;
  }
}

async function handleAuthSubmit(event){
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const message = $('#authMessage');
  const recovery = $('#authRecovery');
  const email = form.elements.email.value.trim();
  const phone = form.elements.phone.value.trim();
  if(recovery){
    recovery.hidden = true;
    recovery.innerHTML = '';
  }
  button.disabled = true;
  message.textContent = 'Please wait…';
  try{
    if(!/^\+[1-9]\d{7,14}$/.test(phone)) throw new Error('Enter a valid phone number with country code.');
    if(authMode === 'signup'){
      const password = form.elements.password.value;
      if(password !== form.elements.confirm_password.value) throw new Error('Passwords do not match.');
      const fullName = form.elements.full_name.value.trim();
      const result = await signUp(email, password, fullName, phone);
      if(result.confirmationRequired){
        message.textContent = 'Account created. Check your email to confirm, then log in.';
        button.disabled = false;
        return;
      }
      accountDisplayName = fullName;
    }else{
      const result = await signIn(email, phone, form.elements.password.value);
      if(result.isAdmin) return;
    }
    closeModal();
    updateAccountHeader();
    if(pendingCheckout){
      pendingCheckout = false;
      await checkout();
    }else if(authMode === 'signup'){
      showAuth();
    }
  }catch(error){
    console.error('Account sign-in failed:', error);
    const detail = error.message || 'Could not complete sign in. Please try again.';
    const emailNotConfirmed = /email not confirmed|email_not_confirmed/i.test(detail);
    message.textContent = emailNotConfirmed
      ? 'Email not confirmed. Resend the confirmation email to continue.'
      : /email and phone number do not match|phone number does not match/i.test(detail)
      ? 'Phone number does not match this email.'
      : /invalid login credentials/i.test(detail)
      ? 'Incorrect email or password.'
      : /already registered|already exists/i.test(detail)
      ? 'An account with this email already exists. Log in instead.'
      : detail;
    if(recovery && emailNotConfirmed){
      recovery.hidden = false;
      recovery.innerHTML = '<button type="button" onclick="resendConfirmationEmail()">Resend confirmation email</button>';
    }
    button.disabled = false;
  }
}

function showWishlist(){
  prepareStandardModal();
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
    prepareStandardModal();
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
  const discount = 0;
  const shipping = 0;
  prepareStandardModal();
  $('#modalTitle').textContent = 'Checkout';
  $('#modalBody').innerHTML = `
    <div class="checkout-items">${items.map(item => `<div class="checkout-line"><span>${escapeHtml(item.product.name)} × ${item.qty}</span><b>${money(item.product.price * item.qty)}</b></div>`).join('')}</div>
    <div class="checkout-totals"><p>Subtotal <b>${money(subtotal)}</b></p><p>Discount <b>-${money(discount)}</b></p><p>Delivery <b>${shipping === 0 ? 'FREE' : money(shipping)}</b></p><h3>Total <span>${money(subtotal-discount+shipping)}</span></h3></div>
    <form id="checkoutForm" class="checkout-form" onsubmit="placeOrder(event)">
      <label>Delivery address<input name="address" required maxlength="250" autocomplete="street-address" value="${escapeHtml(profile?.address || '')}"></label>
      <div class="row"><label>City<input name="city" required maxlength="100" autocomplete="address-level2" value="${escapeHtml(profile?.city || '')}"></label><label>Phone number<input name="phone" type="tel" required pattern="\\+[1-9][0-9]{7,14}" title="Use a valid international format, for example +263771234567" autocomplete="tel" value="${escapeHtml(profile?.phone || '')}"></label></div>
      <label>Payment method<select name="payment" required><option>Ecocash</option><option>Pay on Delivery</option></select></label>
      <p class="form-message" id="checkoutMessage" role="status" aria-live="polite"></p>
      <button class="checkout-button" type="submit" style="width:100%">Place order · ${money(subtotal-discount+shipping)}</button>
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
    <div class="invoice-totals"><p>Subtotal <b>${money(invoice.subtotal)}</b></p><p>Discount <b>-${money(invoice.discount)}</b></p><p>Delivery fee <b>${money(invoice.shipping)}</b></p><h3>Total <span>${money(invoice.total)}</span></h3>${Number(invoice.credit_due) > 0 ? `<p>Credit / Refund Review <b>${money(invoice.credit_due)}</b></p>` : ''}</div>
    <p>Payment method: <b>${escapeHtml(invoice.payment_method)}</b></p>
  </section>`;
}
function showInvoice(invoice){
  prepareStandardModal();
  $('#modalTitle').textContent = 'Order confirmed';
  $('#modalBody').innerHTML = `${invoiceMarkup(invoice)}<div class="invoice-actions"><button class="checkout-button" type="button" data-open-customer-invoice="${escapeHtml(invoice.order_number)}">View Invoice & Actions</button></div><button class="footer-account" onclick="closeModal();closeCart()">Continue shopping</button>`;
  $('#modal').classList.add('show');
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
  reviewSummariesReady = false;
  reviewSummaryFailed = false;
  try{
    const rows = await dbGetReviewSummaries(products.map(product => product.id));
    const grouped = new Map();
    rows.forEach(review => {
      const key = String(review.product_id);
      if(!grouped.has(key)) grouped.set(key,[]);
      grouped.get(key).push(review);
    });
    reviewSummaries = new Map([...grouped].map(([productId,reviews]) => [productId,summarizeProductReviews(reviews)]));
  }catch(error){
    console.error('Could not load product review summaries:',error);
    reviewSummaries = new Map();
    reviewSummaryFailed = true;
  }finally{
    reviewSummariesReady = true;
  }
  try{
    storefrontSettings = {...DEFAULT_STOREFRONT_SETTINGS,...await dbGetStorefrontSettings()};
  }catch(error){
    console.error('Could not load homepage banner settings:', error);
    storefrontSettings = {...DEFAULT_STOREFRONT_SETTINGS};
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
document.addEventListener('click',event => {
  const accountTab = event.target.closest('[data-account-tab]');
  const orderFilter = event.target.closest('[data-my-order-filter]');
  const quickViewButton = event.target.closest('[data-my-order-quick-view]');
  const orderCard = event.target.closest('[data-my-order-card]');
  const quickViewBack = event.target.closest('[data-my-order-back]');
  const viewOrder = event.target.closest('[data-my-order-view]');
  const viewInvoice = event.target.closest('[data-my-order-invoice],[data-open-customer-invoice]');
  const invoiceClose = event.target.closest('[data-close-customer-invoice]');
  const invoiceAction = event.target.closest('[data-open-customer-invoice-form]');
  const invoiceFormCancel = event.target.closest('[data-cancel-customer-invoice-form]');
  const invoiceDownload = event.target.closest('[data-customer-invoice-download]');
  const invoicePrint = event.target.closest('[data-customer-invoice-print]');
  if(accountTab) setAccountTab(accountTab.dataset.accountTab);
  if(event.target.id === 'customerInvoiceModal' || invoiceClose) closeCustomerInvoice();
  if(quickViewBack) closeCustomerOrderQuickView();
  else if(quickViewButton) openCustomerOrderQuickView(quickViewButton.dataset.myOrderQuickView);
  else if(orderCard && !event.target.closest('a,button')) openCustomerOrderQuickView(orderCard.dataset.myOrderCard);
  if(viewOrder) openCustomerOrderQuickView(viewOrder.dataset.myOrderView);
  if(viewInvoice) openCustomerInvoice(viewInvoice.dataset.myOrderInvoice || viewInvoice.dataset.openCustomerInvoice,event.target);
  if(invoiceAction){
    customerInvoiceActionMode = invoiceAction.dataset.openCustomerInvoiceForm;
    renderCustomerInvoiceModal();
    document.querySelector('#customerInvoiceWhatsAppForm [name="name"]')?.focus();
  }
  if(invoiceFormCancel){
    customerInvoiceActionMode = '';
    renderCustomerInvoiceModal();
    document.querySelector('[data-customer-invoice-download]')?.focus();
  }
  if(invoiceDownload) downloadCustomerInvoicePdf();
  if(invoicePrint) window.print();
  if(orderFilter){
    customerOrderStatusFilter = orderFilter.dataset.myOrderFilter;
    document.querySelectorAll('[data-my-order-filter]').forEach(button =>
      button.classList.toggle('active',button === orderFilter)
    );
    renderCustomerOrders();
  }
});
document.addEventListener('submit',event => {
  const invoiceForm = event.target.closest('#customerInvoiceWhatsAppForm');
  if(!invoiceForm) return;
  event.preventDefault();
  confirmCustomerInvoiceWhatsApp(invoiceForm);
});
document.addEventListener('input',event => {
  if(event.target.id === 'myOrdersSearch') renderCustomerOrders();
});
document.addEventListener('keydown', event => {
  if(event.key === 'Escape'){
    if(showInvoiceModal) closeCustomerInvoice();
    else { closeModal(); closeCart(); }
  }
});

(async()=>{
  try{
    if(window.supabaseConfigReady) await window.supabaseConfigReady;
    await initSupabase();
  }
  catch(error){ console.error('Could not initialize Supabase; using the local catalogue:', error); }
  if(useSupabase) await reloadShopData();
  else updatePriceRange();
  render();
  if(new URLSearchParams(location.search).get('auth') === 'login') showAuth('login');
})();
