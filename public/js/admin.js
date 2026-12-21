/* Admin Dashboard Controller */
window.AdminApp = (function () {
  let categories = [];
  let products = [];
  let orders = [];
  let users = [];
  let activeTab = 'categories';

  function openModal(id) {
    document.getElementById(id)?.classList.remove('hidden');
  }
  function closeModal(id) {
    document.getElementById(id)?.classList.add('hidden');
  }

  function switchTab(name) {
    activeTab = name;
    document.querySelectorAll('.admin-tab').forEach((btn) => {
      const active = btn.dataset.adminTab === name;
      btn.className = `admin-tab px-4 py-2.5 text-sm font-bold border-b-2 whitespace-nowrap transition-colors ${
        active
          ? 'border-indigo-600 text-indigo-600 dark:border-cyan-400 dark:text-cyan-400'
          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
      }`;
    });
    document.querySelectorAll('.admin-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `tab-${name}`);
    });
  }

  async function refreshAll() {
    try {
      const [stats, cats, prods, ords, usrs] = await Promise.all([
        Nexivo.api('/api/admin/stats'),
        Nexivo.api('/api/admin/categories'),
        Nexivo.api('/api/admin/products'),
        Nexivo.api('/api/admin/orders'),
        Nexivo.api('/api/admin/users'),
      ]);
      categories = cats;
      products = prods;
      orders = ords;
      users = usrs;

      renderKpis(stats);
      renderCategorySelects();
      renderCategories();
      renderProducts();
      renderOrders();
      renderUsers();
    } catch (err) {
      Nexivo.showToast(err.message, 'error');
    }
  }

  function renderKpis(stats) {
    const el = document.getElementById('admin-kpis');
    if (!el) return;
    const cards = [
      { label: 'Revenue', val: Nexivo.formatPrice(stats.revenue), tone: 'text-emerald-600 dark:text-emerald-400' },
      { label: 'Orders', val: stats.orders, tone: 'text-indigo-600 dark:text-indigo-400' },
      { label: 'Categories', val: stats.categories, tone: 'text-cyan-600 dark:text-cyan-400' },
      { label: 'Products', val: stats.products, tone: 'text-slate-900 dark:text-white' },
      { label: 'Customers', val: stats.users, tone: 'text-violet-600 dark:text-violet-400' },
      { label: 'Low Stock', val: stats.lowStock, tone: stats.lowStock > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500' },
    ];
    el.innerHTML = cards
      .map(
        (c) => `
      <div class="card-surface p-4 sm:p-5">
        <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">${c.label}</div>
        <div class="text-2xl font-extrabold tabular-nums mt-1 ${c.tone}">${c.val}</div>
      </div>`
      )
      .join('');
  }

  function renderCategorySelects() {
    const opts = categories
      .map((c) => `<option value="${c.id}">${Nexivo.escapeHtml(c.name)} (${c.product_count})</option>`)
      .join('');
    const fromSel = document.getElementById('move-from-cat');
    const toSel = document.getElementById('move-to-cat');
    const prodCatSel = document.getElementById('prod-category');
    const filterSel = document.getElementById('admin-prod-filter-cat');
    if (fromSel) fromSel.innerHTML = opts;
    if (toSel) toSel.innerHTML = categories.map((c) => `<option value="${c.id}">${Nexivo.escapeHtml(c.name)}</option>`).join('');
    if (prodCatSel) prodCatSel.innerHTML = categories.map((c) => `<option value="${c.id}">${Nexivo.escapeHtml(c.name)}</option>`).join('');
    if (filterSel) {
      const prev = filterSel.value;
      filterSel.innerHTML = `<option value="all">All Categories</option>` + categories.map((c) => `<option value="${c.id}">${Nexivo.escapeHtml(c.name)}</option>`).join('');
      if (prev) filterSel.value = prev;
    }
  }

  function renderCategories() {
    const tbody = document.getElementById('admin-categories-tbody');
    if (!tbody) return;
    if (categories.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="px-5 py-10 text-center text-slate-500">No categories yet. Click "Add Category" above.</td></tr>`;
      return;
    }
    tbody.innerHTML = categories
      .map(
        (c) => `
      <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
        <td class="px-5 py-3.5">
          <div class="flex items-center gap-3">
            <img src="${Nexivo.escapeHtml(c.image_url || '/assets/images/hero-tech.jpg')}" alt="" class="w-10 h-10 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0"/>
            <div>
              <div class="font-bold text-slate-900 dark:text-white">${Nexivo.escapeHtml(c.name)}</div>
              <div class="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 max-w-xs">${Nexivo.escapeHtml(c.description || '')}</div>
            </div>
          </div>
        </td>
        <td class="px-5 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400">${Nexivo.escapeHtml(c.slug)}</td>
        <td class="px-5 py-3.5">
          <span class="badge-pill bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 tabular-nums">${c.product_count}</span>
        </td>
        <td class="px-5 py-3.5 text-slate-600 dark:text-slate-400 tabular-nums">${c.sort_order}</td>
        <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
          <button type="button" onclick="AdminApp.openCategoryModal(${c.id})" class="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors">Update</button>
          <button type="button" onclick="AdminApp.openDeleteCategoryModal(${c.id})" class="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-xs font-semibold text-rose-600 dark:text-rose-400 transition-colors">Delete</button>
        </td>
      </tr>`
      )
      .join('');
  }

  function renderProducts() {
    const tbody = document.getElementById('admin-products-tbody');
    if (!tbody) return;
    const q = (document.getElementById('admin-prod-search')?.value || '').trim().toLowerCase();
    const catFilter = document.getElementById('admin-prod-filter-cat')?.value || 'all';

    const list = products.filter((p) => {
      const matchQ = !q || p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q);
      const matchCat = catFilter === 'all' || String(p.category_id) === String(catFilter);
      return matchQ && matchCat;
    });

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="px-5 py-10 text-center text-slate-500">No items found.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map(
        (p) => `
      <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
        <td class="px-5 py-3.5">
          <div class="flex items-center gap-3">
            <img src="${Nexivo.escapeHtml(p.image_url || '/assets/images/hero-tech.jpg')}" alt="" class="w-11 h-11 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0"/>
            <div>
              <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                ${Nexivo.escapeHtml(p.name)}
                ${p.featured ? '<span class="w-2 h-2 rounded-full bg-indigo-500" title="Featured"></span>' : ''}
              </div>
              <div class="text-[11px] font-mono text-slate-400">${Nexivo.escapeHtml(p.sku || '')}</div>
            </div>
          </div>
        </td>
        <td class="px-5 py-3.5">
          <select aria-label="Change category for ${Nexivo.escapeHtml(p.name)}" onchange="AdminApp.quickChangeCategory(${p.id}, this.value)"
            class="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold focus:border-indigo-500 focus:outline-none">
            ${categories
              .map((c) => `<option value="${c.id}" ${Number(c.id) === Number(p.category_id) ? 'selected' : ''}>${Nexivo.escapeHtml(c.name)}</option>`)
              .join('')}
          </select>
        </td>
        <td class="px-5 py-3.5 whitespace-nowrap">
          <div class="font-bold text-slate-900 dark:text-white tabular-nums">${Nexivo.formatPrice(p.price)}</div>
          ${p.compare_price ? `<div class="text-[11px] text-slate-400 line-through tabular-nums">${Nexivo.formatPrice(p.compare_price)}</div>` : ''}
        </td>
        <td class="px-5 py-3.5">
          <span class="badge-pill text-[11px] tabular-nums ${p.stock <= 15 ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'}">${p.stock}</span>
        </td>
        <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
          <button type="button" onclick="AdminApp.openProductModal(${p.id})" class="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-semibold text-slate-700 dark:text-slate-200">Edit</button>
          <button type="button" onclick="AdminApp.deleteProduct(${p.id})" class="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-xs font-semibold text-rose-600 dark:text-rose-400">Delete</button>
        </td>
      </tr>`
      )
      .join('');
  }

  function renderOrders() {
    const tbody = document.getElementById('admin-orders-tbody');
    if (!tbody) return;
    if (orders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="px-5 py-10 text-center text-slate-500">No customer orders placed yet.</td></tr>`;
      return;
    }
    const statuses = ['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    tbody.innerHTML = orders
      .map(
        (o) => `
      <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
        <td class="px-5 py-3.5">
          <div class="font-mono font-bold text-xs text-slate-900 dark:text-white">${Nexivo.escapeHtml(o.order_number)}</div>
          <div class="text-[11px] text-slate-400">${Nexivo.escapeHtml(o.payment_method)}</div>
        </td>
        <td class="px-5 py-3.5">
          <div class="font-semibold text-slate-900 dark:text-white">${Nexivo.escapeHtml(o.customer_name)}</div>
          <div class="text-xs text-slate-500">${Nexivo.escapeHtml(o.customer_email)} · ${Nexivo.escapeHtml(o.customer_contact)}</div>
        </td>
        <td class="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400">${(o.items || []).map((i) => `${Nexivo.escapeHtml(i.product_name)} ×${i.quantity}`).join('<br/>')}</td>
        <td class="px-5 py-3.5 font-bold tabular-nums text-slate-900 dark:text-white">${Nexivo.formatPrice(o.total)}</td>
        <td class="px-5 py-3.5">
          <select onchange="AdminApp.updateOrderStatus(${o.id}, this.value)" class="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold">
            ${statuses.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </td>
      </tr>`
      )
      .join('');
  }

  function renderUsers() {
    const tbody = document.getElementById('admin-users-tbody');
    if (!tbody) return;
    tbody.innerHTML = users
      .map(
        (u) => `
      <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
        <td class="px-5 py-3.5 font-bold text-slate-900 dark:text-white">${Nexivo.escapeHtml(u.name)}</td>
        <td class="px-5 py-3.5 text-slate-600 dark:text-slate-300">${Nexivo.escapeHtml(u.email)}</td>
        <td class="px-5 py-3.5 font-mono text-xs">${Nexivo.escapeHtml(u.contact)}</td>
        <td class="px-5 py-3.5 text-xs text-slate-500 max-w-xs truncate">${Nexivo.escapeHtml(u.address)}</td>
        <td class="px-5 py-3.5 font-mono text-[11px] text-indigo-600 dark:text-cyan-400">${Nexivo.escapeHtml(u.password_hash_preview)}</td>
      </tr>`
      )
      .join('');
  }

  // Category Modal
  function openCategoryModal(id = null) {
    const title = document.getElementById('cat-modal-title');
    if (id) {
      const cat = categories.find((c) => Number(c.id) === Number(id));
      if (!cat) return;
      title.textContent = 'Update Category';
      document.getElementById('cat-id').value = cat.id;
      document.getElementById('cat-name').value = cat.name;
      document.getElementById('cat-slug').value = cat.slug;
      document.getElementById('cat-sort').value = cat.sort_order;
      document.getElementById('cat-icon').value = cat.icon || 'cpu';
      document.getElementById('cat-desc').value = cat.description || '';
      document.getElementById('cat-image').value = cat.image_url || '/assets/images/hero-tech.jpg';
    } else {
      title.textContent = 'Add Category';
      document.getElementById('form-category').reset();
      document.getElementById('cat-id').value = '';
      document.getElementById('cat-image').value = '/assets/images/hero-tech.jpg';
    }
    openModal('modal-category');
  }

  // Delete Category Modal (with optional item reassignment!)
  function openDeleteCategoryModal(id) {
    const cat = categories.find((c) => Number(c.id) === Number(id));
    if (!cat) return;
    document.getElementById('del-cat-id').value = cat.id;
    const msg = document.getElementById('del-cat-message');
    const wrap = document.getElementById('del-cat-reassign-wrap');
    const moveSel = document.getElementById('del-cat-moveto');

    if (cat.product_count > 0) {
      const others = categories.filter((c) => Number(c.id) !== Number(id));
      if (others.length === 0) {
        Nexivo.showToast('Create another category before deleting the last one with items.', 'error');
        return;
      }
      msg.textContent = `"${cat.name}" currently contains ${cat.product_count} item(s). Choose a destination category to move them into before deleting:`;
      moveSel.innerHTML = others.map((c) => `<option value="${c.id}">${Nexivo.escapeHtml(c.name)}</option>`).join('');
      wrap.classList.remove('hidden');
    } else {
      msg.textContent = `Are you sure you want to permanently delete "${cat.name}"?`;
      wrap.classList.add('hidden');
    }
    openModal('modal-delete-category');
  }

  // Product Modal
  function openProductModal(id = null) {
    const title = document.getElementById('prod-modal-title');
    if (categories.length === 0) {
      Nexivo.showToast('Please add at least one category first.', 'error');
      return;
    }
    if (id) {
      const p = products.find((x) => Number(x.id) === Number(id));
      if (!p) return;
      title.textContent = 'Update Item & Price';
      document.getElementById('prod-id').value = p.id;
      document.getElementById('prod-name').value = p.name;
      document.getElementById('prod-category').value = p.category_id;
      document.getElementById('prod-price').value = p.price;
      document.getElementById('prod-compare').value = p.compare_price ?? '';
      document.getElementById('prod-stock').value = p.stock;
      document.getElementById('prod-sku').value = p.sku || '';
      document.getElementById('prod-badge').value = p.badge || '';
      document.getElementById('prod-image').value = p.image_url || '/assets/images/hero-tech.jpg';
      document.getElementById('prod-desc').value = p.description || '';
      document.getElementById('prod-featured').checked = Boolean(p.featured);
    } else {
      title.textContent = 'Add Item & Price';
      document.getElementById('form-product').reset();
      document.getElementById('prod-id').value = '';
      document.getElementById('prod-stock').value = '25';
      document.getElementById('prod-image').value = '/assets/images/hero-tech.jpg';
    }
    openModal('modal-product');
  }

  async function quickChangeCategory(productId, categoryId) {
    try {
      const res = await Nexivo.api(`/api/admin/products/${productId}/category`, {
        method: 'PATCH',
        body: JSON.stringify({ category_id: Number(categoryId) }),
      });
      Nexivo.showToast(res.message, 'success');
      await refreshAll();
    } catch (err) {
      Nexivo.showToast(err.message, 'error');
    }
  }

  async function deleteProduct(id) {
    if (!confirm('Delete this product permanently?')) return;
    try {
      const res = await Nexivo.api(`/api/admin/products/${id}`, { method: 'DELETE' });
      Nexivo.showToast(res.message, 'success');
      await refreshAll();
    } catch (err) {
      Nexivo.showToast(err.message, 'error');
    }
  }

  async function updateOrderStatus(id, status) {
    try {
      const res = await Nexivo.api(`/api/admin/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      Nexivo.showToast(res.message, 'success');
    } catch (err) {
      Nexivo.showToast(err.message, 'error');
    }
  }

  async function boot() {
    const gate = document.getElementById('admin-login-gate');
    const denied = document.getElementById('admin-access-denied');
    const workspace = document.getElementById('admin-workspace');

    const auth = await Nexivo.loadAuth();
    if (auth.authenticated && auth.role === 'user') {
      // Explicitly block logged-in customers from accessing Admin Portal
      gate?.classList.add('hidden');
      workspace?.classList.add('hidden');
      denied?.classList.remove('hidden');
      return;
    }
    if (!auth.authenticated || auth.role !== 'admin') {
      denied?.classList.add('hidden');
      workspace?.classList.add('hidden');
      gate?.classList.remove('hidden');
      return;
    }

    denied?.classList.add('hidden');
    gate?.classList.add('hidden');
    workspace?.classList.remove('hidden');
    document.getElementById('admin-identity').textContent = `Signed in as ${auth.user.mail} · ${auth.user.address || ''}`;
    switchTab(activeTab);
    await refreshAll();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.admin-tab').forEach((btn) =>
      btn.addEventListener('click', () => switchTab(btn.dataset.adminTab))
    );

    document.getElementById('admin-gate-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await Nexivo.api('/api/auth/admin/login', {
          method: 'POST',
          body: JSON.stringify({
            mail: document.getElementById('gate-mail').value.trim(),
            password: document.getElementById('gate-password').value,
          }),
        });
        Nexivo.setToken(res.token);
        Nexivo.showToast('Welcome to Nexivo Admin!', 'success');
        await boot();
      } catch (err) {
        Nexivo.showToast(err.message, 'error');
      }
    });

    document.getElementById('admin-logout-btn')?.addEventListener('click', async () => {
      await Nexivo.api('/api/auth/logout', { method: 'POST' }).catch(() => {});
      Nexivo.setToken('');
      Nexivo.showToast('Admin signed out.', 'info');
      await boot();
    });

    document.getElementById('denied-signout-btn')?.addEventListener('click', async () => {
      await Nexivo.api('/api/auth/logout', { method: 'POST' }).catch(() => {});
      Nexivo.setToken('');
      Nexivo.showToast('Signed out of customer account.', 'info');
      await boot();
    });

    // Save Category (Add / Update)
    document.getElementById('form-category')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('cat-id').value;
      const payload = {
        name: document.getElementById('cat-name').value.trim(),
        slug: document.getElementById('cat-slug').value.trim(),
        sort_order: Number(document.getElementById('cat-sort').value || 0),
        icon: document.getElementById('cat-icon').value,
        description: document.getElementById('cat-desc').value.trim(),
        image_url: document.getElementById('cat-image').value.trim(),
      };
      try {
        const res = id
          ? await Nexivo.api(`/api/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
          : await Nexivo.api('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) });
        Nexivo.showToast(res.message, 'success');
        closeModal('modal-category');
        await refreshAll();
      } catch (err) {
        Nexivo.showToast(err.message, 'error');
      }
    });

    // Confirm Delete Category
    document.getElementById('confirm-delete-cat-btn')?.addEventListener('click', async () => {
      const id = document.getElementById('del-cat-id').value;
      const wrap = document.getElementById('del-cat-reassign-wrap');
      const moveTo = !wrap.classList.contains('hidden') ? document.getElementById('del-cat-moveto').value : '';
      try {
        const url = moveTo ? `/api/admin/categories/${id}?moveTo=${moveTo}` : `/api/admin/categories/${id}`;
        const res = await Nexivo.api(url, { method: 'DELETE' });
        Nexivo.showToast(res.message, 'success');
        closeModal('modal-delete-category');
        await refreshAll();
      } catch (err) {
        Nexivo.showToast(err.message, 'error');
      }
    });

    // Bulk Move / Change Category
    document.getElementById('move-category-btn')?.addEventListener('click', async () => {
      const fromId = Number(document.getElementById('move-from-cat').value);
      const toId = Number(document.getElementById('move-to-cat').value);
      try {
        const res = await Nexivo.api('/api/admin/categories/reassign', {
          method: 'POST',
          body: JSON.stringify({ from_category_id: fromId, to_category_id: toId }),
        });
        Nexivo.showToast(res.message, 'success');
        await refreshAll();
      } catch (err) {
        Nexivo.showToast(err.message, 'error');
      }
    });

    // Save Product (Add / Update)
    document.getElementById('form-product')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('prod-id').value;
      const payload = {
        name: document.getElementById('prod-name').value.trim(),
        category_id: Number(document.getElementById('prod-category').value),
        price: Number(document.getElementById('prod-price').value),
        compare_price: document.getElementById('prod-compare').value === '' ? null : Number(document.getElementById('prod-compare').value),
        stock: Number(document.getElementById('prod-stock').value),
        sku: document.getElementById('prod-sku').value.trim(),
        badge: document.getElementById('prod-badge').value.trim(),
        image_url: document.getElementById('prod-image').value.trim(),
        description: document.getElementById('prod-desc').value.trim(),
        featured: document.getElementById('prod-featured').checked,
      };
      try {
        const res = id
          ? await Nexivo.api(`/api/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
          : await Nexivo.api('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) });
        Nexivo.showToast(res.message, 'success');
        closeModal('modal-product');
        await refreshAll();
      } catch (err) {
        Nexivo.showToast(err.message, 'error');
      }
    });

    document.getElementById('prod-image-preset')?.addEventListener('change', (e) => {
      if (e.target.value) document.getElementById('prod-image').value = e.target.value;
    });

    document.getElementById('admin-prod-search')?.addEventListener('input', renderProducts);
    document.getElementById('admin-prod-filter-cat')?.addEventListener('change', renderProducts);

    boot();
  });

  return {
    openModal,
    closeModal,
    openCategoryModal,
    openDeleteCategoryModal,
    openProductModal,
    quickChangeCategory,
    deleteProduct,
    updateOrderStatus,
  };
})();
