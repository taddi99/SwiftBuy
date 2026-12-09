let adminCustomers = [];
let adminOrders = [];
let adminOrderItems = [];
let adminProducts = [];
let adminPayments = [];
let adminReviews = [];
let adminReviewsError = null;
let reviewFilter = 'all';
let reviewApprovalRequired = false;
let expandedAdminReviewIds = new Set();
let openAdminReviewReplyIds = new Set();
let orderStatusFilter = 'all';
let paymentStatusFilter = 'all';
let productCategoryFilter = 'all';
let selectedOrderIds = new Set();
let adminToastTimer = null;
let adminRolesUnlocked = false;
let activeBannerPreviewField = null;
let bannerPreviewPulseTimer = null;

const adminStatus = document.getElementById('adminStatus');
const productForm = document.getElementById('productForm');
const storefrontForm = document.getElementById('storefrontForm');
const adminMoney = amount => '$' + Number(amount || 0).toFixed(2);
const adminHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));
const orderStatuses = ['pending','confirmed','shipped','delivered','cancelled'];

async function initializeAdminPage(){
  try{
    if(window.supabaseConfigReady) await window.supabaseConfigReady;
    if(!await initSupabase() || !supabaseUser){
      location.replace('index.html');
      return;
    }
    isStoreAdmin = await dbIsStoreAdmin();
    if(!isStoreAdmin){
      await supabaseClient.auth.signOut();
      supabaseUser = null;
      location.replace('index.html');
      return;
    }
    document.getElementById('adminRolesTab').hidden = !isSuperAdmin();
    const profile = await dbGetProfile();
    document.getElementById('adminGreeting').textContent = profile?.full_name || supabaseUser.email || 'Store admin';
    await loadAdminData();
    await loadStorefrontSettings();
    attachAdminHandlers();
  }catch(error){
    console.error('Could not initialize admin dashboard:', error);
    if(adminStatus) adminStatus.textContent = 'Could not load the dashboard: ' + error.message;
  }
}

async function loadStorefrontSettings(){
  try{
    const settings = {...DEFAULT_STOREFRONT_SETTINGS,...await dbGetStorefrontSettings()};
    Object.keys(DEFAULT_STOREFRONT_SETTINGS).forEach(key => { storefrontForm.elements[key].value = settings[key]; });
    renderBannerPreview();
    reviewApprovalRequired = Boolean(settings.review_approval_required);
    document.getElementById('reviewApprovalRequired').checked = reviewApprovalRequired;
    document.getElementById('reviewApprovalRequired').disabled = false;
  }catch(error){
    console.error('Could not load homepage banner settings:',error);
    Object.keys(DEFAULT_STOREFRONT_SETTINGS).forEach(key => { storefrontForm.elements[key].value = DEFAULT_STOREFRONT_SETTINGS[key]; });
    renderBannerPreview();
    reviewApprovalRequired = false;
    document.getElementById('reviewApprovalRequired').checked = false;
    document.getElementById('reviewApprovalRequired').disabled = false;
    document.getElementById('storefrontMessage').textContent = error.code === 'PGRST205'
      ? 'Homepage banner settings are not set up in Supabase. Run sql/supabase-schema.sql and then sql/supabase-admin-setup.sql in the Supabase SQL Editor, then reload this page.'
      : 'Could not load homepage banner settings: ' + error.message;
  }
}

async function loadAdminData(){
  const [customers,orders,items,products,payments,reviewResult] = await Promise.all([
    dbAdminGetCustomers(),
    dbAdminGetOrders(),
    dbAdminGetOrderItems(),
    dbGetAdminProducts(),
    dbAdminGetPayments(),
    dbAdminGetReviews().then(data => ({data,error:null}),error => ({data:[],error}))
  ]);
  adminCustomers = customers;
  adminOrders = orders;
  adminOrderItems = items;
  adminProducts = products;
  adminPayments = payments;
  adminReviews = reviewResult.data;
  adminReviewsError = reviewResult.error;
  renderAdminDashboard();
  if(adminStatus) adminStatus.textContent = '';
}

function renderAdminDashboard(){
  const revenue = adminPayments.filter(payment => payment.status === 'paid')
    .reduce((sum,payment) => sum + Number(payment.amount),0);
  const pendingOrders = adminOrders.filter(order => order.status === 'pending').length;
  document.getElementById('statCustomers').textContent = adminCustomers.length;
  document.getElementById('statOrders').textContent = adminOrders.length;
  document.getElementById('statRevenue').textContent = adminMoney(revenue);
  document.getElementById('statRevenueNote').textContent = `${pendingOrders} pending order${pendingOrders === 1 ? '' : 's'} not counted yet`;
  document.getElementById('statProducts').textContent = adminProducts.length;
  document.getElementById('statPending').textContent = adminOrders.filter(order => order.status === 'pending').length;
  renderCustomers();
  renderOrders();
  renderProducts();
  renderReviews();
  renderRecords();
}

function showAdminToast(message, type='success'){
  const toast = document.getElementById('adminToast');
  if(!toast) return;
  toast.textContent = message;
  toast.classList.toggle('error',type === 'error');
  toast.classList.add('show');
  clearTimeout(adminToastTimer);
  adminToastTimer = setTimeout(() => toast.classList.remove('show'),3200);
}

function normalizedOrderStatus(status){
  return status === 'processing' || status === 'paid' ? 'confirmed' : status;
}

