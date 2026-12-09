const STORE_CONTACT = Object.freeze({
  whatsapp: '263789708239',
  email: 'tadiwachirinda2@gmail.com',
  address: 'Harare, Zimbabwe'
});
const invoiceState = document.getElementById('invoiceState');
const invoiceView = document.getElementById('invoiceView');

const invoiceEscape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));
const invoiceMoney = value => '$' + Number(value || 0).toFixed(2);
const invoiceDate = value => new Date(value).toLocaleDateString(undefined, {
  year:'numeric', month:'long', day:'numeric'
});
const invoiceShortDate = value => value ? new Date(value).toLocaleDateString('en-GB', {
  day:'2-digit', month:'short', year:'numeric'
}) : '';
const statusClass = value => String(value || 'pending').toLowerCase().replace(/[^a-z0-9-]/g, '');
const statusLabel = value => String(value || 'pending').replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase());
function setInvoiceState(message, type=''){
  invoiceState.className = `invoice-state${type ? ' ' + type : ''}`;
  invoiceState.textContent = message;
  invoiceState.hidden = false;
  invoiceView.hidden = true;
}

function invoiceNotFound(){
  invoiceState.className = 'invoice-state error';
  invoiceState.innerHTML = 'Order not found.<br><a href="index.html">Return to SwiftBuy</a>';
  invoiceState.hidden = false;
  invoiceView.hidden = true;
}

function signInRequired(){
  invoiceState.className = 'invoice-state error';
  invoiceState.innerHTML = 'Sign in to view this invoice.<br><a href="login.html">Sign in to SwiftBuy</a>';
  invoiceState.hidden = false;
  invoiceView.hidden = true;
}

