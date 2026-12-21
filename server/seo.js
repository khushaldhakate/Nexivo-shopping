function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getBaseUrl(req) {
  if (process.env.SITE_URL) {
    return process.env.SITE_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function generateSitemapXml(baseUrl, { categories = [], products = [], blogs = [] }) {
  const today = new Date().toISOString().split('T')[0];

  const staticPages = [
    { loc: '/', changefreq: 'daily', priority: '1.0', lastmod: today },
    { loc: '/shop.html', changefreq: 'daily', priority: '0.95', lastmod: today },
    { loc: '/blogs.html', changefreq: 'weekly', priority: '0.90', lastmod: today },
    { loc: '/account.html', changefreq: 'monthly', priority: '0.40', lastmod: today },
  ];

  const categoryPages = categories.map((c) => ({
    loc: `/shop.html?category=${encodeURIComponent(c.slug)}`,
    changefreq: 'weekly',
    priority: '0.85',
    lastmod: today,
  }));

  const productPages = products.map((p) => ({
    loc: `/product.html?slug=${encodeURIComponent(p.slug)}`,
    changefreq: 'weekly',
    priority: '0.80',
    lastmod: today,
  }));

  const blogPages = blogs.map((b) => ({
    loc: `/blog.html?slug=${encodeURIComponent(b.slug)}`,
    changefreq: 'monthly',
    priority: '0.85',
    lastmod: b.published_at || today,
  }));

  const urls = [...staticPages, ...categoryPages, ...productPages, ...blogPages];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(baseUrl + u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
}

function generateRobotsTxt(baseUrl) {
  return `User-agent: *
Allow: /
Disallow: /admin.html
Disallow: /checkout.html
Disallow: /api/admin/

Sitemap: ${baseUrl}/sitemap.xml
`;
}

/**
 * Injects dynamic SEO meta tags and JSON-LD into static HTML template for Google & Bing crawlers.
 */
function injectMeta(html, meta) {
  let out = html;
  if (meta.title) {
    out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(meta.title)}</title>`);
    out = out.replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${escapeAttr(meta.title)}" />`
    );
    out = out.replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`
    );
  }
  if (meta.description) {
    out = out.replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${escapeAttr(meta.description)}" />`
    );
    out = out.replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${escapeAttr(meta.description)}" />`
    );
    out = out.replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`
    );
  }
  if (meta.keywords) {
    out = out.replace(
      /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="keywords" content="${escapeAttr(meta.keywords)}" />`
    );
  }
  if (meta.image) {
    out = out.replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:image" content="${escapeAttr(meta.image)}" />`
    );
    out = out.replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:image" content="${escapeAttr(meta.image)}" />`
    );
  }
  if (meta.url) {
    out = out.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${escapeAttr(meta.url)}" />`
    );
    out = out.replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${escapeAttr(meta.url)}" />`
    );
  }
  if (meta.jsonLd) {
    const script = `<script type="application/ld+json">${JSON.stringify(meta.jsonLd)}</script>`;
    out = out.replace('</head>', `  ${script}\n</head>`);
  }
  return out;
}

module.exports = {
  getBaseUrl,
  generateSitemapXml,
  generateRobotsTxt,
  injectMeta,
};
