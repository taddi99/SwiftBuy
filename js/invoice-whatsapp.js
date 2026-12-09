window.whatsappPlainText = function(value){
  return String(value ?? '')
    .replace(/[•·]/g,'-')
    .replace(/[‐‑‒–—―−]/g,'-')
    .replace(/[‘’‚‛]/g,"'")
    .replace(/[“”„‟]/g,"'")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D\u20E3\u{E0020}-\u{E007F}]/gu,'')
    .replace(/-{2,}/g,'-')
    .replace(/[\r\n]+/g,' ')
    .replace(/\s+/g,' ')
    .trim();
};

window.buildInvoiceWhatsAppMessage = function(order, items, invoiceUrl, moneyFormatter){
  const money = moneyFormatter || (amount => '$' + Number(amount || 0).toFixed(2));
  const date = new Date(order.created_at).toLocaleDateString('en-US', {
    month:'short', day:'2-digit', year:'numeric'
  });
  const itemLines = items.map(item =>
    `${Number(item.qty) || 0}x ${window.whatsappPlainText(item.product_name)} - ${money((Number(item.unit_price) || 0) * (Number(item.qty) || 0))}`
  ).join('\n');
  const status = window.whatsappPlainText(String(order.status || 'pending')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase()));
  const creditDue = Math.max(0,Number(order.credit_due) || 0);

  return `Hello ${window.whatsappPlainText(order.customer_name || 'Customer')}
Thank you for shopping with SwiftBuy!

INVOICE - ${window.whatsappPlainText(order.invoice_number || order.order_number)}
Order: ${window.whatsappPlainText(order.order_number)}
Date: ${date}

ITEMS:
${itemLines || 'No items listed'}

Subtotal: ${money(order.subtotal)}
Delivery: ${money(order.shipping)}
Total: ${money(order.total)}
${creditDue > 0 ? `Credit / Refund Review: ${money(creditDue)}\n` : ''}

Payment: ${window.whatsappPlainText(order.payment_method || '-')}
Status: ${status}

View / Download Invoice:
${window.whatsappPlainText(invoiceUrl)}

Questions? Reply here on WhatsApp, we're happy to help!
- SwiftBuy Team, Harare`;
};

window.buildWhatsAppUrl = function(phone, message){
  const number = String(phone || '').replace(/\D/g, '');
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : '';
};

window.buildOrderInvoiceUrl = function(order, hash=''){
  const orderNumber = String(order?.order_number || '');
  if(!/^[a-z0-9-]{1,80}$/i.test(orderNumber)) return '';
  if(window.location.protocol === 'file:'){
    const query = new URLSearchParams({order_number:orderNumber});
    return new URL(`invoice.html?${query}`,window.location.href).href + hash;
  }
  const query = new URLSearchParams({order_number:orderNumber});
  return `${window.location.origin}/invoice?${query}${hash}`;
};
