/* Checkout Flow */
document.addEventListener('DOMContentLoaded', async () => {
  const emptyView = document.getElementById('checkout-empty');
  const grid = document.getElementById('checkout-grid');
  const formView = document.getElementById('checkout-form-view');
  const successView = document.getElementById('checkout-success');
  const itemsEl = document.getElementById('checkout-items');
  const totalsEl = document.getElementById('checkout-totals');
  const contactInput = document.getElementById('chk-contact');
  const contactCount = document.getElementById('chk-contact-count');

  function syncContactCount() {
    if (!contactInput) return;
    const cleaned = contactInput.value.replace(/\D/g, '').slice(0, 10);
    contactInput.value = cleaned;
    if (contactCount) contactCount.textContent = `${cleaned.length}/10`;
  }
  contactInput?.addEventListener('input', syncContactCount);

  const cart = Nexivo.getCart();
  if (cart.length === 0) {
    emptyView?.classList.remove('hidden');
    grid?.classList.add('hidden');
    return;
  }

  // Render summary
  const { subtotal, shipping, total } = Nexivo.getCartTotals();
  itemsEl.innerHTML = cart
    .map(
      (i) => `
    <div class="flex items-center gap-3">
      <img src="${Nexivo.escapeHtml(i.image_url)}" alt="${Nexivo.escapeHtml(i.name)}" class="w-14 h-14 rounded-xl object-cover bg-slate-100 dark:bg-slate-800 shrink-0"/>
      <div class="flex-1 min-w-0">
        <div class="text-sm font-semibold text-slate-900 dark:text-white truncate">${Nexivo.escapeHtml(i.name)}</div>
        <div class="text-xs text-slate-500 dark:text-slate-400">Qty: ${i.quantity}</div>
      </div>
      <div class="text-sm font-bold text-slate-900 dark:text-white tabular-nums">${Nexivo.formatPrice(i.price * i.quantity)}</div>
    </div>`
    )
    .join('');

  totalsEl.innerHTML = `
    <div class="flex justify-between text-slate-600 dark:text-slate-400"><span>Subtotal</span><span class="font-semibold text-slate-900 dark:text-white tabular-nums">${Nexivo.formatPrice(subtotal)}</span></div>
    <div class="flex justify-between text-slate-600 dark:text-slate-400"><span>Shipping</span><span class="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">${shipping === 0 ? 'FREE' : Nexivo.formatPrice(shipping)}</span></div>
    <div class="flex justify-between text-base font-extrabold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-800"><span>Total</span><span class="tabular-nums">${Nexivo.formatPrice(total)}</span></div>
  `;

  // Prefill from logged-in customer
  const auth = await Nexivo.loadAuth();
  if (auth.authenticated && auth.role === 'user' && auth.user) {
    document.getElementById('chk-name').value = auth.user.name || '';
    document.getElementById('chk-email').value = auth.user.email || '';
    document.getElementById('chk-contact').value = auth.user.contact || '';
    document.getElementById('chk-address').value = auth.user.address || '';
    syncContactCount();
  }

  document.getElementById('checkout-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('place-order-btn');
    const contact = contactInput.value.replace(/\D/g, '');
    if (!/^\d{1,10}$/.test(contact)) {
      Nexivo.showToast('Contact number must be digits only (max 10 digits).', 'error');
      return;
    }

    const paymentMethod = document.querySelector('input[name="payment_method"]:checked')?.value || 'COD';
    btn.disabled = true;
    btn.textContent = 'Processing Order...';

    try {
      const res = await Nexivo.api('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer_name: document.getElementById('chk-name').value.trim(),
          customer_email: document.getElementById('chk-email').value.trim(),
          customer_contact: contact,
          shipping_address: document.getElementById('chk-address').value.trim(),
          payment_method: paymentMethod,
          items: Nexivo.getCart().map((i) => ({ product_id: i.id, quantity: i.quantity })),
        }),
      });

      Nexivo.clearCart();
      formView.classList.add('hidden');
      successView.classList.remove('hidden');
      document.getElementById('confirm-order-no').textContent = res.order.order_number;
      document.getElementById('confirm-payment').textContent = res.order.payment_method;
      document.getElementById('confirm-total').textContent = Nexivo.formatPrice(res.order.total);
      Nexivo.showToast('Order placed successfully!', 'success');
    } catch (err) {
      Nexivo.showToast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Place Order Securely';
    }
  });
});