function orderStatusLabel(status){
  const normalized = normalizedOrderStatus(status);
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function selectOrdersByStatus(status){
  orderStatusFilter = status;
  selectedOrderIds.clear();
  document.querySelectorAll('[data-order-filter]').forEach(button =>
    button.classList.toggle('active',button.dataset.orderFilter === status)
  );
  renderOrders();
}

function openPayments(){
  paymentStatusFilter = 'all';
  document.querySelectorAll('[data-payment-filter]').forEach(button =>
    button.classList.toggle('active',button.dataset.paymentFilter === 'all')
  );
  selectAdminTab('records');
  renderRecords();
  document.getElementById('paymentsSection').scrollIntoView({behavior:'smooth',block:'start'});
}

function customerOrderTotals(userId){
  const orders = adminOrders.filter(order => order.user_id === userId);
  const orderIds = new Set(orders.map(order => Number(order.id)));
  return {
    count:orders.length,
    spent:adminPayments.filter(payment =>
      orderIds.has(Number(payment.order_id)) && payment.status === 'paid'
    ).reduce((sum,payment) => sum + (Number(payment.amount) || 0),0)
  };
}

function renderCustomers(){
  const query = document.getElementById('customerSearch').value.trim().toLowerCase();
  const customers = adminCustomers.filter(customer =>
    [customer.full_name,customer.email,customer.phone].some(value => String(value || '').toLowerCase().includes(query))
  );
  document.getElementById('customerRows').innerHTML = customers.map(customer => {
    const totals = customerOrderTotals(customer.id);
    return `<tr class="customer-row">
      <td><button class="table-link" data-open-customer="${adminHtml(customer.id)}">${adminHtml(customer.full_name || 'Customer')}</button></td>
      <td>${adminHtml(customer.email)}</td><td>${adminHtml(customer.phone || '—')}</td>
      <td>${totals.count}</td><td>${adminMoney(totals.spent)}</td>
      <td>${new Date(customer.created_at).toLocaleDateString()}</td>
      <td><button class="danger-button" data-delete-customer="${adminHtml(customer.id)}">Delete</button></td></tr>`;
  }).join('') || '<tr><td colspan="7" class="table-empty">No customers found.</td></tr>';
}

function renderCustomerDetail(userId){
  const customer = adminCustomers.find(row => row.id === userId);
  if(!customer) return;
  const orders = adminOrders.filter(order => order.user_id === userId);
  const totals = customerOrderTotals(userId);
  const whatsappUrl = window.buildWhatsAppUrl(customer.phone,`Hello ${window.whatsappPlainText(customer.full_name || 'there')}, thanks for shopping with SwiftBuy. How can we help?`);
  document.getElementById('adminModalTitle').textContent = `${customer.full_name || 'Customer'} — Customer profile`;
  document.getElementById('adminModalBody').innerHTML = `<div class="customer-detail-summary"><p><b>Phone:</b> ${adminHtml(customer.phone || '—')}</p><p><b>Email:</b> ${adminHtml(customer.email || '—')}</p><p><b>Total spent:</b> ${adminMoney(totals.spent)}</p><p><b>Orders:</b> ${totals.count}</p>${whatsappUrl ? `<a class="checkout-button admin-modal-action" data-customer-whatsapp href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">Message on WhatsApp</a>` : '<span class="muted">No customer phone is available for WhatsApp.</span>'}</div>
    <form class="customer-edit-form" id="customerEditForm" data-customer-id="${adminHtml(customer.id)}">
      <label>Full name<input name="full_name" value="${adminHtml(customer.full_name)}" maxlength="120" required></label>
      <label>Phone<input name="phone" type="tel" value="${adminHtml(customer.phone)}" pattern="\\+[1-9][0-9]{7,14}" required></label>
      <label>Address<input name="address" value="${adminHtml(customer.address)}" maxlength="250"></label>
      <label>City<input name="city" value="${adminHtml(customer.city)}" maxlength="100"></label>
      <button class="checkout-button" type="submit">Save customer</button><span class="form-message" id="customerEditMessage" role="status"></span>
    </form>
    <h3>Order history</h3>
    ${orders.length ? `<div class="table-scroll"><table><thead><tr><th>Order</th><th>Total</th><th>Status</th><th>Date</th></tr></thead><tbody>${orders.map(order => `<tr><td><button class="table-link" data-order-detail="${Number(order.id)}">${adminHtml(order.order_number)}</button></td><td>${adminMoney(order.total)}</td><td>${adminHtml(orderStatusLabel(order.status))}</td><td>${new Date(order.created_at).toLocaleDateString()}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No orders yet.</p>'}`;
  document.getElementById('adminModal').classList.add('show');
}

function itemsForOrder(orderId){
  return adminOrderItems.filter(item => Number(item.order_id) === Number(orderId));
}

function orderCustomer(order){
  return adminCustomers.find(customer => customer.id === order.user_id);
}

function filteredAdminOrders(){
  const query = document.getElementById('orderSearch').value.trim().toLowerCase();
  const from = document.getElementById('orderFrom').value;
  const to = document.getElementById('orderTo').value;
  return adminOrders.filter(order => {
    const customer = orderCustomer(order);
    const items = itemsForOrder(order.id);
    const haystack = [order.order_number,order.customer_name,order.phone,customer?.email,...items.map(item => item.product_name)]
      .join(' ').toLowerCase();
    const date = String(order.created_at || '').slice(0,10);
    const status = normalizedOrderStatus(order.status);
    const statusMatches = orderStatusFilter === 'all' || status === orderStatusFilter;
    return statusMatches && (!query || haystack.includes(query)) && (!from || date >= from) && (!to || date <= to);
  });
}

function exportAdminOrders(){
  const orders = filteredAdminOrders();
  if(!orders.length){
    showAdminToast('There are no orders to download.','error');
    return;
  }
  const rows = [
    ['Order','Customer','Email','Phone','Items','Total','Status','Date'],
    ...orders.map(order => {
      const customer = orderCustomer(order);
      const items = itemsForOrder(order.id)
        .map(item => `${item.product_name} x ${Number(item.qty)}`)
        .join('; ');
      return [
        order.order_number,
        order.customer_name,
        customer?.email,
        order.phone,
        items,
        Number(order.total || 0).toFixed(2),
        orderStatusLabel(order.status),
        String(order.created_at || '').slice(0,10)
      ];
    })
  ];
  downloadAdminCsv(`swiftbuy-orders-${new Date().toISOString().slice(0,10)}.csv`,rows,'order');
}

function exportAdminProducts(){
  if(!adminProducts.length){
    showAdminToast('There are no products to download.','error');
    return;
  }
  const rows = [
    ['Product ID','Name','Description','Category','Price','Old Price','Stock','Colours','Sizes','Status','Image URL','Date Added'],
    ...adminProducts.map(product => [
      product.id,
      product.name,
      product.description,
      product.category,
      Number(product.price || 0).toFixed(2),
      product.old_price == null ? '' : Number(product.old_price).toFixed(2),
      Number(product.stock || 0),
      (product.colors || []).join(', '),
      (product.sizes || []).join(', '),
      product.is_active ? 'Published' : 'Draft',
      product.image_url,
      product.created_at
    ])
  ];
  downloadAdminCsv(`swiftbuy-products-${new Date().toISOString().slice(0,10)}.csv`,rows,'product');
}

function downloadAdminCsv(filename,rows,itemLabel){
  const csvCell = value => {
    let text = String(value ?? '');
    if(/^[\t\r ]*[=+\-@]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g,'""')}"`;
  };
  const csv = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url),0);
  const count = rows.length - 1;
  showAdminToast(`Downloaded ${count} ${itemLabel}${count === 1 ? '' : 's'} for Excel.`);
}

function renderOrders(){
  const orders = filteredAdminOrders();
  document.getElementById('orderRows').innerHTML = orders.map(order => {
    const items = itemsForOrder(order.id);
    const selectedStatus = normalizedOrderStatus(order.status);
    const statusChoices = [...new Set([...orderStatuses, ...(orderStatuses.includes(selectedStatus) ? [] : [selectedStatus])])];
    const nextStatus = selectedStatus === 'pending' ? 'confirmed' : selectedStatus === 'confirmed' ? 'shipped' : selectedStatus === 'shipped' ? 'delivered' : '';
    const nextLabel = nextStatus === 'confirmed' ? 'Confirm' : nextStatus === 'shipped' ? 'Mark Shipped' : nextStatus === 'delivered' ? 'Mark Delivered' : '';
    const invoiceUrl = window.buildOrderInvoiceUrl(order);
    const whatsappMessage = window.buildInvoiceWhatsAppMessage(order,items,invoiceUrl,adminMoney);
    const whatsappUrl = window.buildWhatsAppUrl(order.phone,whatsappMessage);
    return `<tr><td><input type="checkbox" data-order-select="${Number(order.id)}" aria-label="Select order ${adminHtml(order.order_number)}" ${selectedOrderIds.has(String(order.id)) ? 'checked' : ''}></td>
      <td><button class="table-link" data-order-detail="${Number(order.id)}">${adminHtml(order.order_number)}</button></td><td>${adminHtml(order.customer_name)}</td><td>${adminHtml(order.phone)}</td>
      <td>${items.map(item => `${adminHtml(item.product_name)} × ${Number(item.qty)}`).join(', ')}</td><td>${adminMoney(order.total)}</td>
      <td><select class="status-select" data-order-status="${Number(order.id)}" aria-label="Order status">${statusChoices.map(status => `<option value="${adminHtml(status)}" ${status === selectedStatus ? 'selected' : ''}>${adminHtml(orderStatusLabel(status))}</option>`).join('')}</select></td>
      <td>${new Date(order.created_at).toLocaleDateString()}</td><td><a class="secondary-button" href="${adminHtml(invoiceUrl)}" target="_blank" rel="noopener noreferrer">View Invoice</a></td><td class="table-actions">${nextStatus ? `<button class="secondary-button" data-transition-order="${Number(order.id)}" data-transition-status="${nextStatus}">${nextLabel}</button>` : ''}<button class="secondary-button" data-order-detail="${Number(order.id)}">Details</button>${whatsappUrl ? `<a class="secondary-button" data-order-whatsapp href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">Send Invoice via WhatsApp</a>` : '<span class="muted">No customer phone</span>'}<button class="danger-button" data-delete-order="${Number(order.id)}">Delete</button></td></tr>`;
  }).join('') || '<tr><td colspan="10" class="table-empty">No orders found.</td></tr>';
  renderOrderSelection();
}

function renderOrderSelection(){
  const checkboxes = [...document.querySelectorAll('#orderRows [data-order-select]')];
  const selectedVisible = checkboxes.filter(input => selectedOrderIds.has(input.dataset.orderSelect));
  const selectAll = document.getElementById('orderSelectAll');
  selectAll.checked = checkboxes.length > 0 && selectedVisible.length === checkboxes.length;
  selectAll.indeterminate = selectedVisible.length > 0 && selectedVisible.length < checkboxes.length;
  document.getElementById('orderBulkBar').hidden = selectedOrderIds.size === 0;
  document.getElementById('selectedOrderCount').textContent = `${selectedOrderIds.size} selected`;
}

