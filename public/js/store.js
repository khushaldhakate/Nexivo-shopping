/* Home & Shop Catalog Logic */
document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'home') initHome();
  if (page === 'shop') initShop();
});

const CATEGORY_ICONS = {
  headphones: '<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 18v-6a9 9 0 0118 0v6"/><path stroke-linecap="round" stroke-linejoin="round" d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z"/></svg>',
  watch: '<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6"/><path stroke-linecap="round" stroke-linejoin="round" d="M9 6l.5-3h5L15 6M9 18l.5 3h5l.5-3M12 10v2l1.5 1.5"/></svg>',
  laptop: '<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="2"/><path stroke-linecap="round" d="M2 20h20"/></svg>',
  cpu: '<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="6" y="6" width="12" height="12" rx="2"/><path stroke-linecap="round" d="M9 1v3m6-3v3M9 20v3m6-3v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>',
  keyboard: '<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><path stroke-linecap="round" d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/></svg>',
  home: '<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 12l9-9 9 9M5 10v10a1 1 0 001 1h3m10-11v10a1 1 0 01-1 1h-3m-6 0v-5h4v5"/></svg>',
};

async function initHome() {
  const catGrid = document.getElementById('home-categories');
  const prodGrid = document.getElementById('home-featured-products');
  const blogGrid = document.getElementById('home-blogs');
  const heroSearch = document.getElementById('home-search-form');

  heroSearch?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('home-search-input')?.value.trim();
    window.location.href = q ? `/shop.html?q=${encodeURIComponent(q)}` : '/shop.html';
  });

  // Categories
  try {
    const categories = await Nexivo.api('/api/categories');
    if (catGrid) {
      catGrid.innerHTML = categories
        .map(
          (c) => `
          <a href="/shop.html?category=${encodeURIComponent(c.slug)}" class="card-surface p-5 group hover:-translate-y-1 hover:border-indigo-400 dark:hover:border-indigo-600 flex flex-col gap-3">
            <div class="flex items-center justify-between">
              <div class="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500/15 to-cyan-500/15 text-indigo-600 dark:text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                ${CATEGORY_ICONS[c.icon] || CATEGORY_ICONS.cpu}
              </div>
              <span class="text-xs font-semibold text-slate-400 dark:text-slate-500 tabular-nums">${c.product_count} item${c.product_count === 1 ? '' : 's'}</span>
            </div>
            <div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">${Nexivo.escapeHtml(c.name)}</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">${Nexivo.escapeHtml(c.description || '')}</p>
            </div>
          </a>`
        )
        .join('');
    }
  } catch (err) {
    console.error(err);
  }

  // Featured Products
  try {
    const products = await Nexivo.api('/api/products?featured=1');
    if (prodGrid) {
      prodGrid.innerHTML = products.slice(0, 8).map((p) => Nexivo.productCardHtml(p)).join('');
    }
  } catch (err) {
    if (prodGrid) prodGrid.innerHTML = `<p class="col-span-full text-center text-sm text-rose-500">Could not load products.</p>`;
  }

  // Latest Tech Blogs
  try {
    const blogs = await Nexivo.api('/api/blogs');
    if (blogGrid) {
      blogGrid.innerHTML = blogs
        .slice(0, 3)
        .map(
          (b) => `
          <article class="card-surface overflow-hidden group flex flex-col hover:-translate-y-1.5 hover:border-indigo-300 dark:hover:border-indigo-700">
            <a href="/blog.html?slug=${encodeURIComponent(b.slug)}" class="block aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
              <img src="${Nexivo.escapeHtml(b.image_url)}" alt="${Nexivo.escapeHtml(b.title)}" loading="lazy"
                class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"/>
            </a>
            <div class="p-5 flex flex-col flex-1">
              <div class="flex items-center gap-2 text-xs mb-2.5">
                <span class="badge-pill bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5">${Nexivo.escapeHtml(b.category)}</span>
                <span class="text-slate-400">·</span>
                <span class="text-slate-500 dark:text-slate-400">${Nexivo.escapeHtml(b.read_time)}</span>
              </div>
              <a href="/blog.html?slug=${encodeURIComponent(b.slug)}" class="text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-snug mb-2 line-clamp-2">${Nexivo.escapeHtml(b.title)}</a>
              <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 flex-1 mb-4">${Nexivo.escapeHtml(b.excerpt)}</p>
              <a href="/blog.html?slug=${encodeURIComponent(b.slug)}" class="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-cyan-400 group-hover:gap-2.5 transition-all">
                Read Technical Guide <span>→</span>
              </a>
            </div>
          </article>`
        )
        .join('');
    }
  } catch (err) {
    console.error(err);
  }

  // Newsletter form
  const newsForm = document.getElementById('home-newsletter-form');
  newsForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('home-newsletter-email');
    const email = input?.value.trim();
    if (!email) return;
    try {
      const res = await Nexivo.api('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      Nexivo.showToast(res.message, 'success');
      newsForm.reset();
    } catch (err) {
      Nexivo.showToast(err.message, 'error');
    }
  });
}

