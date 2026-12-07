window.buildInvoiceWhatsAppMessage = function(order, items, invoiceUrl, moneyFormatter){
  const money = moneyFormatter || (amount => '$' + Number(amount || 0).toFixed(2));
  const date = new Date(order.created_at).toLocaleDateString('en-US', {
    month:'short', day:'2-digit', year:'numeric'
  });
  const itemLines = items.map(item =>
    `${Number(item.qty) || 0}x ${item.product_name} - ${money((Number(item.unit_price) || 0) * (Number(item.qty) || 0))}`
  ).join('\n');
  const status = String(order.status || 'pending')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());

  return `Hello ${order.customer_name || 'Customer'} 👋
Thank you for shopping with SwiftBuy!

🧾 *INVOICE - ${order.invoice_number || order.order_number}*
📦 *Order:* ${order.order_number}
📅 *Date:* ${date}

*ITEMS:*
${itemLines || 'No items listed'}

*Subtotal:* ${money(order.subtotal)}
*Delivery:* ${money(order.shipping)}
*Total:* *${money(order.total)}*

*Payment:* ${order.payment_method || '—'}
*Status:* ${status}

📄 View / Download Invoice:
${invoiceUrl}

Questions? Reply here on WhatsApp, we're happy to help!
- SwiftBuy Team, Harare`;
};

window.buildWhatsAppUrl = function(phone, message){
  const number = String(phone || '').replace(/\D/g, '');
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : '';
};