function renderProducts(){
  const categories = [...new Set(adminProducts.map(product => product.category).filter(Boolean))]
    .sort((a,b) => a.localeCompare(b));
  if(productCategoryFilter !== 'all' && !categories.includes(productCategoryFilter)) productCategoryFilter = 'all';
  document.getElementById('productCategoryFilter').innerHTML = `<button type="button" class="admin-filter-button ${productCategoryFilter === 'all' ? 'active' : ''}" data-product-category="all">All (${adminProducts.length})</button>${categories.map(category => {
    const count = adminProducts.filter(product => product.category === category).length;
    return `<button type="button" class="admin-filter-button ${productCategoryFilter === category ? 'active' : ''}" data-product-category="${adminHtml(category)}">${adminHtml(category)} (${count})</button>`;
  }).join('')}`;
  const visibleProducts = adminProducts.filter(product => productCategoryFilter === 'all' || product.category === productCategoryFilter);
  document.getElementById('productRows').innerHTML = visibleProducts.map(product => `<tr>
    <td><img class="admin-product-image" src="${adminHtml(product.image_url || '')}" alt="" loading="lazy"></td>
    <td>${adminHtml(product.name)}<small>${adminHtml((product.colors||[]).join(', '))}${product.sizes?.length ? ' · '+adminHtml(product.sizes.join(', ')) : ''}</small></td>
    <td>${adminHtml(product.category)}</td><td>${adminMoney(product.price)}</td><td>${Number(product.stock)}</td>
    <td>${product.is_active ? 'Published' : 'Draft'}</td>
    <td class="table-actions"><button class="secondary-button" data-edit-product="${Number(product.id)}">Edit</button><button class="danger-button" data-delete-product="${Number(product.id)}">Delete</button></td>
  </tr>`).join('') || `<tr><td colspan="7" class="table-empty">${productCategoryFilter !== 'all' ? 'No products in this category.' : 'No products available.'}</td></tr>`;
}

function renderReviews(){
  const rows = document.getElementById('reviewRows');
  const totalNode = document.getElementById('statReviews');
  const averageNode = document.getElementById('statReviewAverage');
  const pendingNode = document.getElementById('statPendingReviews');
  if(adminReviewsError){
    totalNode.textContent = '—';
    averageNode.textContent = '—';
    pendingNode.textContent = '—';
    rows.innerHTML = `<tr><td colspan="7" class="table-empty">Could not load reviews: ${adminHtml(adminReviewsError.message)}. Run sql/supabase-schema.sql and then sql/supabase-admin-setup.sql in Supabase.</td></tr>`;
    return;
  }
  const pendingCount = adminReviews.filter(review => (review.status || 'approved') === 'pending').length;
  const average = adminReviews.length
    ? adminReviews.reduce((sum,review) => sum + Number(review.rating || 0),0) / adminReviews.length
    : 0;
  totalNode.textContent = adminReviews.length;
  averageNode.textContent = average ? `${average.toFixed(1)} ★` : '—';
  pendingNode.textContent = pendingCount;

  const query = document.getElementById('reviewSearch').value.trim().toLowerCase();
  const sort = document.getElementById('reviewSort').value;
  const visibleReviews = adminReviews.filter(review => {
    const product = adminProducts.find(item => String(item.id) === String(review.product_id));
    const customer = adminCustomers.find(item => String(item.id) === String(review.user_id));
    const haystack = [product?.name,review.user_name,customer?.full_name,customer?.email,review.comment]
      .join(' ').toLowerCase();
    const status = review.status || 'approved';
    const rating = Number(review.rating) || 0;
    const filterMatches = reviewFilter === 'all'
      || (reviewFilter === 'pending' && status === 'pending')
      || (reviewFilter === 'low' && rating >= 1 && rating <= 2)
      || Number(reviewFilter) === rating;
    return filterMatches && (!query || haystack.includes(query));
  }).sort((a,b) => {
    if(sort === 'oldest') return new Date(a.created_at) - new Date(b.created_at);
    if(sort === 'highest') return Number(b.rating) - Number(a.rating) || new Date(b.created_at) - new Date(a.created_at);
    if(sort === 'lowest') return Number(a.rating) - Number(b.rating) || new Date(b.created_at) - new Date(a.created_at);
    return new Date(b.created_at) - new Date(a.created_at);
  });

  rows.innerHTML = visibleReviews.map(review => {
    const product = adminProducts.find(item => String(item.id) === String(review.product_id));
    const customer = adminCustomers.find(item => String(item.id) === String(review.user_id));
    const rating = Math.max(0,Math.min(5,Number(review.rating) || 0));
    const status = review.status || 'approved';
    const comment = String(review.comment || '');
    const isExpanded = expandedAdminReviewIds.has(String(review.id));
    const shownComment = !isExpanded && comment.length > 100 ? `${comment.slice(0,100)}…` : comment;
    const productImage = product?.image_url
      ? `<img src="${adminHtml(product.image_url)}" alt="" loading="lazy">`
      : '<span aria-hidden="true">—</span>';
    const statusActions = status === 'approved'
      ? `<button type="button" class="secondary-button" data-review-status="hidden" data-review-id="${adminHtml(review.id)}">Hide</button>`
      : `<button type="button" class="secondary-button" data-review-status="approved" data-review-id="${adminHtml(review.id)}">Approve</button>`;
    const row = `<tr>
      <td><div class="review-product-cell">${productImage}<strong>${adminHtml(product?.name || `Product ${review.product_id}`)}</strong></div></td>
      <td class="review-user-cell"><strong>${adminHtml(review.user_name || customer?.full_name || 'SwiftBuy customer')}</strong><small>${adminHtml(customer?.email || 'Email unavailable')}</small></td>
      <td><span class="review-stars" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}${'☆'.repeat(5-rating)}</span></td>
      <td class="review-comment"><p class="review-comment-text">${adminHtml(shownComment)}</p>${comment.length > 100 ? `<button type="button" class="review-read-more" data-review-expand="${adminHtml(review.id)}">${isExpanded ? 'Show less' : 'Read more'}</button>` : ''}${review.admin_reply ? `<p class="review-reply"><strong>SwiftBuy replied:</strong> ${adminHtml(review.admin_reply)}</p>` : ''}</td>
      <td><span class="review-status review-status-${adminHtml(status)}">${adminHtml(status.charAt(0).toUpperCase()+status.slice(1))}</span></td>
      <td>${new Date(review.created_at).toLocaleDateString()}</td>
      <td><div class="review-action-buttons">${statusActions}<button type="button" class="secondary-button" data-review-reply-toggle="${adminHtml(review.id)}">${review.admin_reply ? 'Edit Reply' : 'Reply'}</button><button type="button" class="danger-button" data-delete-review="${adminHtml(review.id)}">Delete</button></div></td>
    </tr>`;
    if(!openAdminReviewReplyIds.has(String(review.id))) return row;
    const reply = adminHtml(review.admin_reply || '');
    return `${row}<tr class="review-reply-row"><td colspan="7"><form class="review-reply-form" data-review-reply="${adminHtml(review.id)}">
      <label for="reviewReply-${adminHtml(review.id)}">Reply as SwiftBuy<textarea id="reviewReply-${adminHtml(review.id)}" name="reply" maxlength="1000" required>${reply}</textarea></label>
      <div class="review-reply-actions"><button type="submit" class="checkout-button">${review.admin_reply ? 'Update Reply' : 'Post Reply'}</button><button type="button" class="secondary-button" data-review-reply-cancel="${adminHtml(review.id)}">Cancel</button></div>
    </form></td></tr>`;
  }).join('') || (adminReviews.length
    ? '<tr><td colspan="7" class="table-empty">No reviews match your search or filters.</td></tr>'
    : '<tr><td colspan="7" class="table-empty"><div class="review-empty"><span>No reviews yet. When customers leave a review, it will show here.</span><a class="secondary-button" href="index.html">View Store</a></div></td></tr>');
}

function recordDateMatches(dateValue, from, to){
  const date = String(dateValue || '').slice(0,10);
  return (!from || date >= from) && (!to || date <= to);
}

