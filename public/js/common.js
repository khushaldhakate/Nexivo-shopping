/* ===================================================================
 * Nexivo Shared Client Utilities
 * Brand logo, Light/Dark theme toggle (default Light), Navbar/Footer,
 * Slide-over Cart Drawer, Toast Notifications, Auth Sync, Scroll Reveal
 * =================================================================== */

(function () {
  const THEME_KEY = 'nexivo_theme';
  const CART_KEY = 'nexivo_cart_v1';
  const TOKEN_KEY = 'nexivo_token_v1';

  // Ensure Light mode by default (only switch to dark if explicitly stored)
  function getTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    const html = document.documentElement;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
    document.querySelectorAll('[data-theme-icon]').forEach((el) => {
      el.innerHTML =
        theme === 'dark'
          ? '<svg class="w-5 h-5 text-amber-400 transition-transform duration-300 rotate-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path stroke-linecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>'
          : '<svg class="w-5 h-5 text-slate-700 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>';
    });
  }

  function toggleTheme() {
    const next = getTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    showToast(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} mode`, 'info');
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatPrice(val) {
    const n = Number(val || 0);
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  function discountPercent(price, comparePrice) {
    if (!comparePrice || Number(comparePrice) <= Number(price)) return 0;
    return Math.round(((Number(comparePrice) - Number(price)) / Number(comparePrice)) * 100);
  }

  // Inline Nexivo brand logo (sharp in both Light and Dark mode)
  function brandLogoHtml(size = 'md') {
    const box = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-xl';
    const text = size === 'sm' ? 'text-lg' : 'text-xl';
    return `
      <span class="inline-flex items-center gap-2.5 select-none group">
        <span class="${box} bg-gradient-to-br from-indigo-600 via-indigo-500 to-cyan-500 shadow-glow flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
          <svg viewBox="0 0 36 36" class="w-5 h-5" fill="none" aria-hidden="true">
            <path d="M9 28V8h4.8l8.4 13.4V8H27v20h-4.8l-8.4-13.4V28H9z" fill="#FFFFFF"/>
            <circle cx="29.5" cy="7.5" r="2.2" fill="#67E8F9"/>
          </svg>
        </span>
        <span class="${text} font-display font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
          Nexivo<span class="text-cyan-500">.</span>
        </span>
      </span>
    `;
  }

  // API Helper
  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }
  function setToken(token) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }

  async function api(url, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    const token = getToken();
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers,
    });
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: text || 'Unexpected response' };
    }
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // Toast Notifications
  function ensureToastContainer() {
    let el = document.getElementById('nexivo-toasts');
    if (!el) {
      el = document.createElement('div');
      el.id = 'nexivo-toasts';
      el.className = 'fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100%-2.5rem)] pointer-events-none';
      document.body.appendChild(el);
    }
    return el;
  }

  function showToast(message, type = 'success') {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    const palette = {
      success: 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-emerald-500/50',
      error: 'bg-rose-600 text-white border-rose-400/50',
      info: 'bg-slate-900 dark:bg-slate-800 text-white border-indigo-500/50',
    };
    const dot = {
      success: 'bg-emerald-400',
      error: 'bg-rose-200',
      info: 'bg-cyan-400',
    };
    toast.className = `pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl text-sm font-medium transform translate-y-4 opacity-0 transition-all duration-300 ${palette[type] || palette.info}`;
    toast.innerHTML = `<span class="w-2.5 h-2.5 rounded-full shrink-0 ${dot[type] || dot.info}"></span><span class="flex-1">${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    requestAnimationFrame(() => {
      toast.classList.remove('translate-y-4', 'opacity-0');
    });
    setTimeout(() => {
      toast.classList.add('translate-y-2', 'opacity-0');
      setTimeout(() => toast.remove(), 320);
    }, 3200);
  }

  // Cart Management
  function getCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartUI();
  }

  function addToCart(product, qty = 1) {
    const cart = getCart();
    const id = Number(product.id);
    const existing = cart.find((i) => Number(i.id) === id);
    if (existing) {
      existing.quantity = Math.min(20, Number(existing.quantity) + Number(qty));
    } else {
      cart.push({
        id,
        slug: product.slug || '',
        name: product.name,
        price: Number(product.price),
        image_url: product.image_url || '/assets/images/hero-tech.jpg',
        category_name: product.category_name || '',
        quantity: Math.max(1, Math.min(20, Number(qty))),
      });
    }
    saveCart(cart);
    showToast(`Added ${product.name} to cart`, 'success');
    openCartDrawer();
  }

  function updateCartQty(id, delta) {
    const cart = getCart();
    const idx = cart.findIndex((i) => Number(i.id) === Number(id));
    if (idx === -1) return;
    cart[idx].quantity = Number(cart[idx].quantity) + delta;
    if (cart[idx].quantity <= 0) {
      cart.splice(idx, 1);
    }
    saveCart(cart);
  }

  function removeFromCart(id) {
    const cart = getCart().filter((i) => Number(i.id) !== Number(id));
    saveCart(cart);
    showToast('Item removed from cart', 'info');
  }

  function clearCart() {
    saveCart([]);
  }

  function getCartTotals() {
    const cart = getCart();
    const count = cart.reduce((acc, i) => acc + Number(i.quantity), 0);
    const subtotal = cart.reduce((acc, i) => acc + Number(i.price) * Number(i.quantity), 0);
    const shipping = subtotal === 0 ? 0 : subtotal >= 2999 ? 0 : 149;
    return { count, subtotal, shipping, total: subtotal + shipping };
  }

  function updateCartUI() {
    const { count, subtotal, shipping, total } = getCartTotals();
    document.querySelectorAll('[data-cart-badge]').forEach((el) => {
      el.textContent = count;
      el.classList.toggle('hidden', count === 0);
    });

    const body = document.getElementById('nexivo-cart-items');
    const summary = document.getElementById('nexivo-cart-summary');
    if (!body || !summary) return;

    const cart = getCart();
    if (cart.length === 0) {
      body.innerHTML = `
        <div class="flex flex-col items-center justify-center text-center py-16 px-4">
          <div class="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
            <svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2 9m12-9l2 9M9 21a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z"/></svg>
          </div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white mb-1">Your cart is empty</h3>
          <p class="text-sm text-slate-500 dark:text-slate-400 mb-6">Explore our flagship audio, wearables, hubs & AI kits.</p>
          <a href="/shop.html" class="btn-primary text-sm">Browse Catalog</a>
        </div>
      `;
      summary.innerHTML = '';
      return;
    }

    body.innerHTML = cart
      .map(
        (item) => `
      <div class="flex gap-3.5 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
        <a href="/product.html?${item.slug ? `slug=${encodeURIComponent(item.slug)}` : `id=${item.id}`}" class="w-20 h-20 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
          <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" class="w-full h-full object-cover"/>
        </a>
        <div class="flex-1 min-w-0">
          <div class="flex items-start justify-between gap-2">
            <a href="/product.html?${item.slug ? `slug=${encodeURIComponent(item.slug)}` : `id=${item.id}`}" class="text-sm font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 line-clamp-1">${escapeHtml(item.name)}</a>
            <button type="button" onclick="Nexivo.removeFromCart(${item.id})" class="text-slate-400 hover:text-rose-500 transition-colors p-0.5" aria-label="Remove item">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${escapeHtml(item.category_name || 'Tech Gear')}</p>
          <div class="flex items-center justify-between mt-3">
            <div class="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
              <button type="button" onclick="Nexivo.updateCartQty(${item.id}, -1)" class="w-7 h-7 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-indigo-600 font-bold">−</button>
              <span class="w-7 text-center text-xs font-semibold tabular-nums">${item.quantity}</span>
              <button type="button" onclick="Nexivo.updateCartQty(${item.id}, 1)" class="w-7 h-7 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-indigo-600 font-bold">+</button>
            </div>
            <span class="text-sm font-bold text-slate-900 dark:text-white tabular-nums">${formatPrice(item.price * item.quantity)}</span>
          </div>
        </div>
      </div>`
      )
      .join('');

    const freeShipLeft = Math.max(0, 2999 - subtotal);
    summary.innerHTML = `
      <div class="space-y-3">
        ${
          freeShipLeft > 0
            ? `<div class="text-xs bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-3 py-2 rounded-lg font-medium">Add <strong>${formatPrice(freeShipLeft)}</strong> more for <strong>Free Express Shipping</strong></div>`
            : `<div class="text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-3 py-2 rounded-lg font-medium">You unlocked <strong>Free Express Shipping!</strong></div>`
        }
        <div class="flex justify-between text-sm text-slate-600 dark:text-slate-400">
          <span>Subtotal</span>
          <span class="font-semibold text-slate-900 dark:text-white tabular-nums">${formatPrice(subtotal)}</span>
        </div>
        <div class="flex justify-between text-sm text-slate-600 dark:text-slate-400">
          <span>Shipping</span>
          <span class="font-semibold text-slate-900 dark:text-white tabular-nums">${shipping === 0 ? 'FREE' : formatPrice(shipping)}</span>
        </div>
        <div class="flex justify-between text-base font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-800">
          <span>Total</span>
          <span class="tabular-nums">${formatPrice(total)}</span>
        </div>
        <a href="/checkout.html" class="btn-primary w-full py-3 mt-1">Proceed to Checkout</a>
      </div>
    `;
  }

  function openCartDrawer() {
    const backdrop = document.getElementById('nexivo-cart-backdrop');
    const panel = document.getElementById('nexivo-cart-panel');
    if (!backdrop || !panel) return;
    backdrop.classList.remove('hidden');
    requestAnimationFrame(() => {
      backdrop.classList.remove('opacity-0');
      panel.classList.remove('translate-x-full');
    });
    document.body.style.overflow = 'hidden';
  }

  function closeCartDrawer() {
    const backdrop = document.getElementById('nexivo-cart-backdrop');
    const panel = document.getElementById('nexivo-cart-panel');
    if (!backdrop || !panel) return;
    backdrop.classList.add('opacity-0');
    panel.classList.add('translate-x-full');
    setTimeout(() => backdrop.classList.add('hidden'), 280);
    document.body.style.overflow = '';
  }

  // Auth cache
  let currentAuth = { authenticated: false, role: null, user: null };
  async function loadAuth() {
    try {
      currentAuth = await api('/api/auth/me');
    } catch {
      currentAuth = { authenticated: false, role: null, user: null };
    }
    updateAuthNav();
    return currentAuth;
  }

  function updateAuthNav() {
    const slot = document.getElementById('nexivo-auth-slot');
    const mobileSlot = document.getElementById('nexivo-mobile-auth');
    if (currentAuth.authenticated && currentAuth.role === 'user') {
      const first = (currentAuth.user?.name || 'User').split(' ')[0];
      const html = `
        <a href="/account.html" class="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-indigo-400 transition-colors">
          <span class="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-600 to-cyan-500 text-white flex items-center justify-center text-[11px] font-bold">${escapeHtml(first.charAt(0).toUpperCase())}</span>
          <span>${escapeHtml(first)}</span>
        </a>`;
      if (slot) slot.innerHTML = html;
      if (mobileSlot) mobileSlot.innerHTML = `<a href="/account.html" class="btn-secondary w-full">My Account (${escapeHtml(first)})</a>`;
    } else {
      const html = `<a href="/account.html" class="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Sign In</a>`;
      if (slot) slot.innerHTML = html;
      if (mobileSlot) mobileSlot.innerHTML = `<a href="/account.html" class="btn-primary w-full">Sign In / Register</a>`;
    }
  }

  // Render Navbar, Cart Drawer & Footer (strictly Customer/Public pages only; Admin has its own separate portal chrome)
  function injectChrome() {
    const activePage = document.body.dataset.page || '';
    if (activePage === 'admin') {
      applyTheme(getTheme());
      return;
    }
    const navLink = (href, label, key) => {
      const isActive = activePage === key;
      return `<a href="${href}" class="px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
        isActive
          ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/90 dark:bg-indigo-950/60'
          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
      }">${label}</a>`;
    };

    const headerTarget = document.getElementById('nexivo-header');
    if (headerTarget) {
      headerTarget.innerHTML = `
        <header class="sticky top-0 z-50 glass-nav border-b border-slate-200/70 dark:border-slate-800/80 transition-colors">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="flex items-center justify-between h-16 sm:h-[70px] gap-4">
              <a href="/" aria-label="Nexivo Home" class="shrink-0">
                ${brandLogoHtml()}
              </a>

              <nav class="hidden md:flex items-center gap-1" aria-label="Primary Navigation">
                ${navLink('/', 'Home', 'home')}
                ${navLink('/shop.html', 'Shop', 'shop')}
                ${navLink('/blogs.html', 'Tech Blogs', 'blogs')}
              </nav>

              <div class="flex items-center gap-2 sm:gap-2.5">
                <button type="button" onclick="Nexivo.toggleTheme()" aria-label="Toggle light and dark theme" title="Toggle Light / Dark Mode"
                  class="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center hover:border-indigo-400 transition-colors">
                  <span data-theme-icon></span>
                </button>

                <button type="button" onclick="Nexivo.openCartDrawer()" aria-label="Open shopping cart"
                  class="relative w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition-colors">
                  <svg class="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2 9m12-9l2 9M9 21a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z"/></svg>
                  <span data-cart-badge class="hidden absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 text-white text-[10px] font-bold flex items-center justify-center shadow">0</span>
                </button>

                <div id="nexivo-auth-slot">
                  <a href="/account.html" class="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-indigo-400 transition-colors">Sign In</a>
                </div>

                <button type="button" id="nexivo-menu-btn" aria-label="Open mobile menu"
                  class="md:hidden w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200">
                  <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
                </button>
              </div>
            </div>
          </div>

          <!-- Mobile Navigation Drawer -->
          <div id="nexivo-mobile-menu" class="hidden md:hidden border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-2">
            <a href="/" class="block px-4 py-2.5 rounded-xl text-sm font-semibold ${activePage === 'home' ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-200'}">Home</a>
            <a href="/shop.html" class="block px-4 py-2.5 rounded-xl text-sm font-semibold ${activePage === 'shop' ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-200'}">Shop Catalog</a>
            <a href="/blogs.html" class="block px-4 py-2.5 rounded-xl text-sm font-semibold ${activePage === 'blogs' ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-200'}">Technical Blogs</a>
            <div id="nexivo-mobile-auth" class="pt-2 border-t border-slate-200 dark:border-slate-800">
              <a href="/account.html" class="btn-primary w-full">Sign In / Register</a>
            </div>
          </div>
        </header>
      `;

      const menuBtn = document.getElementById('nexivo-menu-btn');
      const mobileMenu = document.getElementById('nexivo-mobile-menu');
      menuBtn?.addEventListener('click', () => mobileMenu?.classList.toggle('hidden'));
    }

    // Cart Drawer Markup
    if (!document.getElementById('nexivo-cart-backdrop')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div id="nexivo-cart-backdrop" class="hidden fixed inset-0 z-[80] bg-slate-950/50 backdrop-blur-sm opacity-0 transition-opacity duration-300" onclick="Nexivo.closeCartDrawer()">
          <aside id="nexivo-cart-panel" onclick="event.stopPropagation()" class="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col transform translate-x-full transition-transform duration-300">
            <div class="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 class="text-base font-bold text-slate-900 dark:text-white">Your Shopping Cart</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">Free express shipping over ₹2,999</p>
              </div>
              <button type="button" onclick="Nexivo.closeCartDrawer()" aria-label="Close cart" class="w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500">
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            <div id="nexivo-cart-items" class="flex-1 overflow-y-auto p-5 space-y-3 custom-scroll"></div>
            <div id="nexivo-cart-summary" class="p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50"></div>
          </aside>
        </div>
      `;
      document.body.appendChild(wrap);
    }

    const footerTarget = document.getElementById('nexivo-footer');
    if (footerTarget) {
      footerTarget.innerHTML = `
        <footer class="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950 mt-20">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
              <div class="space-y-4">
                <a href="/" aria-label="Nexivo">${brandLogoHtml()}</a>
                <p class="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Precision-engineered audio, wearables, Thunderbolt docks, and Edge AI hardware—paired with deep technical guides.
                </p>
                <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span class="inline-flex w-2 h-2 rounded-full bg-emerald-500"></span>
                  SEO-indexed for Google &amp; Bing Search
                </div>
              </div>

              <div>
                <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-4">Store</h3>
                <ul class="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                  <li><a href="/shop.html" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">All Products</a></li>
                  <li><a href="/shop.html?category=audio-anc" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Audio &amp; ANC</a></li>
                  <li><a href="/shop.html?category=smart-wearables" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Smart Wearables</a></li>
                  <li><a href="/shop.html?category=laptops-hubs" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Laptops &amp; Hubs</a></li>
                  <li><a href="/shop.html?category=ai-compute" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">AI &amp; Compute</a></li>
                </ul>
              </div>

              <div>
                <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-4">Technical Blogs</h3>
                <ul class="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                  <li><a href="/blogs.html" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">All Engineering Guides</a></li>
                  <li><a href="/blog.html?slug=edge-ai-on-device-npu-guide" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Edge AI &amp; On-Device NPUs</a></li>
                  <li><a href="/blog.html?slug=usb4-v2-thunderbolt-5-guide" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">USB4 v2 &amp; Thunderbolt 5</a></li>
                  <li><a href="/blog.html?slug=spatial-audio-hybrid-anc-architecture" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Hybrid ANC &amp; Spatial Audio</a></li>
                </ul>
              </div>

              <div>
                <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-4">Account &amp; SEO</h3>
                <ul class="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                  <li><a href="/account.html" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Customer Sign In / Register</a></li>
                  <li><a href="/checkout.html" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Checkout</a></li>
                  <li><a href="/sitemap.xml" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">XML Sitemap</a></li>
                  <li><a href="/robots.txt" class="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Robots.txt</a></li>
                </ul>
              </div>
            </div>

            <div class="mt-12 pt-6 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
              <p>© ${new Date().getFullYear()} <strong>Nexivo</strong>. Built with HTML, Tailwind CSS, JavaScript, Node.js &amp; SQLite.</p>
              <p>Fast, mobile-ready &amp; optimized for Google and Bing Search.</p>
            </div>
          </div>
        </footer>
      `;
    }

    applyTheme(getTheme());
    updateCartUI();
  }

  // Product card renderer used across Home, Shop, Product related items
  function productCardHtml(p) {
    const off = discountPercent(p.price, p.compare_price);
    const inStock = Number(p.stock) > 0;
    const payload = escapeHtml(JSON.stringify({
      id: p.id,
      slug: p.slug,
      name: p.name,
      price: p.price,
      image_url: p.image_url,
      category_name: p.category_name,
    }));

    return `
      <article class="card-surface group overflow-hidden flex flex-col hover:-translate-y-1.5 hover:border-indigo-300 dark:hover:border-indigo-700/80">
        <a href="/product.html?slug=${encodeURIComponent(p.slug)}" class="relative block aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-800">
          <img src="${escapeHtml(p.image_url || '/assets/images/hero-tech.jpg')}" alt="${escapeHtml(p.name)} — ${escapeHtml(p.category_name || 'Nexivo')}" loading="lazy"
            class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"/>
          <div class="absolute top-3 left-3 flex flex-wrap gap-1.5">
            ${p.badge ? `<span class="badge-pill bg-slate-900/90 text-white backdrop-blur-sm text-[11px] px-2.5 py-0.5">${escapeHtml(p.badge)}</span>` : ''}
            ${off > 0 ? `<span class="badge-pill bg-emerald-500 text-white text-[11px] px-2 py-0.5">-${off}%</span>` : ''}
          </div>
          ${!inStock ? `<div class="absolute inset-0 bg-slate-950/60 flex items-center justify-center"><span class="badge-pill bg-white text-slate-900">Out of Stock</span></div>` : ''}
        </a>
        <div class="p-4 sm:p-5 flex flex-col flex-1">
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <a href="/shop.html?category=${encodeURIComponent(p.category_slug || '')}" class="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 hover:underline">${escapeHtml(p.category_name || 'Tech')}</a>
            <span class="inline-flex items-center gap-1 text-xs font-semibold text-amber-500">
              ★ <span class="text-slate-600 dark:text-slate-400 tabular-nums">${Number(p.rating || 4.8).toFixed(1)}</span>
            </span>
          </div>
          <a href="/product.html?slug=${encodeURIComponent(p.slug)}" class="text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-1 mb-1">
            ${escapeHtml(p.name)}
          </a>
          <p class="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mb-4 flex-1">${escapeHtml(p.description || '')}</p>
          <div class="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <div>
              <div class="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight">${formatPrice(p.price)}</div>
              ${p.compare_price ? `<div class="text-xs text-slate-400 line-through tabular-nums">${formatPrice(p.compare_price)}</div>` : ''}
            </div>
            <button type="button" ${!inStock ? 'disabled' : ''} data-add-product="${payload}" onclick="Nexivo.addToCart(JSON.parse(this.dataset.addProduct))"
              class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-xs font-semibold px-3.5 py-2.5 transition-all duration-200 active:scale-95 disabled:opacity-40">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>
              Add
            </button>
          </div>
        </div>
      </article>
    `;
  }

  // Scroll Reveal Observer
  function observeReveals() {
    const els = document.querySelectorAll('.reveal:not(.is-visible)');
    if (!('IntersectionObserver' in window)) {
      els.forEach((e) => e.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    els.forEach((e) => io.observe(e));
  }

  // Escape closes cart drawer
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCartDrawer();
  });

  // Boot shared chrome on DOMContentLoaded
  document.addEventListener('DOMContentLoaded', () => {
    injectChrome();
    observeReveals();
    loadAuth();
  });

  window.Nexivo = {
    getTheme,
    applyTheme,
    toggleTheme,
    escapeHtml,
    formatPrice,
    discountPercent,
    brandLogoHtml,
    api,
    getToken,
    setToken,
    showToast,
    getCart,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    getCartTotals,
    openCartDrawer,
    closeCartDrawer,
    loadAuth,
    getAuth: () => currentAuth,
    productCardHtml,
    observeReveals,
  };
})();