function invoiceMarkup(order, items, payments, isAdmin, statusHistory, adminWhatsappNumber){
  const storeWhatsapp = adminWhatsappNumber || window.SWIFTBUY_CONFIG?.whatsapp || STORE_CONTACT.whatsapp;
  const total = Math.max(0, Number(order.total) || 0);
  const subtotal = Math.max(0, Number(order.subtotal) || 0);
  const shipping = Math.max(0, Number(order.shipping) || 0);
  const discount = Math.max(0, Number(order.discount) || 0);
  const creditDue = Math.max(0, Number(order.credit_due) || 0);
  const amountPaid = payments
    .filter(payment => payment.status === 'paid')
    .reduce((sum, payment) => sum + Math.max(0, Number(payment.amount) || 0), 0);
  const balanceDue = Math.max(0, total - amountPaid);
  const paymentStatus = balanceDue < 0.005 ? 'paid' : 'unpaid';
  const invoiceNumber = order.invoice_number || order.order_number;
  const orderStatus = statusClass(order.status);
  const invoiceUrl = window.buildOrderInvoiceUrl(order);
  const adminMessage = `Hi SwiftBuy, please resend my invoice. Order: ${order.order_number}, Invoice: ${invoiceNumber}, Total: ${invoiceMoney(total)}, Date: ${invoiceShortDate(order.created_at)}. Link: ${invoiceUrl}`;
  const customerMessage = `Hi ${order.customer_name || 'Customer'}, here is your SwiftBuy invoice ${invoiceNumber} for order ${order.order_number}, total ${invoiceMoney(total)}. View or download your PDF invoice: ${invoiceUrl}`;
  const adminWhatsappUrl = window.buildWhatsAppUrl(storeWhatsapp,adminMessage);
  const customerWhatsappUrl = window.buildWhatsAppUrl(order.phone,customerMessage);
  const timeline = [
    {status:'pending',label:'Ordered',date:order.created_at},
    {status:'confirmed',label:'Confirmed'},
    {status:'shipped',label:'Shipped'},
    {status:'delivered',label:'Delivered'}
  ];
  const rawStatus = String(order.status || 'pending').toLowerCase();
  const currentStatus = ['processing','paid'].includes(rawStatus) ? 'confirmed' : rawStatus;
  const currentIndex = timeline.findIndex(step => step.status === currentStatus);
  const cancelledEvent = (statusHistory || []).find(entry => entry.status === 'cancelled');
  const timelineMarkup = timeline.map((step,index) => {
    const event = (statusHistory || []).find(entry => entry.status === step.status ||
      (step.status === 'confirmed' && ['processing','paid'].includes(entry.status)));
    const date = event?.changed_at || step.date;
    const complete = currentStatus === 'cancelled' ? index === 0 : index <= Math.max(currentIndex,0);
    return `<li class="timeline-step${complete ? ' complete' : ''}${step.status === currentStatus ? ' current' : ''}"><span class="timeline-marker" aria-hidden="true"></span><span><b>${step.label}</b>${date ? `<small>${invoiceEscape(invoiceShortDate(date))}</small>` : ''}</span></li>`;
  }).join('');
  const ecocashReference = payments.find(payment =>
    String(payment.payment_method || '').toLowerCase().includes('ecocash') && payment.reference
  )?.reference;
  const itemsMarkup = items.map(item => {
    const quantity = Number(item.qty) || 0;
    const price = Number(item.unit_price) || 0;
    return `<tr><td>${invoiceEscape(item.product_name)}</td><td>${quantity}</td><td>${invoiceMoney(price)}</td><td>${invoiceMoney(price * quantity)}</td></tr>`;
  }).join('');

  return `<section class="invoice-document" id="invoiceDocument">
    <header class="invoice-header">
      <div class="brand-block">
        <div class="brand-name"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L22 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg></span>SwiftBuy</div>
        <div class="brand-details">
          <a href="${window.buildWhatsAppUrl(storeWhatsapp,`Hello SwiftBuy, I have a question about my invoice ${invoiceNumber}.`)}" target="_blank" rel="noopener noreferrer">WhatsApp: +${invoiceEscape(storeWhatsapp)}</a>
          <a href="mailto:${invoiceEscape(STORE_CONTACT.email)}">${invoiceEscape(STORE_CONTACT.email)}</a>
          <span>${invoiceEscape(STORE_CONTACT.address)}</span>
        </div>
      </div>
      <div class="invoice-heading">
        <h1>INVOICE</h1>
        <div class="invoice-meta">
          <span><b>Invoice Number:</b> ${invoiceEscape(invoiceNumber)}</span>
          <span><b>Order Number:</b> ${invoiceEscape(order.order_number)}</span>
          <span><b>Invoice Date:</b> ${invoiceEscape(invoiceDate(order.created_at))}</span>
        </div>
      </div>
    </header>

    <section class="address-grid" aria-label="Invoice addresses">
      <div class="address-card">
        <h2>Billed To</h2>
        <p><strong>${invoiceEscape(order.customer_name)}</strong><br>${invoiceEscape(order.email)}<br>${invoiceEscape(order.phone || '—')}</p>
      </div>
      <div class="address-card">
        <h2>Ship To</h2>
        <p><strong>${invoiceEscape(order.customer_name)}</strong><br>${invoiceEscape(order.address)}<br>${invoiceEscape(order.city || '—')}</p>
      </div>
    </section>

    <div class="invoice-table-wrap">
      <table class="invoice-table">
        <thead><tr><th>Product</th><th>Quantity</th><th>Price</th><th>Total</th></tr></thead>
        <tbody>${itemsMarkup || '<tr><td colspan="4">No items found for this order.</td></tr>'}</tbody>
      </table>
    </div>

    <section class="invoice-bottom">
      <div class="status-panel">
        <div class="status-line"><span>Payment Method</span><span>${invoiceEscape(order.payment_method || '—')} <b class="badge badge-${paymentStatus}">${paymentStatus.toUpperCase()}</b></span></div>
        ${ecocashReference ? `<div class="status-line"><span>Ecocash code</span><b>${invoiceEscape(ecocashReference)}</b></div>` : ''}
        <div class="status-line"><span>Order Status</span><b class="badge badge-${orderStatus}">${invoiceEscape(statusLabel(order.status))}</b></div>
      </div>
      <div class="totals-box" aria-label="Invoice totals">
        <div class="total-row"><span>Subtotal</span><strong>${invoiceMoney(subtotal)}</strong></div>
        ${shipping > 0 ? `<div class="total-row"><span>Delivery</span><strong>${invoiceMoney(shipping)}</strong></div>` : ''}
        ${discount > 0 ? `<div class="total-row"><span>Discount</span><strong>-${invoiceMoney(discount)}</strong></div>` : ''}
        <div class="total-row"><span>VAT</span><strong>VAT Included</strong></div>
        <div class="total-row total"><span>Total</span><strong>${invoiceMoney(total)}</strong></div>
        <div class="total-row"><span>Amount Paid</span><strong>${invoiceMoney(amountPaid)}</strong></div>
        ${creditDue > 0 ? `<div class="total-row"><span>Credit / Refund Review</span><strong>${invoiceMoney(creditDue)}</strong></div>` : ''}
        <div class="total-row balance"><span>Balance Due</span><strong>${invoiceMoney(balanceDue)}</strong></div>
      </div>
    </section>

    <section class="order-timeline" id="order-details" aria-label="Order status timeline">
      <h2>Order status</h2>
      <ol>${timelineMarkup}</ol>
      ${currentStatus === 'cancelled' ? `<p class="timeline-cancelled">Order cancelled${cancelledEvent?.changed_at ? ` · ${invoiceEscape(invoiceShortDate(cancelledEvent.changed_at))}` : ''}</p>` : ''}
    </section>

    <footer class="invoice-footer">
      <p>Thank you for shopping with SwiftBuy!<br>Questions? WhatsApp us.</p>
      <p><a href="${window.buildWhatsAppUrl(storeWhatsapp,'Hello SwiftBuy, I have a question about my invoice.')}" target="_blank" rel="noopener noreferrer">+${invoiceEscape(storeWhatsapp)}</a><br><a href="mailto:${invoiceEscape(STORE_CONTACT.email)}">${invoiceEscape(STORE_CONTACT.email)}</a></p>
    </footer>
  </section>
  <div class="invoice-actions">
    <button class="invoice-button" id="downloadInvoicePdf" type="button">Download PDF</button>
    <button class="invoice-button" id="printInvoice" type="button">Print Invoice</button>
    ${isAdmin
      ? customerWhatsappUrl ? `<a class="invoice-button" href="${invoiceEscape(customerWhatsappUrl)}" target="_blank" rel="noopener noreferrer">Send Invoice via WhatsApp</a>` : '<button class="invoice-button" type="button" disabled title="Customer WhatsApp number is unavailable">Send Invoice via WhatsApp</button>'
      : `${adminWhatsappUrl ? `<a class="invoice-button" href="${invoiceEscape(adminWhatsappUrl)}" target="_blank" rel="noopener noreferrer">Resend to Admin on WhatsApp</a>` : '<button class="invoice-button" type="button" disabled title="Admin WhatsApp number is unavailable">Resend to Admin on WhatsApp</button>'}${customerWhatsappUrl ? `<a class="invoice-button" href="${invoiceEscape(customerWhatsappUrl)}" target="_blank" rel="noopener noreferrer">Send Invoice to My WhatsApp</a>` : '<button class="invoice-button" type="button" disabled title="Your WhatsApp number is unavailable">Send Invoice to My WhatsApp</button>'}`}
  </div>
  <p class="invoice-feedback" id="invoiceFeedback" role="status" aria-live="polite"></p>`;
}