async function initShop() {
  const params = new URLSearchParams(window.location.search);
  const state = {
    category: params.get('category') || 'all',
    q: params.get('q') || '',
    sort: params.get('sort') || 'featured',
    maxPrice: params.get('maxPrice') || '',
  };

  const pillsWrap = document.getElementById('shop-category-pills');
  const grid = document.getElementById('shop-products-grid');
  const countEl = document.getElementById('shop-count');
  const searchInput = document.getElementById('shop-search');
  const sortSelect = document.getElementById('shop-sort');
  const maxPriceInput = document.getElementById('shop-max-price');
  const maxPriceLabel = document.getElementById('shop-max-price-label');
  const clearBtn = document.getElementById('shop-clear-filters');

  if (searchInput) searchInput.value = state.q;
  if (sortSelect) sortSelect.value = state.sort;
  if (maxPriceInput && state.maxPrice) {
    maxPriceInput.value = state.maxPrice;
    if (maxPriceLabel) maxPriceLabel.textContent = Nexivo.formatPrice(state.maxPrice);
  }

  let categories = [];
  async function loadCategories() {
    categories = await Nexivo.api('/api/categories');
    renderCategoryPills();
  }

  function renderCategoryPills() {
    if (!pillsWrap) return;
    const allBtn = `
      <button type="button" data-cat="all" class="px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
        state.category === 'all'
          ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white shadow-glow'
          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
      }">All Categories</button>`;
    const catBtns = categories
      .map(
        (c) => `
      <button type="button" data-cat="${Nexivo.escapeHtml(c.slug)}" class="px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
          state.category === c.slug
            ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white shadow-glow'
            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
        }">${Nexivo.escapeHtml(c.name)} <span class="opacity-70 ml-0.5">(${c.product_count})</span></button>`
      )
      .join('');
    pillsWrap.innerHTML = allBtn + catBtns;

    pillsWrap.querySelectorAll('button[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.category = btn.dataset.cat;
        updateUrlAndLoad();
        renderCategoryPills();
      });
    });
  }

  function updateUrlAndLoad() {
    const qp = new URLSearchParams();
    if (state.category && state.category !== 'all') qp.set('category', state.category);
    if (state.q) qp.set('q', state.q);
    if (state.sort && state.sort !== 'featured') qp.set('sort', state.sort);
    if (state.maxPrice) qp.set('maxPrice', state.maxPrice);
    const qs = qp.toString();
    window.history.replaceState({}, '', qs ? `/shop.html?${qs}` : '/shop.html');
    loadProducts();
  }

  async function loadProducts() {
    if (!grid) return;
    grid.innerHTML = Array.from({ length: 8 })
      .map(
        () => `<div class="card-surface overflow-hidden"><div class="aspect-[4/3] skeleton"></div><div class="p-5 space-y-3"><div class="h-3 w-20 rounded skeleton"></div><div class="h-5 w-3/4 rounded skeleton"></div><div class="h-3 w-full rounded skeleton"></div></div></div>`
      )
      .join('');

    const qp = new URLSearchParams();
    if (state.category !== 'all') qp.set('category', state.category);
    if (state.q) qp.set('q', state.q);
    if (state.sort) qp.set('sort', state.sort);
    if (state.maxPrice) qp.set('maxPrice', state.maxPrice);

    try {
      const products = await Nexivo.api(`/api/products?${qp.toString()}`);
      if (countEl) {
        countEl.textContent = `${products.length} product${products.length === 1 ? '' : 's'} found`;
      }
      if (products.length === 0) {
        grid.innerHTML = `
          <div class="col-span-full card-surface p-12 text-center">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white mb-2">No products match your filters</h3>
            <p class="text-sm text-slate-500 dark:text-slate-400 mb-5">Try clearing search terms or expanding your price range.</p>
            <button type="button" onclick="document.getElementById('shop-clear-filters')?.click()" class="btn-primary">Reset Filters</button>
          </div>`;
        return;
      }
      grid.innerHTML = products.map((p) => Nexivo.productCardHtml(p)).join('');
    } catch (err) {
      grid.innerHTML = `<p class="col-span-full text-center text-rose-500 py-10">${Nexivo.escapeHtml(err.message)}</p>`;
    }
  }

  let debounceTimer;
  searchInput?.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.q = searchInput.value.trim();
      updateUrlAndLoad();
    }, 260);
  });

  sortSelect?.addEventListener('change', () => {
    state.sort = sortSelect.value;
    updateUrlAndLoad();
  });

  maxPriceInput?.addEventListener('input', () => {
    const val = Number(maxPriceInput.value);
    if (val >= 35000) {
      state.maxPrice = '';
      if (maxPriceLabel) maxPriceLabel.textContent = 'Any';
    } else {
      state.maxPrice = String(val);
      if (maxPriceLabel) maxPriceLabel.textContent = Nexivo.formatPrice(val);
    }
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(updateUrlAndLoad, 200);
  });

  clearBtn?.addEventListener('click', () => {
    state.category = 'all';
    state.q = '';
    state.sort = 'featured';
    state.maxPrice = '';
    if (searchInput) searchInput.value = '';
    if (sortSelect) sortSelect.value = 'featured';
    if (maxPriceInput) maxPriceInput.value = '35000';
    if (maxPriceLabel) maxPriceLabel.textContent = 'Any';
    renderCategoryPills();
    updateUrlAndLoad();
  });

  await loadCategories();
  await loadProducts();
}