function renderRecords(){
  const query = document.getElementById('recordSearch').value.trim().toLowerCase();
  const from = document.getElementById('recordFrom').value;
  const to = document.getElementById('recordTo').value;
  const invoices = adminOrders.filter(order =>
    (!query || [order.invoice_number,order.order_number,order.customer_name,order.email].join(' ').toLowerCase().includes(query)) &&
    recordDateMatches(order.created_at,from,to)
  );
  document.getElementById('invoiceRows').innerHTML = invoices.map(order => `<tr>
    <td>${adminHtml(order.invoice_number || order.order_number)}</td><td>${adminHtml(order.order_number)}</td>
    <td>${adminHtml(order.customer_name)}</td><td>${adminMoney(order.total)}</td>
    <td>${new Date(order.created_at).toLocaleDateString()}</td><td><button class="secondary-button" data-open-order="${Number(order.id)}">View</button></td></tr>`
  ).join('') || '<tr><td colspan="6" class="table-empty">No invoices found.</td></tr>';
  const payments = adminPayments.filter(payment => {
    const order = adminOrders.find(row => Number(row.id) === Number(payment.order_id));
    return (paymentStatusFilter === 'all' || payment.status === paymentStatusFilter) &&
      (!query || [order?.order_number,order?.customer_name,payment.payment_method,payment.status,payment.reference].join(' ').toLowerCase().includes(query)) &&
      recordDateMatches(payment.created_at,from,to);
  });
  document.getElementById('paymentRows').innerHTML = payments.map(payment => {
    const order = adminOrders.find(row => Number(row.id) === Number(payment.order_id));
    const statusControl = payment.status === 'paid'
      ? '<span class="payment-status-badge payment-status-paid">Paid</span>'
      : `<select class="status-select" data-payment-status="${Number(payment.id)}" aria-label="Payment status">${['pending','failed'].map(status => `<option value="${status}" ${status===payment.status?'selected':''}>${status[0].toUpperCase()+status.slice(1)}</option>`).join('')}</select>`;
    return `<tr><td>${adminHtml(order?.order_number)}</td><td>${adminHtml(order?.customer_name)}</td>
      <td>${adminHtml(payment.payment_method)}</td><td>${payment.payment_method === 'Ecocash' ? adminHtml(payment.reference || '—') : '—'}</td><td>${adminMoney(payment.amount)}</td>
      <td>${Number(order?.credit_due) > 0 ? adminMoney(order.credit_due) : '—'}</td>
      <td>${statusControl}</td><td>${new Date(payment.created_at).toLocaleDateString()}</td>
      <td class="table-actions">${payment.status === 'pending' ? `<button class="secondary-button" data-mark-payment-paid="${Number(payment.id)}">Mark as Paid</button>` : ''}<button class="danger-button" data-delete-payment="${Number(payment.id)}">Delete</button></td></tr>`;
  }).join('') || '<tr><td colspan="9" class="table-empty">No payments found.</td></tr>';
  const customers = adminCustomers.filter(customer =>
    (!query || [customer.full_name,customer.email,customer.phone].join(' ').toLowerCase().includes(query)) &&
    recordDateMatches(customer.created_at,from,to)
  );
  document.getElementById('recordCustomerRows').innerHTML = customers.map(customer => `<tr>
    <td>${adminHtml(customer.full_name)}</td><td>${adminHtml(customer.email)}</td><td>${adminHtml(customer.phone || '—')}</td>
    <td>${new Date(customer.created_at).toLocaleDateString()}</td></tr>`
  ).join('') || '<tr><td colspan="4" class="table-empty">No customers found.</td></tr>';
  const products = adminProducts.filter(product =>
    (!query || [product.name,product.category].join(' ').toLowerCase().includes(query)) &&
    recordDateMatches(product.created_at,from,to)
  );
  document.getElementById('recordProductRows').innerHTML = products.map(product => `<tr>
    <td>${adminHtml(product.name)}</td><td>${adminHtml(product.category)}</td><td>${adminMoney(product.price)}</td>
    <td>${Number(product.stock)}</td><td>${new Date(product.created_at).toLocaleDateString()}</td></tr>`
  ).join('') || '<tr><td colspan="5" class="table-empty">No products found.</td></tr>';
}

function renderOrderDetail(orderId){
  const order = adminOrders.find(row => Number(row.id) === Number(orderId));
  if(!order) return;
  const items = itemsForOrder(order.id);
  const payments = adminPayments.filter(payment => Number(payment.order_id) === Number(order.id));
  const ecocashReference = payments.find(payment => payment.payment_method === 'Ecocash')?.reference || '—';
  const invoiceUrl = window.buildOrderInvoiceUrl(order);
  const whatsappUrl = window.buildWhatsAppUrl(order.phone,window.buildInvoiceWhatsAppMessage(order,items,invoiceUrl,adminMoney));
  document.getElementById('adminModalTitle').textContent = `Order ${order.order_number}`;
  document.getElementById('adminModalBody').innerHTML = `<div class="order-detail-grid">
      <p><b>Customer</b><span>${adminHtml(order.customer_name)}</span></p>
      <p><b>Phone</b><span>${adminHtml(order.phone || '—')}</span></p>
      <p><b>Address</b><span>${adminHtml(order.address || '—')}${order.city ? `, ${adminHtml(order.city)}` : ''}</span></p>
      <p><b>Payment method</b><span>${adminHtml(order.payment_method || '—')}</span></p>
      <p><b>Ecocash reference</b><span>${adminHtml(ecocashReference)}</span></p>
      <p><b>Order status</b><span>${adminHtml(orderStatusLabel(order.status))}</span></p>
      ${Number(order.credit_due) > 0 ? `<p><b>Credit / refund review</b><span>${adminMoney(order.credit_due)}</span></p>` : ''}
    </div>
    <div class="table-scroll"><table><thead><tr><th>Item</th><th>Quantity</th><th>Price</th><th>Total</th></tr></thead><tbody>${items.map(item => `<tr><td>${adminHtml(item.product_name)}</td><td>${Number(item.qty)}</td><td>${adminMoney(item.unit_price)}</td><td>${adminMoney(Number(item.unit_price)*Number(item.qty))}</td></tr>`).join('') || '<tr><td colspan="4" class="table-empty">No items found.</td></tr>'}</tbody></table></div>
    <p class="order-detail-total"><b>Total</b><strong>${adminMoney(order.total)}</strong></p>
    <div class="admin-modal-actions"><button class="secondary-button" data-view-order-invoice="${Number(order.id)}">View Invoice</button>${whatsappUrl ? `<a class="checkout-button" data-order-whatsapp href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">Send WhatsApp Invoice</a>` : '<button class="secondary-button" type="button" disabled>No customer phone</button>'}<button class="secondary-button" data-print-order-invoice="${Number(order.id)}">Print Invoice</button></div>`;
  document.getElementById('adminModal').classList.add('show');
}

function openOrderInvoice(orderId){
  if(!Number.isSafeInteger(Number(orderId)) || Number(orderId) < 1) return;
  const order = adminOrders.find(row => Number(row.id) === Number(orderId));
  if(order) window.open(window.buildOrderInvoiceUrl(order), '_blank', 'noopener,noreferrer');
}
function openOrderPrint(orderId){
  if(!Number.isSafeInteger(Number(orderId)) || Number(orderId) < 1) return;
  window.open(`invoice.html?order_id=${Number(orderId)}&print=1`, '_blank', 'noopener,noreferrer');
}
function closeAdminModal(){ document.getElementById('adminModal').classList.remove('show'); }

function selectAdminTab(name){
  if(name === 'roles' && !isSuperAdmin()) return;
  document.querySelectorAll('.admin-tab').forEach(button => button.classList.toggle('active',button.dataset.tab===name));
  document.querySelectorAll('.admin-view').forEach(view => view.classList.toggle('active',view.id===`${name}View`));
}

function isSuperAdmin(){
  return String(supabaseUser?.email || '').toLowerCase() === STORE_SUPER_ADMIN_EMAIL;
}

function renderBannerPreview(){
  const value = key => storefrontForm.elements[key].value;
  const preview = document.getElementById('storefrontBannerPreview');
  preview.style.setProperty('--hero-background',validAdminHeroColor(value('hero_background'),'#171411'));
  preview.style.setProperty('--hero-accent',validAdminHeroColor(value('hero_accent'),'#ff4a24'));
  preview.style.setProperty('--hero-highlight',validAdminHeroColor(value('hero_highlight'),'#ffc928'));
  document.getElementById('previewSaleTag').textContent = value('sale_tag') || '';
  document.getElementById('previewHeadlineFirst').textContent = value('headline_first') || '';
  document.getElementById('previewHeadlineSecond').textContent = value('headline_second') || '';
  document.getElementById('previewHeadlineHighlight').textContent = value('headline_highlight') || '';
  document.getElementById('previewDescription').textContent = value('description') || '';
  document.getElementById('previewCta').textContent = value('cta_label') || '';
  document.getElementById('previewNoteOne').textContent = `◷  ${value('note_one') || ''}`;
  document.getElementById('previewNoteTwo').textContent = `♧  ${value('note_two') || ''}`;
  positionBannerPreviewLabel();
}

function validAdminHeroColor(value,fallback){
  return /^#[\da-f]{6}$/i.test(String(value || '')) ? value : fallback;
}

