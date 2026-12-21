/* Product Detail Page Logic */
document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const key = params.get('slug') || params.get('id');
  const root = document.getElementById('product-detail-root');
  const relatedGrid = document.getElementById('related-products-grid');
  const breadcrumb = document.getElementById('product-breadcrumb');

  if (!key) {
    window.location.href = '/shop.html';
    return;
  }

  try {
    const { product, related } = await Nexivo.api(`/api/products/${encodeURIComponent(key)}`);
    const off = Nexivo.discountPercent(product.price, product.compare_price);
    const inStock = Number(product.stock) > 0;

    document.title = `${product.name} | Nexivo`;

    if (breadcrumb) {
      breadcrumb.innerHTML = `
        <a href="/" class="hover:text-indigo-600 dark:hover:text-indigo-400">Home</a>
        <span>/</span>
        <a href="/shop.html?category=${encodeURIComponent(product.category_slug)}" class="hover:text-indigo-600 dark:hover:text-indigo-400">${Nexivo.escapeHtml(product.category_name)}</a>
        <span>/</span>
        <span class="text-slate-900 dark:text-white font-semibold truncate">${Nexivo.escapeHtml(product.name)}</span>
      `;
    }

    const specsRows = (product.specs || [])
      .map(
        (s) => `
      <div class="flex items-center justify-between py-3 border-b border-slate-200/70 dark:border-slate-800 last:border-0 text-sm">
        <span class="text-slate-500 dark:text-slate-400">${Nexivo.escapeHtml(s.label)}</span>
        <span class="font-semibold text-slate-900 dark:text-white text-right">${Nexivo.escapeHtml(s.value)}</span>
      </div>`
      )
      .join('');

    root.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start animate-fade-in">
        <div class="lg:col-span-6">
          <div class="card-surface overflow-hidden p-2">
            <div class="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
              <img src="${Nexivo.escapeHtml(product.image_url)}" alt="${Nexivo.escapeHtml(product.name)}" class="w-full h-full object-cover"/>
              <div class="absolute top-4 left-4 flex gap-2">
                ${product.badge ? `<span class="badge-pill bg-slate-900/90 text-white">${Nexivo.escapeHtml(product.badge)}</span>` : ''}
                ${off > 0 ? `<span class="badge-pill bg-emerald-500 text-white">Save ${off}%</span>` : ''}
              </div>
            </div>
          </div>
          <div class="grid grid-cols-3 gap-3 mt-4">
            <div class="card-surface p-3.5 text-center">
              <div class="text-xs font-bold text-slate-900 dark:text-white">Free Delivery</div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">Orders ₹2,999+</div>
            </div>
            <div class="card-surface p-3.5 text-center">
              <div class="text-xs font-bold text-slate-900 dark:text-white">1-Yr Warranty</div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">Nexivo Care+</div>
            </div>
            <div class="card-surface p-3.5 text-center">
              <div class="text-xs font-bold text-slate-900 dark:text-white">7-Day Return</div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">Hassle-free</div>
            </div>
          </div>
        </div>

        <div class="lg:col-span-6 space-y-6">
          <div>
            <div class="flex items-center gap-3 mb-2">
              <a href="/shop.html?category=${encodeURIComponent(product.category_slug)}" class="badge-pill bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">${Nexivo.escapeHtml(product.category_name)}</a>
              <span class="text-xs font-mono text-slate-400">SKU: ${Nexivo.escapeHtml(product.sku || `NX-${product.id}`)}</span>
            </div>
            <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white leading-tight">${Nexivo.escapeHtml(product.name)}</h1>
            <div class="flex items-center gap-3 mt-3 text-sm">
              <span class="text-amber-500 font-bold">★★★★★</span>
              <span class="font-bold text-slate-900 dark:text-white">${Number(product.rating).toFixed(1)}</span>
              <span class="text-slate-400">·</span>
              <span class="text-slate-500 dark:text-slate-400">${product.review_count} verified reviews</span>
              <span class="text-slate-400">·</span>
              <span class="font-semibold ${inStock ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}">${inStock ? `${product.stock} in stock` : 'Out of stock'}</span>
            </div>
          </div>

          <div class="flex items-baseline gap-3">
            <span class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums">${Nexivo.formatPrice(product.price)}</span>
            ${product.compare_price ? `<span class="text-lg text-slate-400 line-through tabular-nums">${Nexivo.formatPrice(product.compare_price)}</span>` : ''}
            ${off > 0 ? `<span class="badge-pill bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">${off}% OFF</span>` : ''}
          </div>

          <p class="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">${Nexivo.escapeHtml(product.description)}</p>

          <div class="flex flex-wrap items-center gap-3 pt-2">
            <div class="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 h-12">
              <button type="button" id="qty-minus" class="w-11 h-full flex items-center justify-center font-bold text-lg text-slate-600 dark:text-slate-300 hover:text-indigo-600">−</button>
              <span id="qty-val" class="w-10 text-center font-bold tabular-nums">1</span>
              <button type="button" id="qty-plus" class="w-11 h-full flex items-center justify-center font-bold text-lg text-slate-600 dark:text-slate-300 hover:text-indigo-600">+</button>
            </div>
            <button type="button" id="add-to-cart-main" ${!inStock ? 'disabled' : ''} class="btn-primary h-12 flex-1 min-w-[200px] text-sm">
              ${inStock ? 'Add to Cart' : 'Out of Stock'}
            </button>
          </div>

          ${
            specsRows
              ? `<div class="card-surface p-5">
                  <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">Technical Specifications</h2>
                  ${specsRows}
                </div>`
              : ''
          }
        </div>
      </div>
    `;

    let qty = 1;
    const qtyEl = document.getElementById('qty-val');
    document.getElementById('qty-minus')?.addEventListener('click', () => {
      qty = Math.max(1, qty - 1);
      if (qtyEl) qtyEl.textContent = qty;
    });
    document.getElementById('qty-plus')?.addEventListener('click', () => {
      qty = Math.min(Math.max(1, product.stock), qty + 1);
      if (qtyEl) qtyEl.textContent = qty;
    });
    document.getElementById('add-to-cart-main')?.addEventListener('click', () => {
      Nexivo.addToCart(product, qty);
    });

    if (relatedGrid) {
      relatedGrid.innerHTML = related.length
        ? related.map((p) => Nexivo.productCardHtml(p)).join('')
        : `<p class="col-span-full text-sm text-slate-500">No related items yet.</p>`;
    }
  } catch (err) {
    root.innerHTML = `
      <div class="card-surface p-12 text-center">
        <h1 class="text-2xl font-bold mb-2">Product Not Found</h1>
        <p class="text-sm text-slate-500 mb-6">${Nexivo.escapeHtml(err.message)}</p>
        <a href="/shop.html" class="btn-primary">Back to Shop</a>
      </div>
    `;
  }
});
