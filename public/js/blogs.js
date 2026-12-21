/* Blogs Listing Page */
document.addEventListener('DOMContentLoaded', async () => {
  const featuredEl = document.getElementById('blogs-featured');
  const grid = document.getElementById('blogs-grid');
  const searchInput = document.getElementById('blogs-search');
  const pillsWrap = document.getElementById('blogs-categories');

  let allBlogs = [];
  let activeCat = 'all';

  async function fetchBlogs() {
    allBlogs = await Nexivo.api('/api/blogs');
    const cats = ['all', ...new Set(allBlogs.map((b) => b.category))];
    if (pillsWrap) {
      pillsWrap.innerHTML = cats
        .map(
          (c) => `
        <button type="button" data-cat="${Nexivo.escapeHtml(c)}" class="px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeCat === c
              ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white shadow-glow'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
          }">${c === 'all' ? 'All Topics' : Nexivo.escapeHtml(c)}</button>`
        )
        .join('');
      pillsWrap.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCat = btn.dataset.cat;
          fetchBlogsRender();
        });
      });
    }
    render();
  }

  function fetchBlogsRender() {
    pillsWrap?.querySelectorAll('button').forEach((btn) => {
      const isAct = btn.dataset.cat === activeCat;
      btn.className = `px-4 py-2 rounded-xl text-xs font-bold transition-all ${
        isAct
          ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white shadow-glow'
          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
      }`;
    });
    render();
  }

  function render() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const filtered = allBlogs.filter((b) => {
      const matchCat = activeCat === 'all' || b.category === activeCat;
      const matchQ =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.excerpt.toLowerCase().includes(q) ||
        b.meta_keywords.toLowerCase().includes(q);
      return matchCat && matchQ;
    });

    if (featuredEl) {
      if (filtered.length > 0 && activeCat === 'all' && !q) {
        const f = filtered[0];
        featuredEl.classList.remove('hidden');
        featuredEl.innerHTML = `
          <a href="/blog.html?slug=${encodeURIComponent(f.slug)}" class="card-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12 group hover:border-indigo-400 dark:hover:border-indigo-600">
            <div class="lg:col-span-7 aspect-[16/10] lg:aspect-auto overflow-hidden bg-slate-100 dark:bg-slate-800">
              <img src="${Nexivo.escapeHtml(f.image_url)}" alt="${Nexivo.escapeHtml(f.title)}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"/>
            </div>
            <div class="lg:col-span-5 p-7 sm:p-9 flex flex-col justify-center">
              <div class="flex items-center gap-2 mb-3">
                <span class="badge-pill bg-indigo-600 text-white text-[11px]">Featured Guide</span>
                <span class="badge-pill bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px]">${Nexivo.escapeHtml(f.category)}</span>
              </div>
              <h2 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-tight mb-3">${Nexivo.escapeHtml(f.title)}</h2>
              <p class="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-5">${Nexivo.escapeHtml(f.excerpt)}</p>
              <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-4 border-t border-slate-200/80 dark:border-slate-800">
                <span>${Nexivo.escapeHtml(f.author)}</span>
                <span class="font-semibold text-indigo-600 dark:text-cyan-400">${Nexivo.escapeHtml(f.read_time)} →</span>
              </div>
            </div>
          </a>`;
      } else {
        featuredEl.classList.add('hidden');
        featuredEl.innerHTML = '';
      }
    }

    if (!grid) return;
    if (filtered.length === 0) {
      grid.innerHTML = `<div class="col-span-full card-surface p-12 text-center text-sm text-slate-500">No articles match your search.</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map(
        (b) => `
      <article class="card-surface overflow-hidden flex flex-col group hover:-translate-y-1.5 hover:border-indigo-300 dark:hover:border-indigo-700">
        <a href="/blog.html?slug=${encodeURIComponent(b.slug)}" class="block aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
          <img src="${Nexivo.escapeHtml(b.image_url)}" alt="${Nexivo.escapeHtml(b.title)}" loading="lazy" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"/>
        </a>
        <div class="p-6 flex flex-col flex-1">
          <div class="flex items-center gap-2 text-xs mb-3">
            <span class="badge-pill bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5">${Nexivo.escapeHtml(b.category)}</span>
            <span class="text-slate-400">·</span>
            <span class="text-slate-500 dark:text-slate-400">${Nexivo.escapeHtml(b.read_time)}</span>
          </div>
          <a href="/blog.html?slug=${encodeURIComponent(b.slug)}" class="text-lg font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-snug mb-2">${Nexivo.escapeHtml(b.title)}</a>
          <p class="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1 mb-4">${Nexivo.escapeHtml(b.excerpt)}</p>
          <div class="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <span>${Nexivo.escapeHtml(b.published_at)}</span>
            <a href="/blog.html?slug=${encodeURIComponent(b.slug)}" class="font-bold text-indigo-600 dark:text-cyan-400 group-hover:underline">Read Article →</a>
          </div>
        </div>
      </article>`
      )
      .join('');
  }

  searchInput?.addEventListener('input', render);
  await fetchBlogs();
});