function getBannerPreviewField(field){
  return [...document.querySelectorAll('#storefrontBannerPreview [data-preview-field]')]
    .find(element => element.dataset.previewField === field) || null;
}

function positionBannerPreviewLabel(){
  if(!activeBannerPreviewField) return;
  const preview = document.getElementById('storefrontBannerPreview');
  const element = getBannerPreviewField(activeBannerPreviewField);
  const label = document.getElementById('previewEditingLabel');
  if(!element || label.hidden) return;
  const previewRect = preview.getBoundingClientRect();
  const elementRect = element.getBoundingClientRect();
  const labelWidth = label.offsetWidth;
  const labelHeight = label.offsetHeight;
  label.style.left = `${Math.max(4,Math.min(elementRect.left - previewRect.left,previewRect.width - labelWidth - 4))}px`;
  label.style.top = `${Math.max(4,elementRect.top - previewRect.top - labelHeight - 8)}px`;
}

function clearBannerPreviewEditing(){
  clearTimeout(bannerPreviewPulseTimer);
  document.querySelectorAll('#storefrontBannerPreview .preview-editable.is-editing')
    .forEach(element => element.classList.remove('is-editing','is-preview-pulsing'));
  storefrontForm.querySelectorAll('.storefront-field-active')
    .forEach(input => input.classList.remove('storefront-field-active'));
  document.getElementById('previewEditingLabel').hidden = true;
  activeBannerPreviewField = null;
}

function focusBannerPreviewField(field){
  const input = storefrontForm.elements[field];
  if(!input || !input.matches('input,textarea')) return;
  input.scrollIntoView({behavior:'smooth',block:'center'});
  input.focus({preventScroll:true});
}

function setBannerPreviewEditing(field){
  clearBannerPreviewEditing();
  const input = storefrontForm.elements[field];
  const previewElement = getBannerPreviewField(field);
  if(!input || !previewElement) return;
  activeBannerPreviewField = field;
  input.classList.add('storefront-field-active');
  previewElement.classList.add('is-editing','is-preview-pulsing');
  const label = document.getElementById('previewEditingLabel');
  label.textContent = `Editing: ${previewElement.dataset.previewLabel}`;
  label.hidden = false;
  positionBannerPreviewLabel();
  bannerPreviewPulseTimer = setTimeout(() => previewElement.classList.remove('is-preview-pulsing'),1000);
}

function openProductForm(product=null){
  const editor = document.getElementById('productEditor');
  productForm.reset();
  productForm.elements.id.value = product?.id || '';
  productForm.elements.name.value = product?.name || '';
  productForm.elements.description.value = product?.description || '';
  productForm.elements.category.value = product?.category || 'Electronics';
  productForm.elements.price.value = product?.price ?? '';
  productForm.elements.old_price.value = product?.old_price ?? '';
  productForm.elements.stock.value = product?.stock ?? 100;
  productForm.elements.colors.value = (product?.colors || []).join(', ');
  productForm.elements.sizes.value = (product?.sizes || []).join(', ');
  productForm.elements.image_url.value = product?.image_url || '';
  productForm.elements.is_active.checked = product ? product.is_active : true;
  updateProductDiscountPreview();
  document.getElementById('productEditorTitle').textContent = product ? 'Edit product' : 'Add a product';
  document.getElementById('productMessage').textContent = '';
  editor.hidden = false;
  editor.scrollIntoView({behavior:'smooth',block:'start'});
}
function closeProductForm(){ document.getElementById('productEditor').hidden = true; }

function updateProductDiscountPreview(){
  const price = Number(productForm.elements.price.value);
  const oldPrice = Number(productForm.elements.old_price.value);
  const preview = document.getElementById('productDiscountPreview');
  if(!productForm.elements.price.value || !productForm.elements.old_price.value){
    preview.textContent = 'Enter a sale price and a higher old price to calculate the discount.';
    return;
  }
  if(oldPrice <= price){
    preview.textContent = 'No discount: the old price must be higher than the sale price.';
    return;
  }
  const amountSaved = oldPrice - price;
  const percentSaved = Math.round(amountSaved / oldPrice * 100);
  preview.textContent = `Customer saves ${adminMoney(amountSaved)} (${percentSaved}% off). Storefront badge: −${percentSaved}%.`;
}

