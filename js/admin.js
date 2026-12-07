let adminCustomers = [];
let adminOrders = [];
let adminOrderItems = [];
let adminProducts = [];
let adminPayments = [];
let adminReviews = [];
let adminReviewsError = null;

const adminStatus = document.getElementById('adminStatus');
const productForm = document.getElementById('productForm');
const storefrontForm = document.getElementById('storefrontForm');
const adminMoney = amount => '$' + Number(amount || 0).toFixed(2);
const adminHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));
const orderStatuses = ['pending','processing','shipped','delivered','cancelled'];
const paymentStatuses = ['pending','paid','failed'];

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
  }catch(error){
    console.error('Could not load homepage banner settings:',error);
    Object.keys(DEFAULT_STOREFRONT_SETTINGS).forEach(key => { storefrontForm.elements[key].value = DEFAULT_STOREFRONT_SETTINGS[key]; });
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
  document.getElementById('statCustomers').textContent = adminCustomers.length;
  document.getElementById('statOrders').textContent = adminOrders.length;
  document.getElementById('statRevenue').textContent = adminMoney(revenue);
  document.getElementById('statProducts').textContent = adminProducts.length;
  document.getElementById('statPending').textContent = adminOrders.filter(order => order.status === 'pending').length;
  renderCustomers();
  renderOrders();
  renderProducts();
  renderReviews();
  renderRecords();
}

function customerOrderTotals(userId){
  const orders = adminOrders.filter(order => order.user_id === userId);
  return {
    count:orders.length,
    spent:orders.filter(order => adminPayments.some(payment =>
      Number(payment.order_id) === Number(order.id) && payment.status === 'paid'
    )).reduce((sum,order) => sum + Number(order.total),0)
  };
}

