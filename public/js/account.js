/* Customer Account Page: Login, Register (SHA-256 + 10-digit contact), Profile & Orders */
document.addEventListener('DOMContentLoaded', async () => {
  const authView = document.getElementById('auth-view');
  const profileView = document.getElementById('profile-view');
  const tabBtns = document.querySelectorAll('.auth-tab-btn');
  const forms = {
    login: document.getElementById('form-user-login'),
    register: document.getElementById('form-user-register'),
    admin: document.getElementById('form-admin-login'),
  };

  function enforceTenDigits(input, counterEl) {
    if (!input) return;
    input.addEventListener('input', () => {
      const cleaned = input.value.replace(/\D/g, '').slice(0, 10);
      input.value = cleaned;
      if (counterEl) counterEl.textContent = `${cleaned.length}/10`;
    });
  }

  enforceTenDigits(document.getElementById('reg-contact'), document.getElementById('reg-contact-count'));
  enforceTenDigits(document.getElementById('prof-contact'));

  function switchTab(name) {
    tabBtns.forEach((btn) => {
      const active = btn.dataset.authTab === name;
      btn.className = `auth-tab-btn py-2 rounded-lg text-xs font-bold transition-all ${
        active
          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-cyan-400 shadow-sm'
          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
      }`;
    });
    Object.entries(forms).forEach(([key, form]) => {
      form?.classList.toggle('hidden', key !== name);
    });
  }

  tabBtns.forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.authTab)));
  const initialTab = new URLSearchParams(window.location.search).get('tab');
  switchTab(initialTab && forms[initialTab] ? initialTab : 'login');

  async function renderState() {
    const auth = await Nexivo.loadAuth();
    if (!auth.authenticated) {
      authView?.classList.remove('hidden');
      profileView?.classList.add('hidden');
      return;
    }

    authView?.classList.add('hidden');
    profileView?.classList.remove('hidden');

    const greeting = document.getElementById('profile-greeting');
    const emailDisp = document.getElementById('profile-email-display');
    const badge = document.getElementById('profile-role-badge');
    const customerPanels = document.getElementById('customer-panels');

    if (auth.role !== 'user') {
      // Strictly keep account.html customer-only
      greeting.textContent = 'Customer Accounts Only';
      emailDisp.textContent = 'You are currently signed in with a non-customer session. Sign out to log in as a customer.';
      badge.textContent = 'Separate Session';
      customerPanels.classList.add('hidden');
      return;
    }

    greeting.textContent = `Welcome, ${auth.user.name}`;
    emailDisp.textContent = auth.user.email;
    badge.textContent = 'Customer Account';
    customerPanels.classList.remove('hidden');

    document.getElementById('prof-name').value = auth.user.name || '';
    document.getElementById('prof-contact').value = auth.user.contact || '';
    document.getElementById('prof-address').value = auth.user.address || '';
    await loadOrders();
  }

  async function loadOrders() {
    const list = document.getElementById('orders-list');
    if (!list) return;
    try {
      const orders = await Nexivo.api('/api/orders/mine');
      if (orders.length === 0) {
        list.innerHTML = `<div class="text-center py-10 text-sm text-slate-500 dark:text-slate-400">You haven't placed any orders yet. <a href="/shop.html" class="text-indigo-600 dark:text-cyan-400 font-semibold hover:underline">Start shopping →</a></div>`;
        return;
      }
      const statusStyles = {
        Confirmed: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
        Processing: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
        Shipped: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
        Delivered: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
        Cancelled: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
      };
      list.innerHTML = orders
        .map(
          (o) => `
        <div class="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-sm font-bold font-mono text-slate-900 dark:text-white">${Nexivo.escapeHtml(o.order_number)}</div>
              <div class="text-xs text-slate-500 dark:text-slate-400">${new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · ${Nexivo.escapeHtml(o.payment_method)}</div>
            </div>
            <div class="flex items-center gap-3">
              <span class="badge-pill text-[11px] ${statusStyles[o.status] || statusStyles.Confirmed}">${Nexivo.escapeHtml(o.status)}</span>
              <span class="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">${Nexivo.formatPrice(o.total)}</span>
            </div>
          </div>
          <div class="text-xs text-slate-600 dark:text-slate-400 space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
            ${(o.items || []).map((i) => `<div class="flex justify-between"><span>${Nexivo.escapeHtml(i.product_name)} × ${i.quantity}</span><span class="tabular-nums font-medium">${Nexivo.formatPrice(i.price * i.quantity)}</span></div>`).join('')}
          </div>
        </div>`
        )
        .join('');
    } catch (err) {
      list.innerHTML = `<p class="text-sm text-rose-500">${Nexivo.escapeHtml(err.message)}</p>`;
    }
  }

  forms.login?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await Nexivo.api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('login-email').value.trim(),
          password: document.getElementById('login-password').value,
        }),
      });
      Nexivo.setToken(res.token);
      Nexivo.showToast(res.message, 'success');
      await renderState();
    } catch (err) {
      Nexivo.showToast(err.message, 'error');
    }
  });

  forms.register?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const contact = document.getElementById('reg-contact').value.replace(/\D/g, '');
    if (!/^\d{1,10}$/.test(contact)) {
      Nexivo.showToast('Contact number must be digits only (max 10 digits).', 'error');
      return;
    }
    try {
      const res = await Nexivo.api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('reg-name').value.trim(),
          email: document.getElementById('reg-email').value.trim(),
          contact,
          address: document.getElementById('reg-address').value.trim(),
          password: document.getElementById('reg-password').value,
        }),
      });
      Nexivo.setToken(res.token);
      Nexivo.showToast(res.message, 'success');
      await renderState();
    } catch (err) {
      Nexivo.showToast(err.message, 'error');
    }
  });

  forms.admin?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await Nexivo.api('/api/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({
          mail: document.getElementById('admin-mail').value.trim(),
          password: document.getElementById('admin-password').value,
        }),
      });
      Nexivo.setToken(res.token);
      Nexivo.showToast('Admin signed in! Opening Admin Portal...', 'success');
      setTimeout(() => (window.location.href = '/admin.html'), 400);
    } catch (err) {
      Nexivo.showToast(err.message, 'error');
    }
  });

  document.getElementById('form-profile-update')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await Nexivo.api('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: document.getElementById('prof-name').value.trim(),
          contact: document.getElementById('prof-contact').value.replace(/\D/g, ''),
          address: document.getElementById('prof-address').value.trim(),
        }),
      });
      Nexivo.showToast(res.message, 'success');
      await renderState();
    } catch (err) {
      Nexivo.showToast(err.message, 'error');
    }
  });

  document.getElementById('logout-btn')?.addEventListener('click', async () => {
    await Nexivo.api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    Nexivo.setToken('');
    Nexivo.showToast('Signed out.', 'info');
    await renderState();
  });

  await renderState();
});