async function downloadInvoicePdf(){
  const button = document.getElementById('downloadInvoicePdf');
  const feedback = document.getElementById('invoiceFeedback');
  if(typeof window.html2pdf !== 'function'){
    feedback.textContent = 'PDF export is unavailable. Use Print Invoice and choose Save as PDF.';
    return;
  }
  button.disabled = true;
  feedback.textContent = 'Preparing PDF…';
  const invoiceNumber = document.querySelector('.invoice-meta span')?.textContent.split(':').slice(1).join(':').trim() || 'SwiftBuy';
  const filename = `SwiftBuy-${invoiceNumber.replace(/[^a-z0-9-]/gi, '-')}.pdf`;
  try{
    await window.html2pdf().set({
      margin:0.35,
      filename,
      image:{type:'jpeg',quality:0.98},
      html2canvas:{scale:2,useCORS:true,backgroundColor:'#FFF8EC'},
      jsPDF:{unit:'in',format:'a4',orientation:'portrait'},
      pagebreak:{mode:['css','legacy']}
    }).from(document.getElementById('invoiceDocument')).save();
    feedback.textContent = 'PDF downloaded.';
  }catch(error){
    console.error('Could not generate invoice PDF:', error);
    feedback.textContent = 'Could not generate the PDF. Use Print Invoice and choose Save as PDF.';
  }finally{
    button.disabled = false;
  }
}