function attachAdminHandlers(){
  document.querySelectorAll('.admin-tab').forEach(button => button.addEventListener('click',() => selectAdminTab(button.dataset.tab)));
  document.getElementById('customerSearch').addEventListener('input',renderCustomers);
  document.getElementById('downloadOrdersExcel').addEventListener('click',exportAdminOrders);
  document.getElementById('downloadProductsExcel').addEventListener('click',exportAdminProducts);
  document.getElementById('reviewSearch').addEventListener('input',renderReviews);
  document.getElementById('reviewSort').addEventListener('change',renderReviews);
  document.getElementById('reviewApprovalRequired').addEventListener('change',saveReviewApprovalSetting);
  document.getElementById('pendingReviewsSummary').addEventListener('click',() => {
    setReviewFilter('pending');
    selectAdminTab('reviews');
  });
  document.getElementById('reviewRows').addEventListener('submit',event => {
    const form = event.target.closest('[data-review-reply]');
    if(form) saveAdminReviewReply(event,form);
  });
  ['orderSearch','orderFrom','orderTo'].forEach(id => document.getElementById(id).addEventListener('input',() => {
    selectedOrderIds.clear();
    renderOrders();
  }));
  ['recordSearch','recordFrom','recordTo'].forEach(id => document.getElementById(id).addEventListener('input',renderRecords));

  document.getElementById('customerRows').addEventListener('click',event => {
    const remove = event.target.closest('[data-delete-customer]');
    const open = event.target.closest('[data-open-customer]');
    if(remove){
      event.stopPropagation();
      deleteAdminCustomer(remove.dataset.deleteCustomer);
      return;
    }
    if(open) renderCustomerDetail(open.dataset.openCustomer);
  });
  document.getElementById('adminModalBody').addEventListener('submit',event => {
    if(event.target.id === 'customerEditForm') saveAdminCustomer(event);
  });
  document.getElementById('productRows').addEventListener('click',event => {
    const edit = event.target.closest('[data-edit-product]');
    const remove = event.target.closest('[data-delete-product]');
    if(edit) openProductForm(adminProducts.find(product => Number(product.id) === Number(edit.dataset.editProduct)));
    if(remove) deleteAdminProduct(Number(remove.dataset.deleteProduct));
  });
  document.addEventListener('click',event => {
    const orderDetail = event.target.closest('[data-order-detail]');
    const invoice = event.target.closest('[data-open-order],[data-view-order-invoice]');
    const printInvoice = event.target.closest('[data-print-order-invoice]');
    const remove = event.target.closest('[data-delete-order]');
    const removePayment = event.target.closest('[data-delete-payment]');
    const markPaid = event.target.closest('[data-mark-payment-paid]');
    const transition = event.target.closest('[data-transition-order]');
    const removeReview = event.target.closest('[data-delete-review]');
    const orderFilter = event.target.closest('[data-order-filter]');
    const paymentFilter = event.target.closest('[data-payment-filter]');
    const categoryFilter = event.target.closest('[data-product-category]');
    const statAction = event.target.closest('[data-stat-action]');
    const customerWhatsApp = event.target.closest('[data-customer-whatsapp]');
    const invoiceWhatsApp = event.target.closest('[data-order-whatsapp]');
    const bulkStatus = event.target.closest('[data-bulk-order-status]');
    const bulkWhatsApp = event.target.closest('[data-bulk-whatsapp]');
    const clearSelection = event.target.closest('[data-clear-order-selection]');
    const reviewFilterButton = event.target.closest('[data-review-filter]');
    const reviewExpand = event.target.closest('[data-review-expand]');
    const reviewReplyToggle = event.target.closest('[data-review-reply-toggle]');
    const reviewReplyCancel = event.target.closest('[data-review-reply-cancel]');
    const reviewStatus = event.target.closest('[data-review-status]');
    if(orderDetail) renderOrderDetail(Number(orderDetail.dataset.orderDetail));
    if(invoice) openOrderInvoice(Number(invoice.dataset.openOrder || invoice.dataset.viewOrderInvoice));
    if(printInvoice) openOrderPrint(Number(printInvoice.dataset.printOrderInvoice));
    if(remove) deleteAdminOrder(Number(remove.dataset.deleteOrder));
    if(removePayment) deleteAdminPayment(Number(removePayment.dataset.deletePayment));
    if(markPaid) markPaymentAsPaid(Number(markPaid.dataset.markPaymentPaid));
    if(transition) transitionOrder(Number(transition.dataset.transitionOrder),transition.dataset.transitionStatus,true);
    if(removeReview) deleteAdminReview(removeReview.dataset.deleteReview);
    if(reviewFilterButton) setReviewFilter(reviewFilterButton.dataset.reviewFilter);
    if(reviewExpand){
      const id = reviewExpand.dataset.reviewExpand;
      if(expandedAdminReviewIds.has(id)) expandedAdminReviewIds.delete(id);
      else expandedAdminReviewIds.add(id);
      renderReviews();
    }
    if(reviewReplyToggle){
      const id = reviewReplyToggle.dataset.reviewReplyToggle;
      if(openAdminReviewReplyIds.has(id)) openAdminReviewReplyIds.delete(id);
      else openAdminReviewReplyIds.add(id);
      renderReviews();
    }
    if(reviewReplyCancel){
      openAdminReviewReplyIds.delete(reviewReplyCancel.dataset.reviewReplyCancel);
      renderReviews();
    }
    if(reviewStatus) updateAdminReviewStatus(reviewStatus.dataset.reviewId,reviewStatus.dataset.reviewStatus,reviewStatus);
    if(orderFilter) selectOrdersByStatus(orderFilter.dataset.orderFilter);
    if(paymentFilter){
      paymentStatusFilter = paymentFilter.dataset.paymentFilter;
      document.querySelectorAll('[data-payment-filter]').forEach(button =>
        button.classList.toggle('active',button === paymentFilter)
      );
      renderRecords();
    }
    if(categoryFilter){
      productCategoryFilter = categoryFilter.dataset.productCategory;
      renderProducts();
    }
    if(statAction){
      if(statAction.dataset.statAction === 'orders') { selectOrdersByStatus('all'); selectAdminTab('orders'); }
      if(statAction.dataset.statAction === 'pending') { selectOrdersByStatus('pending'); selectAdminTab('orders'); }
      if(statAction.dataset.statAction === 'revenue') openPayments();
    }
    if(customerWhatsApp) showAdminToast('WhatsApp message ready');
    if(invoiceWhatsApp) showAdminToast('Invoice WhatsApp message ready');
    if(bulkStatus) updateSelectedOrderStatuses(bulkStatus.dataset.bulkOrderStatus);
    if(bulkWhatsApp) sendSelectedInvoices();
    if(clearSelection){ selectedOrderIds.clear(); renderOrders(); }
  });
  document.addEventListener('change',event => {
    const orderStatus = event.target.closest('[data-order-status]');
    const paymentStatus = event.target.closest('[data-payment-status]');
    const orderSelection = event.target.closest('[data-order-select]');
    const selectAll = event.target.closest('#orderSelectAll');
    if(orderStatus) updateOrderStatus(orderStatus);
    if(paymentStatus) updatePaymentStatus(paymentStatus);
    if(orderSelection){
      if(orderSelection.checked) selectedOrderIds.add(orderSelection.dataset.orderSelect);
      else selectedOrderIds.delete(orderSelection.dataset.orderSelect);
      renderOrderSelection();
    }
    if(selectAll){
      document.querySelectorAll('#orderRows [data-order-select]').forEach(input => {
        input.checked = selectAll.checked;
        if(selectAll.checked) selectedOrderIds.add(input.dataset.orderSelect);
        else selectedOrderIds.delete(input.dataset.orderSelect);
      });
      renderOrderSelection();
    }
  });
  productForm.addEventListener('submit',saveAdminProduct);
  productForm.elements.price.addEventListener('input',updateProductDiscountPreview);
  productForm.elements.old_price.addEventListener('input',updateProductDiscountPreview);
  storefrontForm.addEventListener('submit',saveStorefrontSettings);
  storefrontForm.addEventListener('input',renderBannerPreview);
  storefrontForm.addEventListener('focusin',event => {
    const field = event.target.name;
    if(getBannerPreviewField(field)) setBannerPreviewEditing(field);
    else clearBannerPreviewEditing();
  });
  storefrontForm.addEventListener('focusout',clearBannerPreviewEditing);
  document.getElementById('storefrontBannerPreview').addEventListener('click',event => {
    const previewField = event.target.closest('[data-preview-field]');
    if(previewField) focusBannerPreviewField(previewField.dataset.previewField);
  });
  document.getElementById('storefrontBannerPreview').addEventListener('keydown',event => {
    const previewField = event.target.closest('[data-preview-field][role="button"]');
    if(previewField && (event.key === 'Enter' || event.key === ' ')){
      event.preventDefault();
      focusBannerPreviewField(previewField.dataset.previewField);
    }
  });
  window.addEventListener('resize',positionBannerPreviewLabel);
  document.getElementById('adminRoleUnlockForm').addEventListener('submit',unlockAdminRoles);
  document.getElementById('addAdminRoleForm').addEventListener('submit',addAdminRole);
  document.getElementById('lockAdminRoles').addEventListener('click',lockAdminRoles);
  document.getElementById('adminRoleRows').addEventListener('click',event => {
    const removeButton = event.target.closest('[data-remove-admin-role]');
    if(removeButton) removeAdminRole(removeButton.dataset.removeAdminRole);
  });
}

function setReviewFilter(filter){
  reviewFilter = filter;
  document.querySelectorAll('[data-review-filter]').forEach(button =>
    button.classList.toggle('active',button.dataset.reviewFilter === filter)
  );
  renderReviews();
}

async function saveStorefrontSettings(event){
  event.preventDefault();
  const button = storefrontForm.querySelector('button[type="submit"]');
  const message = document.getElementById('storefrontMessage');
  const settings = Object.fromEntries(Object.keys(DEFAULT_STOREFRONT_SETTINGS).map(key => [key,storefrontForm.elements[key].value.trim()]));
  button.disabled = true;
  message.textContent = 'Saving storefront settings…';
  try{
    const savedSettings = await dbAdminSaveStorefrontSettings(settings);
    Object.keys(DEFAULT_STOREFRONT_SETTINGS).forEach(key => { storefrontForm.elements[key].value = savedSettings[key]; });
    renderBannerPreview();
    message.textContent = 'Storefront settings saved.';
  }catch(error){
    console.error('Could not save homepage banner settings:',error);
    message.textContent = 'Could not save homepage banner settings: ' + error.message;
  }finally{ button.disabled = false; }
}

async function unlockAdminRoles(event){
  event.preventDefault();
  const passwordInput = document.getElementById('adminRolePassword');
  const message = document.getElementById('adminRoleUnlockMessage');
  const button = event.currentTarget.querySelector('button[type="submit"]');
  if(!isSuperAdmin()){
    message.textContent = 'Only the super admin can unlock this section.';
    return;
  }
  button.disabled = true;
  message.textContent = 'Verifying password…';
  try{
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email:supabaseUser.email,
      password:passwordInput.value
    });
    if(error) throw error;
    if(data.user?.id !== supabaseUser.id) throw new Error('The password did not verify for this super admin account.');
    await refreshAdminRoles();
    adminRolesUnlocked = true;
    document.getElementById('adminRoleLock').hidden = true;
    document.getElementById('adminRoleControls').hidden = false;
    passwordInput.value = '';
    message.textContent = '';
  }catch(error){
    console.error('Could not unlock admin role management:',error);
    message.textContent = error.message === 'Super admin access required.'
      ? 'Password was accepted, but Supabase needs the updated admin setup. Run sql/supabase-admin-setup.sql in the SQL Editor, reload, and try again.'
      : 'Could not unlock admin roles: ' + error.message;
  }finally{ button.disabled = false; }
}

function lockAdminRoles(){
  adminRolesUnlocked = false;
  document.getElementById('adminRoleLock').hidden = false;
  document.getElementById('adminRoleControls').hidden = true;
  document.getElementById('adminRolePassword').value = '';
  document.getElementById('adminRoleUnlockMessage').textContent = '';
  document.getElementById('adminRoleMessage').textContent = '';
}

async function refreshAdminRoles(){
  const roles = await dbSuperAdminGetRoles();
  const rows = document.getElementById('adminRoleRows');
  rows.innerHTML = roles.map(role => {
    const email = String(role.email || '');
    const isOwner = email.toLowerCase() === STORE_SUPER_ADMIN_EMAIL;
    return `<tr><td>${adminHtml(role.full_name || '—')}</td><td>${adminHtml(email)}</td><td>${isOwner
      ? '<span>Super admin</span>'
      : `<button class="danger-button" type="button" data-remove-admin-role="${adminHtml(email)}">Remove admin</button>`}</td></tr>`;
  }).join('') || '<tr><td colspan="3" class="table-empty">No admin accounts found.</td></tr>';
}