function renderCustomers(){
  const query = document.getElementById('customerSearch').value.trim().toLowerCase();
  const customers = adminCustomers.filter(customer =>
    [customer.full_name,customer.email,customer.phone].some(value => String(value || '').toLowerCase().includes(query))
  );
  document.getElementById('customerRows').innerHTML = customers.map(customer => {
    const totals = customerOrderTotals(customer.id);
    return `<tr class="customer-row" data-customer="${adminHtml(customer.id)}" tabindex="0">
      <td><button class="table-link">${adminHtml(customer.full_name || 'Customer')}</button></td>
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
  const detail = document.getElementById('customerDetail');
  detail.hidden = false;
  detail.innerHTML = `<div class="admin-panel-heading"><h3>${adminHtml(customer.full_name || 'Customer')} — Customer profile</h3><button class="secondary-button" onclick="document.getElementById('customerDetail').hidden=true">Close</button></div>
    <p>Email: ${adminHtml(customer.email)}</p>
    <form class="customer-edit-form" id="customerEditForm" data-customer-id="${adminHtml(customer.id)}">
      <label>Full name<input name="full_name" value="${adminHtml(customer.full_name)}" maxlength="120" required></label>
      <label>Phone<input name="phone" type="tel" value="${adminHtml(customer.phone)}" pattern="\\+[1-9][0-9]{7,14}" required></label>
      <label>Address<input name="address" value="${adminHtml(customer.address)}" maxlength="250"></label>
      <label>City<input name="city" value="${adminHtml(customer.city)}" maxlength="100"></label>
      <button class="checkout-button" type="submit">Save customer</button><span class="form-message" id="customerEditMessage" role="status"></span>
    </form>
    ${orders.length ? `<div class="table-scroll"><table><thead><tr><th>Order</th><th>Total</th><th>Status</th><th>Date</th><th></th></tr></thead><tbody>${orders.map(order => `<tr><td>${adminHtml(order.order_number)}</td><td>${adminMoney(order.total)}</td><td>${adminHtml(order.status)}</td><td>${new Date(order.created_at).toLocaleDateString()}</td><td><button class="secondary-button" data-open-order="${Number(order.id)}">View invoice</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No orders yet.</p>'}`;
}

function itemsForOrder(orderId){
  return adminOrderItems.filter(item => Number(item.order_id) === Number(orderId));
}

function orderCustomer(order){
  return adminCustomers.find(customer => customer.id === order.user_id);
}

function renderOrders(){
  const query = document.getElementById('orderSearch').value.trim().toLowerCase();
  const from = document.getElementById('orderFrom').value;
  const to = document.getElementById('orderTo').value;
  const orders = adminOrders.filter(order => {
    const customer = orderCustomer(order);
    const haystack = [order.order_number,order.customer_name,order.phone,customer?.email]
      .join(' ').toLowerCase();
    const date = String(order.created_at || '').slice(0,10);
    return (!query || haystack.includes(query)) && (!from || date >= from) && (!to || date <= to);
  });
  document.getElementById('orderRows').innerHTML = orders.map(order => {
    const items = itemsForOrder(order.id);
    const statusChoices = [...new Set([order.status,...orderStatuses])];
    const invoiceUrl = `${window.location.origin}/invoice?order_id=${Number(order.id)}`;
    const whatsappMessage = window.buildInvoiceWhatsAppMessage(order,items,invoiceUrl,adminMoney);
    const whatsappUrl = window.buildWhatsAppUrl(order.phone,whatsappMessage);
    return `<tr><td>${adminHtml(order.order_number)}</td><td>${adminHtml(order.customer_name)}</td><td>${adminHtml(order.phone)}</td>
      <td>${items.map(item => `${adminHtml(item.product_name)} × ${Number(item.qty)}`).join(', ')}</td><td>${adminMoney(order.total)}</td>
      <td><select class="status-select" data-order-status="${Number(order.id)}" aria-label="Order status">${statusChoices.map(status => `<option value="${adminHtml(status)}" ${status === order.status ? 'selected' : ''}>${adminHtml(status[0].toUpperCase()+status.slice(1))}</option>`).join('')}</select></td>
      <td>${new Date(order.created_at).toLocaleDateString()}</td><td class="table-actions"><button class="secondary-button" data-open-order="${Number(order.id)}">Invoice</button>${whatsappUrl ? `<a class="secondary-button" href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">Send Invoice via WhatsApp</a>` : '<span class="muted">No customer phone</span>'}<button class="danger-button" data-delete-order="${Number(order.id)}">Delete</button></td></tr>`;
  }).join('') || '<tr><td colspan="8" class="table-empty">No orders found.</td></tr>';
}

function renderProducts(){
  const filter = document.getElementById('productCategoryFilter');
  const selectedCategory = filter.value;
  const categories = [...new Set(adminProducts.map(product => product.category).filter(Boolean))]
    .sort((a,b) => a.localeCompare(b));
  filter.innerHTML = `<option value="">All categories (${adminProducts.length})</option>${categories.map(category => {
    const count = adminProducts.filter(product => product.category === category).length;
    return `<option value="${adminHtml(category)}">${adminHtml(category)} (${count})</option>`;
  }).join('')}`;
  filter.value = categories.includes(selectedCategory) ? selectedCategory : '';
  const visibleProducts = adminProducts.filter(product => !filter.value || product.category === filter.value);
  document.getElementById('productRows').innerHTML = visibleProducts.map(product => `<tr>
    <td><img class="admin-product-image" src="${adminHtml(product.image_url || '')}" alt="" loading="lazy"></td>
    <td>${adminHtml(product.name)}<small>${adminHtml((product.colors||[]).join(', '))}${product.sizes?.length ? ' · '+adminHtml(product.sizes.join(', ')) : ''}</small></td>
    <td>${adminHtml(product.category)}</td><td>${adminMoney(product.price)}</td><td>${Number(product.stock)}</td>
    <td>${product.is_active ? 'Published' : 'Draft'}</td>
    <td class="table-actions"><button class="secondary-button" data-edit-product="${Number(product.id)}">Edit</button><button class="danger-button" data-delete-product="${Number(product.id)}">Delete</button></td>
  </tr>`).join('') || `<tr><td colspan="7" class="table-empty">${filter.value ? 'No products in this category.' : 'No products available.'}</td></tr>`;
}

function renderReviews(){
  const rows = document.getElementById('reviewRows');
  if(adminReviewsError){
    rows.innerHTML = `<tr><td colspan="6" class="table-empty">Could not load reviews: ${adminHtml(adminReviewsError.message)}. Run sql/supabase-schema.sql and sql/supabase-admin-setup.sql in Supabase.</td></tr>`;
    return;
  }
  rows.innerHTML = adminReviews.map(review => {
    const product = adminProducts.find(item => String(item.id) === String(review.product_id));
    const rating = Math.max(0,Math.min(5,Number(review.rating) || 0));
    return `<tr><td>${adminHtml(product?.name || `Product ${review.product_id}`)}</td>
      <td>${adminHtml(review.user_name || 'SwiftBuy customer')}</td>
      <td><span class="review-stars" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}${'☆'.repeat(5-rating)}</span></td>
      <td class="review-table-comment">${adminHtml(review.comment || '')}</td>
      <td>${new Date(review.created_at).toLocaleDateString()}</td>
      <td><button class="danger-button" data-delete-review="${adminHtml(review.id)}">Delete</button></td></tr>`;
  }).join('') || '<tr><td colspan="6" class="table-empty">No reviews found.</td></tr>';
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
    return (!query || [order?.order_number,order?.customer_name,payment.payment_method,payment.status].join(' ').toLowerCase().includes(query)) &&
      recordDateMatches(payment.created_at,from,to);
  });
  document.getElementById('paymentRows').innerHTML = payments.map(payment => {
    const order = adminOrders.find(row => Number(row.id) === Number(payment.order_id));
    return `<tr><td>${adminHtml(order?.order_number)}</td><td>${adminHtml(order?.customer_name)}</td>
      <td>${adminHtml(payment.payment_method)}</td><td>${adminMoney(payment.amount)}</td>
      <td><select class="status-select" data-payment-status="${Number(payment.id)}">${paymentStatuses.map(status => `<option value="${status}" ${status===payment.status?'selected':''}>${status[0].toUpperCase()+status.slice(1)}</option>`).join('')}</select></td>
      <td>${new Date(payment.created_at).toLocaleDateString()}</td>
      <td><button class="danger-button" data-delete-payment="${Number(payment.id)}">Delete</button></td></tr>`;
  }).join('') || '<tr><td colspan="7" class="table-empty">No payments found.</td></tr>';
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

function renderOrderInvoice(order){
  const items = itemsForOrder(order.id);
  return `<div class="admin-invoice"><p class="eyebrow">INVOICE</p><h2>${adminHtml(order.invoice_number || order.order_number)}</h2>
    <p><b>Order:</b> ${adminHtml(order.order_number)} · <b>Date:</b> ${new Date(order.created_at).toLocaleString()}</p>
    <p><b>${adminHtml(order.customer_name)}</b><br>${adminHtml(order.email)}<br>${adminHtml(order.phone)}<br>${adminHtml(order.address)}${order.city ? ', '+adminHtml(order.city) : ''}</p>
    <div class="table-scroll"><table><thead><tr><th>Product</th><th>Quantity</th><th>Unit price</th><th>Total</th></tr></thead>
      <tbody>${items.map(item => `<tr><td>${adminHtml(item.product_name)}</td><td>${Number(item.qty)}</td><td>${adminMoney(item.unit_price)}</td><td>${adminMoney(item.unit_price*item.qty)}</td></tr>`).join('')}</tbody></table></div>
    <div class="invoice-totals"><p>Subtotal <b>${adminMoney(order.subtotal)}</b></p><p>Discount <b>-${adminMoney(order.discount)}</b></p><p>Delivery <b>${adminMoney(order.shipping)}</b></p><h3>Total <span>${adminMoney(order.total)}</span></h3></div>
    <p>Payment method: <b>${adminHtml(order.payment_method)}</b> · Status: <b>${adminHtml(order.status)}</b></p>
  </div>`;
}

function openOrderInvoice(orderId){
  if(!Number.isSafeInteger(Number(orderId)) || Number(orderId) < 1) return;
  window.open(`invoice.html?order_id=${Number(orderId)}`, '_blank', 'noopener,noreferrer');
}
function closeAdminModal(){ document.getElementById('adminModal').classList.remove('show'); }

function selectAdminTab(name){
  document.querySelectorAll('.admin-tab').forEach(button => button.classList.toggle('active',button.dataset.tab===name));
  document.querySelectorAll('.admin-view').forEach(view => view.classList.toggle('active',view.id===`${name}View`));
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
  document.getElementById('productCategoryFilter').addEventListener('change',renderProducts);
  ['orderSearch','orderFrom','orderTo'].forEach(id => document.getElementById(id).addEventListener('input',renderOrders));
  ['recordSearch','recordFrom','recordTo'].forEach(id => document.getElementById(id).addEventListener('input',renderRecords));

  document.getElementById('customerRows').addEventListener('click',event => {
    const remove = event.target.closest('[data-delete-customer]');
    const row = event.target.closest('[data-customer]');
    if(remove){
      event.stopPropagation();
      deleteAdminCustomer(remove.dataset.deleteCustomer);
      return;
    }
    if(row) renderCustomerDetail(row.dataset.customer);
  });
  document.getElementById('customerRows').addEventListener('keydown',event => {
    if(event.key === 'Enter' && event.target.matches('[data-customer]')) renderCustomerDetail(event.target.dataset.customer);
  });
  document.getElementById('customerDetail').addEventListener('submit',event => {
    if(event.target.id === 'customerEditForm') saveAdminCustomer(event);
  });
  document.getElementById('productRows').addEventListener('click',event => {
    const edit = event.target.closest('[data-edit-product]');
    const remove = event.target.closest('[data-delete-product]');
    if(edit) openProductForm(adminProducts.find(product => Number(product.id) === Number(edit.dataset.editProduct)));
    if(remove) deleteAdminProduct(Number(remove.dataset.deleteProduct));
  });
  document.addEventListener('click',event => {
    const invoice = event.target.closest('[data-open-order]');
    const remove = event.target.closest('[data-delete-order]');
    const removePayment = event.target.closest('[data-delete-payment]');
    const removeReview = event.target.closest('[data-delete-review]');
    if(invoice) openOrderInvoice(Number(invoice.dataset.openOrder));
    if(remove) deleteAdminOrder(Number(remove.dataset.deleteOrder));
    if(removePayment) deleteAdminPayment(Number(removePayment.dataset.deletePayment));
    if(removeReview) deleteAdminReview(removeReview.dataset.deleteReview);
  });
  document.addEventListener('change',event => {
    const orderStatus = event.target.closest('[data-order-status]');
    const paymentStatus = event.target.closest('[data-payment-status]');
    if(orderStatus) updateOrderStatus(orderStatus);
    if(paymentStatus) updatePaymentStatus(paymentStatus);
  });
  productForm.addEventListener('submit',saveAdminProduct);
  productForm.elements.price.addEventListener('input',updateProductDiscountPreview);
  productForm.elements.old_price.addEventListener('input',updateProductDiscountPreview);
  storefrontForm.addEventListener('submit',saveStorefrontSettings);
}

async function saveStorefrontSettings(event){
  event.preventDefault();
  const button = storefrontForm.querySelector('button[type="submit"]');
  const message = document.getElementById('storefrontMessage');
  const settings = Object.fromEntries(Object.keys(DEFAULT_STOREFRONT_SETTINGS).map(key => [key,storefrontForm.elements[key].value.trim()]));
  button.disabled = true;
  message.textContent = 'Saving homepage banner…';
  try{
    const savedSettings = await dbAdminSaveStorefrontSettings(settings);
    Object.keys(DEFAULT_STOREFRONT_SETTINGS).forEach(key => { storefrontForm.elements[key].value = savedSettings[key]; });
    message.textContent = 'Homepage banner saved.';
  }catch(error){
    console.error('Could not save homepage banner settings:',error);
    message.textContent = 'Could not save homepage banner settings: ' + error.message;
  }finally{ button.disabled = false; }
}

async function updateOrderStatus(select){
  const oldStatus = adminOrders.find(order => Number(order.id) === Number(select.dataset.orderStatus))?.status;
  select.disabled = true;
  try{
    await dbAdminSetOrderStatus(Number(select.dataset.orderStatus),select.value);
    const order = adminOrders.find(row => Number(row.id) === Number(select.dataset.orderStatus));
    if(order) order.status = select.value;
    renderAdminDashboard();
  }catch(error){
    console.error('Could not update order status:',error);
    select.value = oldStatus;
    if(adminStatus) adminStatus.textContent = 'Could not update order status: ' + error.message;
  }finally{ select.disabled = false; }
}
async function updatePaymentStatus(select){
  const oldStatus = adminPayments.find(payment => Number(payment.id) === Number(select.dataset.paymentStatus))?.status;
  select.disabled = true;
  try{
    await dbAdminSetPaymentStatus(Number(select.dataset.paymentStatus),select.value);
    const payment = adminPayments.find(row => Number(row.id) === Number(select.dataset.paymentStatus));
    if(payment) payment.status = select.value;
    renderAdminDashboard();
  }catch(error){
    console.error('Could not update payment status:',error);
    select.value = oldStatus;
    if(adminStatus) adminStatus.textContent = 'Could not update payment status: ' + error.message;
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
  }catch(error){
    console.error('Could not delete order:',error);
    if(adminStatus) adminStatus.textContent = 'Could not delete order: ' + error.message;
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
  }catch(error){
    console.error('Could not delete payment record:',error);
    if(adminStatus) adminStatus.textContent = 'Could not delete payment: ' + error.message;
  }
}
async function deleteAdminCustomer(id){
  if(!confirm('Delete this customer account? Their cart and profile will be removed; order and invoice history will be retained.')) return;
  try{
    await dbAdminDeleteCustomer(id);
    await loadAdminData();
    document.getElementById('customerDetail').hidden = true;
    if(adminStatus) adminStatus.textContent = 'Customer account deleted. Historical orders and invoices were retained.';
  }catch(error){
    console.error('Could not delete customer:',error);
    if(adminStatus) adminStatus.textContent = 'Could not delete customer: ' + error.message;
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