async function loadInvoice(){
  const params = new URLSearchParams(window.location.search);
  const rawOrderId = params.get('order_id');
  let rawOrderNumber = params.get('order_number');
  const routeMatch = window.location.pathname.match(/^\/orders\/([^/]+)\/?$/);
  if(routeMatch){
    try{
      rawOrderNumber = decodeURIComponent(routeMatch[1]);
    }catch{
      invoiceNotFound();
      return;
    }
  }
  const validOrderId = rawOrderId && /^[1-9]\d*$/.test(rawOrderId) && Number.isSafeInteger(Number(rawOrderId));
  const validOrderNumber = rawOrderNumber && /^[a-z0-9-]{1,80}$/i.test(rawOrderNumber);
  if(!validOrderId && !validOrderNumber){
    invoiceNotFound();
    return;
  }
  try{
    if(!window.supabase?.createClient) throw new Error('Supabase client did not load. Refresh the page and try again.');
    const configResponse = await fetch('/api/config', {cache:'no-store'});
    if(!configResponse.ok) throw new Error('Supabase configuration is unavailable. Open the store through its web server.');
    const config = await configResponse.json();
    if(!config.supabaseUrl || !config.supabaseAnonKey) throw new Error('Supabase configuration is incomplete.');
    const client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
    const {data:sessionData, error:sessionError} = await client.auth.getSession();
    if(sessionError) throw sessionError;
    const user = sessionData.session?.user;
    if(!user){
      signInRequired();
      return;
    }

    let orderQuery = client.from('orders')
      .select('id,user_id,order_number,invoice_number,customer_name,email,phone,address,city,payment_method,subtotal,discount,shipping,total,credit_due,status,created_at');
    orderQuery = validOrderId ? orderQuery.eq('id',Number(rawOrderId)) : orderQuery.eq('order_number',rawOrderNumber);
    const {data:order, error:orderError} = await orderQuery.maybeSingle();
    if(orderError) throw orderError;
    if(!order){
      invoiceNotFound();
      return;
    }

    const ownsInvoice = order.user_id === user.id;
    const {data:adminAccess, error:adminError} = await client.rpc('is_store_admin');
    if(adminError) throw adminError;
    const isAdmin = adminAccess === true;
    if(!ownsInvoice && !isAdmin){
      invoiceNotFound();
      return;
    }

    const [{data:items, error:itemError}, {data:payments, error:paymentError},
      {data:statusHistory, error:historyError}, {data:storeSettings, error:settingsError}] = await Promise.all([
      client.from('order_items').select('product_name,unit_price,qty').eq('order_id', order.id).order('id'),
      client.from('payments').select('payment_method,amount,status,reference,created_at').eq('order_id', order.id).order('id'),
      client.from('order_status_history').select('status,changed_at').eq('order_id',order.id).order('id'),
      client.from('storefront_settings').select('admin_whatsapp_number').eq('id',true).maybeSingle()
    ]);
    if(itemError) throw itemError;
    if(paymentError) throw paymentError;
    if(historyError) throw historyError;
    if(settingsError) throw settingsError;

    document.title = `Invoice ${order.invoice_number || order.order_number} | SwiftBuy`;
    invoiceView.innerHTML = invoiceMarkup(order, items || [], payments || [], isAdmin, statusHistory || [],
      storeSettings?.admin_whatsapp_number);
    invoiceView.hidden = false;
    invoiceState.hidden = true;
    document.getElementById('downloadInvoicePdf').addEventListener('click', downloadInvoicePdf);
    document.getElementById('printInvoice').addEventListener('click', () => window.print());
    if(window.location.hash){
      requestAnimationFrame(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView());
    }
    if(new URLSearchParams(window.location.search).get('print') === '1'){
      setTimeout(() => window.print(),500);
    }
  }catch(error){
    console.error('Could not load invoice:', error);
    setInvoiceState('Could not load this invoice. Please try again or contact SwiftBuy.', 'error');
  }
}

loadInvoice();