async function addAdminRole(event){
  event.preventDefault();
  const form = event.currentTarget;
  const input = form.elements.email;
  const button = form.querySelector('button[type="submit"]');
  const message = document.getElementById('adminRoleMessage');
  const email = input.value.trim().toLowerCase();
  if(!adminRolesUnlocked || !isSuperAdmin()) return;
  button.disabled = true;
  message.textContent = 'Adding admin…';
  try{
    await dbSuperAdminAddRole(email);
    input.value = '';
    await refreshAdminRoles();
    message.textContent = 'Admin role granted.';
  }catch(error){
    console.error('Could not add admin role:',error);
    message.textContent = 'Could not add admin role: ' + error.message;
  }finally{ button.disabled = false; }
}

async function removeAdminRole(email){
  if(!adminRolesUnlocked || !isSuperAdmin()) return;
  if(!confirm(`Remove the admin role from ${email}?`)) return;
  const message = document.getElementById('adminRoleMessage');
  message.textContent = 'Removing admin…';
  try{
    await dbSuperAdminRemoveRole(email);
    await refreshAdminRoles();
    message.textContent = 'Admin role removed.';
  }catch(error){
    console.error('Could not remove admin role:',error);
    message.textContent = 'Could not remove admin role: ' + error.message;
  }
}

async function saveReviewApprovalSetting(){
  const toggle = document.getElementById('reviewApprovalRequired');
  const requestedValue = toggle.checked;
  toggle.disabled = true;
  try{
    reviewApprovalRequired = await dbAdminSaveReviewApproval(requestedValue);
    toggle.checked = reviewApprovalRequired;
    showAdminToast(reviewApprovalRequired ? 'Review approval is required.' : 'Reviews will show immediately.');
  }catch(error){
    console.error('Could not save review approval setting:',error);
    toggle.checked = reviewApprovalRequired;
    showAdminToast('Could not save review setting: ' + error.message,'error');
  }finally{ toggle.disabled = false; }
}

async function updateAdminReviewStatus(reviewId,status,button){
  if(!['approved','hidden'].includes(status)) return;
  const review = adminReviews.find(item => String(item.id) === String(reviewId));
  if(!review) return;
  if(button) button.disabled = true;
  try{
    await dbAdminSetReviewStatus(reviewId,status);
    review.status = status;
    renderReviews();
    showAdminToast(status === 'approved' ? 'Review approved' : 'Review hidden');
  }catch(error){
    console.error('Could not update review status:',error);
    showAdminToast('Could not update review: ' + error.message,'error');
  }finally{
    if(button) button.disabled = false;
  }
}

