/* Blog Article Reader */
document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('slug') || 'edge-ai-on-device-npu-guide';
  const root = document.getElementById('blog-article-root');
  const tocEl = document.getElementById('blog-toc');
  const relatedEl = document.getElementById('blog-related');
  const progressBar = document.getElementById('reading-progress');

  // Reading progress indicator
  window.addEventListener('scroll', () => {
    if (!progressBar) return;
    const total = document.documentElement.scrollHeight - window.innerHeight;
    const pct = total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0;
    progressBar.style.width = `${pct}%`;
  });

  try {
    const { blog, related } = await Nexivo.api(`/api/blogs/${encodeURIComponent(slug)}`);
    document.title = blog.meta_title || `${blog.title} | Nexivo Tech Blog`;

    root.innerHTML = `
      <header class="mb-8 animate-fade-in">
        <div class="flex flex-wrap items-center gap-2 text-xs mb-4">
          <a href="/blogs.html" class="text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 font-semibold">← All Tech Blogs</a>
          <span class="text-slate-400">/</span>
          <span class="badge-pill bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">${Nexivo.escapeHtml(blog.category)}</span>
          <span class="text-slate-500 dark:text-slate-400">· ${Nexivo.escapeHtml(blog.read_time)}</span>
        </div>
        <h1 class="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 dark:text-white leading-tight mb-4">${Nexivo.escapeHtml(blog.title)}</h1>
        <p class="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed mb-6">${Nexivo.escapeHtml(blog.excerpt)}</p>
        <div class="flex flex-wrap items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div class="flex items-center gap-3">
            <span class="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-600 to-cyan-500 text-white flex items-center justify-center font-bold text-xs">${Nexivo.escapeHtml((blog.author || 'N').charAt(0))}</span>
            <div>
              <div class="font-semibold text-slate-900 dark:text-white">${Nexivo.escapeHtml(blog.author)}</div>
              <div class="text-xs">Published ${Nexivo.escapeHtml(blog.published_at)}</div>
            </div>
          </div>
          <button type="button" id="share-article-btn" class="btn-secondary text-xs py-2 px-3.5">Copy Article Link</button>
        </div>
      </header>

      <figure class="mb-10 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-soft">
        <img src="${Nexivo.escapeHtml(blog.image_url)}" alt="${Nexivo.escapeHtml(blog.title)}" class="w-full aspect-[16/9] object-cover"/>
      </figure>

      <div class="article-prose" id="article-content-body">
        ${blog.content}
      </div>

      <div class="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800">
        <div class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Keywords &amp; Topics</div>
        <div class="flex flex-wrap gap-2">
          ${blog.meta_keywords
            .split(',')
            .map((k) => `<span class="badge-pill bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs">${Nexivo.escapeHtml(k.trim())}</span>`)
            .join('')}
        </div>
      </div>
    `;

    document.getElementById('share-article-btn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        Nexivo.showToast('Article link copied to clipboard!', 'success');
      } catch {
        Nexivo.showToast('Copy the URL from your browser bar.', 'info');
      }
    });

    // Build Table of Contents from h2 headings
    if (tocEl) {
      const headings = root.querySelectorAll('#article-content-body h2[id]');
      if (headings.length > 0) {
        tocEl.innerHTML = Array.from(headings)
          .map(
            (h) =>
              `<a href="#${h.id}" class="block text-sm text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-cyan-400 py-1.5 border-l-2 border-transparent hover:border-indigo-500 pl-3 transition-colors">${Nexivo.escapeHtml(h.textContent)}</a>`
          )
          .join('');
      }
    }

    if (relatedEl) {
      relatedEl.innerHTML = related
        .map(
          (r) => `
        <a href="/blog.html?slug=${encodeURIComponent(r.slug)}" class="card-surface overflow-hidden group flex flex-col hover:border-indigo-400">
          <div class="aspect-[16/9] overflow-hidden bg-slate-100 dark:bg-slate-800">
            <img src="${Nexivo.escapeHtml(r.image_url)}" alt="${Nexivo.escapeHtml(r.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"/>
          </div>
          <div class="p-4">
            <div class="text-xs font-semibold text-indigo-600 dark:text-cyan-400 mb-1">${Nexivo.escapeHtml(r.category)} · ${Nexivo.escapeHtml(r.read_time)}</div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 line-clamp-2">${Nexivo.escapeHtml(r.title)}</h3>
          </div>
        </a>`
        )
        .join('');
    }
  } catch (err) {
    root.innerHTML = `<div class="card-surface p-12 text-center"><h1 class="text-xl font-bold mb-2">Article not found</h1><a href="/blogs.html" class="btn-primary mt-4">Back to Blogs</a></div>`;
  }
});