async function saveAdminReviewReply(event,form){
  event.preventDefault();
  const reviewId = form.dataset.reviewReply;
  const reply = form.elements.reply.value.trim();
  if(!reply){
    showAdminToast('Write a reply before posting.','error');
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try{
    await dbAdminReplyToReview(reviewId,reply);
    const review = adminReviews.find(item => String(item.id) === String(reviewId));
    if(review) review.admin_reply = reply;
    openAdminReviewReplyIds.delete(String(reviewId));
    renderReviews();
    showAdminToast('Reply posted');
  }catch(error){
    console.error('Could not post review reply:',error);
    showAdminToast('Could not post reply: ' + error.message,'error');
  }finally{ button.disabled = false; }
}

async function deleteAdminReview(reviewId){
  if(!confirm('Delete this review?')) return;
  try{
    await dbAdminDeleteReview(reviewId);
    adminReviews = adminReviews.filter(review => String(review.id) !== String(reviewId));
    expandedAdminReviewIds.delete(String(reviewId));
    openAdminReviewReplyIds.delete(String(reviewId));
    renderReviews();
    showAdminToast('Review deleted');
  }catch(error){
    console.error('Could not delete review:',error);
    showAdminToast('Could not delete review: ' + error.message,'error');
  }
}

async function updateOrderStatus(select){
  const order = adminOrders.find(item => Number(item.id) === Number(select.dataset.orderStatus));
  const oldStatus = order?.status;
  select.disabled = true;
  try{
    await dbAdminSetOrderStatus(Number(select.dataset.orderStatus),select.value);
    if(order) order.status = select.value;
    if(order && select.value === 'delivered' && order.payment_method === 'Pay on Delivery'){
      adminPayments.filter(payment => Number(payment.order_id) === Number(order.id) && payment.payment_method === 'Pay on Delivery' && payment.status === 'pending')
        .forEach(payment => { payment.status = 'paid'; });
    }
    renderAdminDashboard();
    showAdminToast(`Order marked as ${orderStatusLabel(select.value)}`);
  }catch(error){
    console.error('Could not update order status:',error);
    select.value = oldStatus;
    if(adminStatus) adminStatus.textContent = 'Could not update order status: ' + error.message;
    showAdminToast('Could not update order: ' + error.message,'error');
  }finally{ select.disabled = false; }
}

function orderStatusMessage(order,status){
  const customerName = window.whatsappPlainText(order.customer_name || 'Customer');
  const orderNumber = window.whatsappPlainText(order.order_number);
  if(status === 'confirmed'){
    return `Hello ${customerName}, your SwiftBuy order ${orderNumber} is confirmed! Total: ${adminMoney(order.total)}. We will update you when it ships.`;
  }
  if(status === 'shipped') return `Hello ${customerName}, your SwiftBuy order ${orderNumber} is on its way!`;
  if(status === 'delivered') return `Hello ${customerName}, your SwiftBuy order ${orderNumber} has been delivered. Thank you for shopping with SwiftBuy!`;
  return '';
}

function orderStatusWhatsAppUrl(order,status){
  const message = orderStatusMessage(order,status);
  return message ? window.buildWhatsAppUrl(order.phone,message) : '';
}

async function transitionOrder(orderId,status,sendWhatsApp=false){
  const order = adminOrders.find(item => Number(item.id) === Number(orderId));
  if(!order) return;
  const currentStatus = normalizedOrderStatus(order.status);
  const allowed = status === 'confirmed' ? currentStatus === 'pending'
    : status === 'shipped' ? currentStatus === 'confirmed'
    : status === 'delivered' ? currentStatus === 'shipped'
    : false;
  if(!allowed){
    showAdminToast(`Order must be ${status === 'confirmed' ? 'Pending' : status === 'shipped' ? 'Confirmed' : 'Shipped'} first.`,'error');
    return;
  }
  const whatsappUrl = sendWhatsApp ? orderStatusWhatsAppUrl(order,status) : '';
  const whatsappWindow = whatsappUrl ? window.open('about:blank','_blank') : null;
  const whatsappBlocked = Boolean(whatsappUrl && !whatsappWindow);
  try{
    await dbAdminSetOrderStatus(Number(order.id),status);
    order.status = status;
    if(status === 'delivered' && order.payment_method === 'Pay on Delivery'){
      adminPayments.filter(payment => Number(payment.order_id) === Number(order.id) && payment.payment_method === 'Pay on Delivery' && payment.status === 'pending')
        .forEach(payment => { payment.status = 'paid'; });
    }
    if(whatsappWindow && whatsappUrl) whatsappWindow.location.href = whatsappUrl;
    renderAdminDashboard();
    showAdminToast(whatsappBlocked
      ? `Order marked as ${orderStatusLabel(status)}; WhatsApp was blocked. Use the invoice link to message the customer.`
      : `Order marked as ${orderStatusLabel(status)}`,whatsappBlocked ? 'error' : 'success');
  }catch(error){
    if(whatsappWindow) whatsappWindow.close();
    console.error('Could not transition order:',error);
    showAdminToast('Could not update order: ' + error.message,'error');
  }
}

async function updateSelectedOrderStatuses(status){
  const selected = [...selectedOrderIds].map(id => adminOrders.find(order => String(order.id) === id)).filter(Boolean);
  const expected = status === 'confirmed' ? 'pending' : status === 'shipped' ? 'confirmed' : 'shipped';
  const eligible = selected.filter(order => normalizedOrderStatus(order.status) === expected);
  if(!eligible.length){
    showAdminToast(`Select orders that are ${expected === 'pending' ? 'Pending' : orderStatusLabel(expected)}.`,'error');
    return;
  }
  try{
    for(const order of eligible){
      await dbAdminSetOrderStatus(Number(order.id),status);
      order.status = status;
      if(status === 'delivered' && order.payment_method === 'Pay on Delivery'){
        adminPayments.filter(payment => Number(payment.order_id) === Number(order.id) && payment.payment_method === 'Pay on Delivery' && payment.status === 'pending')
          .forEach(payment => { payment.status = 'paid'; });
      }
    }
    const skipped = selected.length - eligible.length;
    selectedOrderIds.clear();
    renderAdminDashboard();
    showAdminToast(`${eligible.length} order${eligible.length === 1 ? '' : 's'} marked as ${orderStatusLabel(status)}${skipped ? `; ${skipped} skipped` : ''}`);
  }catch(error){
    console.error('Could not update selected orders:',error);
    selectedOrderIds.clear();
    await loadAdminData();
    showAdminToast('Some selected orders could not be updated: ' + error.message,'error');
  }
}

function sendSelectedInvoices(){
  const orders = [...selectedOrderIds].map(id => adminOrders.find(order => String(order.id) === id)).filter(Boolean);
  const ordersWithPhones = orders.filter(order => order.phone);
  if(!ordersWithPhones.length){
    showAdminToast('Select orders with a customer phone number first.','error');
    return;
  }
  let messageCount = 0;
  ordersWithPhones.forEach(order => {
    const invoiceUrl = window.buildOrderInvoiceUrl(order);
    const message = window.buildInvoiceWhatsAppMessage(order,itemsForOrder(order.id),invoiceUrl,adminMoney);
    const url = window.buildWhatsAppUrl(order.phone,message);
    if(url){
      window.open(url,'_blank','noopener,noreferrer');
      messageCount++;
    }
  });
  showAdminToast(`${messageCount} WhatsApp invoice message${messageCount === 1 ? '' : 's'} ready`);
}

async function markPaymentAsPaid(paymentId){
  try{
    const orderStatus = await dbAdminMarkPaymentPaid(paymentId);
    const payment = adminPayments.find(item => Number(item.id) === Number(paymentId));
    if(payment) payment.status = 'paid';
    const order = payment && adminOrders.find(item => Number(item.id) === Number(payment.order_id));
    if(order && orderStatus) order.status = orderStatus;
    renderAdminDashboard();
    showAdminToast(`Payment marked as Paid - Order ${orderStatusLabel(orderStatus || order?.status || 'confirmed')}`);
  }catch(error){
    console.error('Could not mark payment as paid:',error);
    showAdminToast('Could not mark payment as Paid: ' + error.message,'error');
  }
}

async function updatePaymentStatus(select){
  const oldStatus = adminPayments.find(payment => Number(payment.id) === Number(select.dataset.paymentStatus))?.status;
  select.disabled = true;
  try{
    await dbAdminSetPaymentStatus(Number(select.dataset.paymentStatus),select.value);
    const payment = adminPayments.find(row => Number(row.id) === Number(select.dataset.paymentStatus));
    if(payment) payment.status = select.value;
    renderAdminDashboard();
    showAdminToast(`Payment marked as ${select.value[0].toUpperCase()+select.value.slice(1)}`);
  }catch(error){
    console.error('Could not update payment status:',error);
    select.value = oldStatus;
    if(adminStatus) adminStatus.textContent = 'Could not update payment status: ' + error.message;
    showAdminToast('Could not update payment: ' + error.message,'error');
  }finally{ select.disabled = false; }
}

async function saveAdminProduct(event){
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const message = document.getElementById('productMessage');
  button.disabled = true;
  message.textContent = 'Saving product…';
  try{
    let imageUrl = form.elements.image_url.value.trim();
    const file = form.elements.image_file.files[0];
    if(file) imageUrl = await dbUploadProductImage(file);
    if(!imageUrl) throw new Error('Provide an image URL or upload an image.');
    const product = {
      name:form.elements.name.value.trim(),
      description:form.elements.description.value.trim(),
      category:form.elements.category.value,
      price:Number(form.elements.price.value),
      old_price:form.elements.old_price.value ? Number(form.elements.old_price.value) : null,
      stock:Number(form.elements.stock.value),
      colors:form.elements.colors.value.split(',').map(value=>value.trim()).filter(Boolean),
      sizes:form.elements.sizes.value.split(',').map(value=>value.trim()).filter(Boolean),
      image_url:imageUrl,
      is_active:form.elements.is_active.checked
    };
    const productId = form.elements.id.value;
    if(productId) await dbUpdateProduct(Number(productId),product);
    else await dbCreateProduct(product);
    await loadAdminData();
    closeProductForm();
    if(adminStatus) adminStatus.textContent = productId ? 'Product updated.' : 'Product added.';
  }catch(error){
    console.error('Could not save product:',error);
    message.textContent = 'Could not save product: ' + error.message;
  }finally{ button.disabled = false; }
}

async function deleteAdminProduct(id){
  if(!confirm('Delete this product?')) return;
  try{
    await dbDeleteProduct(id);
    await loadAdminData();
    if(adminStatus) adminStatus.textContent = 'Product deleted.';
  }catch(error){
    console.error('Could not delete product:',error);
    if(adminStatus) adminStatus.textContent = 'Could not delete product: ' + error.message;
  }
}
async function deleteAdminOrder(id){
  if(!confirm('Delete this order, invoice, and payment record?')) return;
  try{
    await dbAdminDeleteOrder(id);
    await loadAdminData();
    if(adminStatus) adminStatus.textContent = 'Order deleted.';
    showAdminToast('Order deleted.');
  }catch(error){
    console.error('Could not delete order:',error);
    if(adminStatus) adminStatus.textContent = 'Could not delete order: ' + error.message;
    showAdminToast('Could not delete order: ' + error.message,'error');
  }
}
async function saveAdminCustomer(event){
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.getElementById('customerEditMessage');
  const button = form.querySelector('button[type="submit"]');
  if(!/^\+[1-9]\d{7,14}$/.test(form.elements.phone.value.trim())){
    message.textContent = 'Enter a valid phone number with country code.';
    return;
  }
  button.disabled = true;
  message.textContent = 'Saving customer…';
  try{
    const id = form.dataset.customerId;
    await dbAdminUpdateCustomer(id,{
      full_name:form.elements.full_name.value.trim(),
      phone:form.elements.phone.value.trim(),
      address:form.elements.address.value.trim(),
      city:form.elements.city.value.trim()
    });
    const customer = adminCustomers.find(row => row.id === id);
    if(customer) Object.assign(customer,{
      full_name:form.elements.full_name.value.trim(),
      phone:form.elements.phone.value.trim(),
      address:form.elements.address.value.trim(),
      city:form.elements.city.value.trim()
    });
    renderCustomers();
    renderCustomerDetail(id);
    if(adminStatus) adminStatus.textContent = 'Customer profile updated.';
    showAdminToast('Customer profile saved.');
  }catch(error){
    console.error('Could not update customer profile:',error);
    message.textContent = 'Could not save customer: ' + error.message;
    button.disabled = false;
  }
}
async function deleteAdminPayment(id){
  if(!confirm('Delete this payment record?')) return;
  try{
    await dbAdminDeletePayment(id);
    await loadAdminData();
    if(adminStatus) adminStatus.textContent = 'Payment record deleted.';
    showAdminToast('Payment record deleted.');
  }catch(error){
    console.error('Could not delete payment record:',error);
    if(adminStatus) adminStatus.textContent = 'Could not delete payment: ' + error.message;
    showAdminToast('Could not delete payment: ' + error.message,'error');
  }
}
async function deleteAdminCustomer(id){
  if(!confirm('Delete this customer account? Their cart and profile will be removed; order and invoice history will be retained.')) return;
  try{
    await dbAdminDeleteCustomer(id);
    await loadAdminData();
    closeAdminModal();
    if(adminStatus) adminStatus.textContent = 'Customer account deleted. Historical orders and invoices were retained.';
    showAdminToast('Customer account deleted.');
  }catch(error){
    console.error('Could not delete customer:',error);
    if(adminStatus) adminStatus.textContent = 'Could not delete customer: ' + error.message;
    showAdminToast('Could not delete customer: ' + error.message,'error');
  }
}
async function adminSignOut(){
  try{
    const { error } = await supabaseClient.auth.signOut();
    if(error) throw error;
    supabaseUser = null;
    isStoreAdmin = false;
    location.replace('index.html');
  }catch(error){
    console.error('Could not sign out:',error);
    if(adminStatus) adminStatus.textContent = 'Could not sign out: ' + error.message;
  }
}

initializeAdminPage();
