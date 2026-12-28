const fs = require('fs');
const path = require('path');
const express = require('express');
const { initDb, queryAll, queryOne, run, slugify, DB_PATH } = require('./db');
const {
  sha256,
  signToken,
  attachAuth,
  setAuthCookie,
  clearAuthCookie,
  requireUser,
  requireAdmin,
} = require('./auth');
const { getBaseUrl, generateSitemapXml, generateRobotsTxt, injectMeta } = require('./seo');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const app = express();
app.set('trust proxy', 1);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(attachAuth);

// Basic security & SEO caching headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Helper validators
function cleanEmail(val) {
  return String(val || '').trim().toLowerCase();
}
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
function cleanContact(val) {
  return String(val || '').replace(/\D/g, '');
}
function isValidContact(digits) {
  return /^\d{1,10}$/.test(digits);
}
function sanitizeProduct(row) {
  if (!row) return null;
  let specs = [];
  try {
    specs = typeof row.specs === 'string' ? JSON.parse(row.specs) : row.specs || [];
  } catch {
    specs = [];
  }
  return {
    ...row,
    price: Number(row.price),
    compare_price: row.compare_price !== null && row.compare_price !== undefined ? Number(row.compare_price) : null,
    stock: Number(row.stock),
    rating: Number(row.rating),
    review_count: Number(row.review_count),
    featured: Number(row.featured) === 1,
    specs,
  };
}

// ============================================================
// Dynamic SEO Routes (Google & Bing Search optimization)
// ============================================================
const ROOT_SITEMAP_PATH = path.join(__dirname, '..', 'sitemap.xml');

app.get('/sitemap.xml', (req, res) => {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  if (fs.existsSync(ROOT_SITEMAP_PATH)) {
    return res.sendFile(ROOT_SITEMAP_PATH);
  }
  const baseUrl = getBaseUrl(req);
  const categories = queryAll('SELECT slug FROM categories ORDER BY sort_order ASC, name ASC');
  const products = queryAll('SELECT slug FROM products ORDER BY id DESC');
  const blogs = queryAll('SELECT slug, published_at FROM blogs ORDER BY published_at DESC');
  res.send(generateSitemapXml(baseUrl, { categories, products, blogs }));
});

app.get('/googleaf59558fa86a275a.html', (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.sendFile(path.join(__dirname, '..', 'googleaf59558fa86a275a.html'));
});

app.get('/robots.txt', (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(generateRobotsTxt(baseUrl));
});

// Dynamic meta injection for product detail pages (crawler-friendly!)
app.get('/product.html', (req, res, next) => {
  const slug = String(req.query.slug || '').trim();
  const id = Number(req.query.id || 0);
  if (!slug && !id) return next();

  const filePath = path.join(PUBLIC_DIR, 'product.html');
  let html;
  try {
    html = fs.readFileSync(filePath, 'utf8');
  } catch {
    return next();
  }

  const product = slug
    ? queryOne(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p JOIN categories c ON c.id = p.category_id
         WHERE p.slug = ?`,
        [slug]
      )
    : queryOne(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p JOIN categories c ON c.id = p.category_id
         WHERE p.id = ?`,
        [id]
      );

  if (!product) return res.send(html);

  const baseUrl = getBaseUrl(req);
  const pageUrl = `${baseUrl}/product.html?slug=${encodeURIComponent(product.slug)}`;
  const imageAbs = product.image_url?.startsWith('http')
    ? product.image_url
    : `${baseUrl}${product.image_url || '/assets/images/hero-tech.jpg'}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: [imageAbs],
    description: product.description,
    sku: product.sku || `NX-${product.id}`,
    brand: { '@type': 'Brand', name: 'Nexivo' },
    category: product.category_name,
    offers: {
      '@type': 'Offer',
      url: pageUrl,
      priceCurrency: 'INR',
      price: Number(product.price),
      availability:
        Number(product.stock) > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: Number(product.rating || 4.8),
      reviewCount: Number(product.review_count || 30),
    },
  };

  const injected = injectMeta(html, {
    title: `${product.name} — Buy Online at ₹${Number(product.price).toLocaleString('en-IN')} | Nexivo`,
    description: product.description.slice(0, 158),
    keywords: `${product.name}, ${product.category_name}, buy ${product.name}, Nexivo store, tech gadgets India`,
    image: imageAbs,
    url: pageUrl,
    jsonLd,
  });

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(injected);
});

// Dynamic meta injection for blog articles (crawler-friendly!)
app.get('/blog.html', (req, res, next) => {
  const slug = String(req.query.slug || '').trim();
  if (!slug) return next();

  const filePath = path.join(PUBLIC_DIR, 'blog.html');
  let html;
  try {
    html = fs.readFileSync(filePath, 'utf8');
  } catch {
    return next();
  }

  const blog = queryOne('SELECT * FROM blogs WHERE slug = ?', [slug]);
  if (!blog) return res.send(html);

  const baseUrl = getBaseUrl(req);
  const pageUrl = `${baseUrl}/blog.html?slug=${encodeURIComponent(blog.slug)}`;
  const imageAbs = blog.image_url?.startsWith('http')
    ? blog.image_url
    : `${baseUrl}${blog.image_url}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: blog.title,
    description: blog.meta_description,
    image: [imageAbs],
    datePublished: blog.published_at,
    dateModified: blog.published_at,
    author: { '@type': 'Person', name: blog.author },
    publisher: {
      '@type': 'Organization',
      name: 'Nexivo',
      logo: { '@type': 'ImageObject', url: `${baseUrl}/assets/logo.svg` },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
  };

  const injected = injectMeta(html, {
    title: blog.meta_title,
    description: blog.meta_description,
    keywords: blog.meta_keywords,
    image: imageAbs,
    url: pageUrl,
    jsonLd,
  });

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(injected);
});

// ============================================================
// Health Check
// ============================================================
app.get('/api/health', (_req, res) => {
  const stats = {
    status: 'ok',
    brand: 'Nexivo',
    dbPath: path.basename(DB_PATH),
    timestamp: new Date().toISOString(),
  };
  res.json(stats);
});

// ============================================================
// Auth Routes (User & Admin with SHA-256)
// ============================================================
app.get('/api/auth/me', (req, res) => {
  if (!req.auth) {
    return res.json({ authenticated: false, user: null, role: null });
  }
  if (req.auth.role === 'admin') {
    const admin = queryOne('SELECT id, mail, address, created_at FROM admins WHERE id = ?', [
      req.auth.id,
    ]);
    if (!admin) return res.json({ authenticated: false, user: null, role: null });
    return res.json({
      authenticated: true,
      role: 'admin',
      user: { id: admin.id, mail: admin.mail, email: admin.mail, address: admin.address, name: 'Nexivo Admin' },
    });
  }
  const user = queryOne(
    'SELECT id, name, email, contact, address, created_at FROM users WHERE id = ?',
    [req.auth.id]
  );
  if (!user) return res.json({ authenticated: false, user: null, role: null });
  return res.json({ authenticated: true, role: 'user', user });
});

app.post('/api/auth/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = cleanEmail(req.body.email);
  const contact = cleanContact(req.body.contact);
  const address = String(req.body.address || '').trim();
  const password = String(req.body.password || '');

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!isValidContact(contact)) {
    return res.status(400).json({ error: 'Contact number must contain digits only (maximum 10 digits).' });
  }
  if (!address || address.length < 5) {
    return res.status(400).json({ error: 'Please provide a complete shipping address.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  const existing = queryOne('SELECT id FROM users WHERE email = ?', [email]);
  const reservedAdmin = queryOne('SELECT id FROM admins WHERE mail = ?', [email]);
  if (existing || reservedAdmin) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const hashedPassword = sha256(password);
  const result = run(
    'INSERT INTO users (name, email, contact, address, password) VALUES (?, ?, ?, ?, ?)',
    [name, email, contact, address, hashedPassword]
  );

  const user = queryOne(
    'SELECT id, name, email, contact, address, created_at FROM users WHERE id = ?',
    [result.lastInsertRowid]
  );
  const token = signToken({ id: user.id, role: 'user', email: user.email });
  setAuthCookie(res, token);

  res.status(201).json({ message: 'Account created successfully!', token, role: 'user', user });
});

app.post('/api/auth/login', (req, res) => {
  const email = cleanEmail(req.body.email);
  const password = String(req.body.password || '');

  if (!isValidEmail(email) || !password) {
    return res.status(400).json({ error: 'Please enter your email and password.' });
  }

  const hashed = sha256(password);
  const user = queryOne('SELECT * FROM users WHERE email = ? AND password = ?', [email, hashed]);
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    contact: user.contact,
    address: user.address,
    created_at: user.created_at,
  };
  const token = signToken({ id: user.id, role: 'user', email: user.email });
  setAuthCookie(res, token);

  res.json({ message: 'Welcome back!', token, role: 'user', user: safeUser });
});

app.post('/api/auth/admin/login', (req, res) => {
  const mail = cleanEmail(req.body.mail || req.body.email);
  const password = String(req.body.password || '');

  if (!isValidEmail(mail) || !password) {
    return res.status(400).json({ error: 'Please enter admin email and password.' });
  }

  const hashed = sha256(password);
  const admin = queryOne('SELECT * FROM admins WHERE mail = ? AND password = ?', [mail, hashed]);
  if (!admin) {
    return res.status(401).json({ error: 'Invalid admin credentials.' });
  }

  const safeAdmin = {
    id: admin.id,
    mail: admin.mail,
    email: admin.mail,
    address: admin.address,
    name: 'Nexivo Admin',
  };
  const token = signToken({ id: admin.id, role: 'admin', mail: admin.mail });
  setAuthCookie(res, token);

  res.json({ message: 'Admin signed in successfully.', token, role: 'admin', user: safeAdmin });
});

app.post('/api/auth/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Signed out successfully.' });
});

app.put('/api/auth/profile', requireUser, (req, res) => {
  const name = String(req.body.name || '').trim();
  const contact = cleanContact(req.body.contact);
  const address = String(req.body.address || '').trim();

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  }
  if (!isValidContact(contact)) {
    return res.status(400).json({ error: 'Contact number must be digits only (max 10 digits).' });
  }
  if (!address || address.length < 5) {
    return res.status(400).json({ error: 'Please provide a valid address.' });
  }

  run('UPDATE users SET name = ?, contact = ?, address = ? WHERE id = ?', [
    name,
    contact,
    address,
    req.auth.id,
  ]);
  const updated = queryOne(
    'SELECT id, name, email, contact, address, created_at FROM users WHERE id = ?',
    [req.auth.id]
  );
  res.json({ message: 'Profile updated.', user: updated });
});

// ============================================================
// Public Catalog & Blog Routes
// ============================================================
app.get('/api/categories', (_req, res) => {
  const rows = queryAll(`
    SELECT c.*, COUNT(p.id) AS product_count
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id
    GROUP BY c.id
    ORDER BY c.sort_order ASC, c.name ASC
  `);
  res.json(
    rows.map((r) => ({ ...r, product_count: Number(r.product_count) }))
  );
});

app.get('/api/products', (req, res) => {
  const { category, q, featured, minPrice, maxPrice, sort } = req.query;
  const where = [];
  const params = [];

  if (category && category !== 'all') {
    where.push('(c.slug = ? OR CAST(c.id AS TEXT) = ?)');
    params.push(String(category), String(category));
  }
  if (q && String(q).trim()) {
    const like = `%${String(q).trim().toLowerCase()}%`;
    where.push('(LOWER(p.name) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(c.name) LIKE ? OR LOWER(p.sku) LIKE ?)');
    params.push(like, like, like, like);
  }
  if (featured === '1' || featured === 'true') {
    where.push('p.featured = 1');
  }
  if (minPrice !== undefined && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
    where.push('p.price >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice !== undefined && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
    where.push('p.price <= ?');
    params.push(Number(maxPrice));
  }

  let orderBy = 'p.featured DESC, p.id DESC';
  switch (sort) {
    case 'price_asc':
      orderBy = 'p.price ASC';
      break;
    case 'price_desc':
      orderBy = 'p.price DESC';
      break;
    case 'rating':
      orderBy = 'p.rating DESC, p.review_count DESC';
      break;
    case 'newest':
      orderBy = 'p.id DESC';
      break;
    case 'name_asc':
      orderBy = 'p.name ASC';
      break;
  }

  const sql = `
    SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM products p
    JOIN categories c ON c.id = p.category_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY ${orderBy}
  `;

  const rows = queryAll(sql, params).map(sanitizeProduct);
  res.json(rows);
});

app.get('/api/products/:slugOrId', (req, res) => {
  const key = req.params.slugOrId;
  const isNum = /^\d+$/.test(key);
  const row = queryOne(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE ${isNum ? 'p.id = ?' : 'p.slug = ?'}`,
    [isNum ? Number(key) : key]
  );
  if (!row) {
    return res.status(404).json({ error: 'Product not found.' });
  }
  const product = sanitizeProduct(row);
  const related = queryAll(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.category_id = ? AND p.id != ?
     ORDER BY p.featured DESC, p.rating DESC
     LIMIT 4`,
    [product.category_id, product.id]
  ).map(sanitizeProduct);

  res.json({ product, related });
});

app.get('/api/blogs', (req, res) => {
  const { category, q } = req.query;
  const where = [];
  const params = [];
  if (category && category !== 'all') {
    where.push('LOWER(category) = ?');
    params.push(String(category).toLowerCase());
  }
  if (q && String(q).trim()) {
    const like = `%${String(q).trim().toLowerCase()}%`;
    where.push('(LOWER(title) LIKE ? OR LOWER(excerpt) LIKE ? OR LOWER(meta_keywords) LIKE ?)');
    params.push(like, like, like);
  }
  const rows = queryAll(
    `SELECT id, title, slug, category, excerpt, meta_title, meta_description, meta_keywords, image_url, author, read_time, published_at
     FROM blogs
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY published_at DESC, id DESC`,
    params
  );
  res.json(rows);
});

app.get('/api/blogs/:slug', (req, res) => {
  const blog = queryOne('SELECT * FROM blogs WHERE slug = ?', [req.params.slug]);
  if (!blog) {
    return res.status(404).json({ error: 'Article not found.' });
  }
  const related = queryAll(
    `SELECT id, title, slug, category, excerpt, image_url, author, read_time, published_at
     FROM blogs WHERE slug != ? ORDER BY published_at DESC LIMIT 2`,
    [blog.slug]
  );
  res.json({ blog, related });
});

app.post('/api/newsletter', (req, res) => {
  const email = cleanEmail(req.body.email);
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  const existing = queryOne('SELECT id FROM newsletter_subscribers WHERE email = ?', [email]);
  if (existing) {
    return res.json({ message: 'You are already subscribed to Nexivo updates!' });
  }
  run('INSERT INTO newsletter_subscribers (email) VALUES (?)', [email]);
  res.status(201).json({ message: 'Subscribed! Watch your inbox for tech drops & guides.' });
});

// ============================================================
// Orders & Checkout
// ============================================================
app.post('/api/orders', (req, res) => {
  const customerName = String(req.body.customer_name || '').trim();
  const customerEmail = cleanEmail(req.body.customer_email);
  const customerContact = cleanContact(req.body.customer_contact);
  const shippingAddress = String(req.body.shipping_address || '').trim();
  const paymentMethod = String(req.body.payment_method || 'COD').trim();
  const items = Array.isArray(req.body.items) ? req.body.items : [];

  if (!customerName || customerName.length < 2) {
    return res.status(400).json({ error: 'Please enter the recipient name.' });
  }
  if (!isValidEmail(customerEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!isValidContact(customerContact)) {
    return res.status(400).json({ error: 'Contact number must be digits only (maximum 10 digits).' });
  }
  if (!shippingAddress || shippingAddress.length < 5) {
    return res.status(400).json({ error: 'Please enter a valid shipping address.' });
  }
  if (items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  let subtotal = 0;
  const resolvedItems = [];

  for (const item of items) {
    const product = queryOne('SELECT * FROM products WHERE id = ?', [Number(item.product_id || item.id)]);
    if (!product) {
      return res.status(400).json({ error: 'One of the items in your cart is no longer available.' });
    }
    const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity || 1))));
    if (Number(product.stock) < qty) {
      return res.status(400).json({ error: `Only ${product.stock} left in stock for ${product.name}.` });
    }
    subtotal += Number(product.price) * qty;
    resolvedItems.push({ product, qty });
  }

  const shipping = subtotal >= 2999 ? 0 : 149;
  const total = subtotal + shipping;
  const orderNumber = `NXV-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
  const userId = req.auth && req.auth.role === 'user' ? req.auth.id : null;

  const orderRes = run(
    `INSERT INTO orders
      (order_number, user_id, customer_name, customer_email, customer_contact, shipping_address, payment_method, subtotal, shipping, total, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      orderNumber,
      userId,
      customerName,
      customerEmail,
      customerContact,
      shippingAddress,
      paymentMethod,
      subtotal,
      shipping,
      total,
      'Confirmed',
    ]
  );

  const orderId = orderRes.lastInsertRowid;
  resolvedItems.forEach(({ product, qty }) => {
    run(
      `INSERT INTO order_items (order_id, product_id, product_name, price, quantity, image_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [orderId, product.id, product.name, Number(product.price), qty, product.image_url || '']
    );
    run('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?', [qty, product.id]);
  });

  res.status(201).json({
    message: 'Order placed successfully!',
    order: {
      id: orderId,
      order_number: orderNumber,
      subtotal,
      shipping,
      total,
      status: 'Confirmed',
      payment_method: paymentMethod,
      items: resolvedItems.map(({ product, qty }) => ({
        product_id: product.id,
        product_name: product.name,
        price: Number(product.price),
        quantity: qty,
        image_url: product.image_url,
      })),
    },
  });
});

app.get('/api/orders/mine', requireUser, (req, res) => {
  const orders = queryAll(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC',
    [req.auth.id]
  );
  const withItems = orders.map((o) => ({
    ...o,
    subtotal: Number(o.subtotal),
    shipping: Number(o.shipping),
    total: Number(o.total),
    items: queryAll('SELECT * FROM order_items WHERE order_id = ?', [o.id]),
  }));
  res.json(withItems);
});

// ============================================================
// Admin Control APIs
// ============================================================
app.get('/api/admin/stats', requireAdmin, (_req, res) => {
  const categoriesCount = Number(queryOne('SELECT COUNT(*) AS c FROM categories').c);
  const productsCount = Number(queryOne('SELECT COUNT(*) AS c FROM products').c);
  const usersCount = Number(queryOne('SELECT COUNT(*) AS c FROM users').c);
  const ordersCount = Number(queryOne('SELECT COUNT(*) AS c FROM orders').c);
  const revenueRow = queryOne('SELECT COALESCE(SUM(total), 0) AS rev FROM orders');
  const lowStockCount = Number(queryOne('SELECT COUNT(*) AS c FROM products WHERE stock <= 15').c);
  const blogsCount = Number(queryOne('SELECT COUNT(*) AS c FROM blogs').c);
  const subscribersCount = Number(queryOne('SELECT COUNT(*) AS c FROM newsletter_subscribers').c);

  res.json({
    categories: categoriesCount,
    products: productsCount,
    users: usersCount,
    orders: ordersCount,
    revenue: Number(revenueRow.rev || 0),
    lowStock: lowStockCount,
    blogs: blogsCount,
    subscribers: subscribersCount,
  });
});

// --- Categories CRUD ---
app.get('/api/admin/categories', requireAdmin, (_req, res) => {
  const rows = queryAll(`
    SELECT c.*, COUNT(p.id) AS product_count
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id
    GROUP BY c.id
    ORDER BY c.sort_order ASC, c.name ASC
  `);
  res.json(rows.map((r) => ({ ...r, product_count: Number(r.product_count) })));
});

app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const name = String(req.body.name || '').trim();
  const description = String(req.body.description || '').trim();
  const icon = String(req.body.icon || 'cpu').trim();
  const imageUrl = String(req.body.image_url || '/assets/images/hero-tech.jpg').trim();
  const sortOrder = Number(req.body.sort_order || 0);
  const slug = slugify(req.body.slug || name);

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Category name is required (min 2 characters).' });
  }
  const existing = queryOne('SELECT id FROM categories WHERE LOWER(name) = ? OR slug = ?', [
    name.toLowerCase(),
    slug,
  ]);
  if (existing) {
    return res.status(409).json({ error: 'A category with that name or slug already exists.' });
  }

  const result = run(
    'INSERT INTO categories (name, slug, description, icon, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
    [name, slug, description, icon, imageUrl, sortOrder]
  );
  const created = queryOne('SELECT * FROM categories WHERE id = ?', [result.lastInsertRowid]);
  res.status(201).json({ message: 'Category added successfully.', category: { ...created, product_count: 0 } });
});

app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const current = queryOne('SELECT * FROM categories WHERE id = ?', [id]);
  if (!current) {
    return res.status(404).json({ error: 'Category not found.' });
  }

  const name = String(req.body.name ?? current.name).trim();
  const slug = slugify(req.body.slug || name);
  const description = String(req.body.description ?? current.description).trim();
  const icon = String(req.body.icon ?? current.icon).trim();
  const imageUrl = String(req.body.image_url ?? current.image_url).trim();
  const sortOrder = req.body.sort_order !== undefined ? Number(req.body.sort_order) : Number(current.sort_order);

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Category name is required (min 2 characters).' });
  }
  const conflict = queryOne(
    'SELECT id FROM categories WHERE (LOWER(name) = ? OR slug = ?) AND id != ?',
    [name.toLowerCase(), slug, id]
  );
  if (conflict) {
    return res.status(409).json({ error: 'Another category already uses this name or slug.' });
  }

  run(
    'UPDATE categories SET name = ?, slug = ?, description = ?, icon = ?, image_url = ?, sort_order = ? WHERE id = ?',
    [name, slug, description, icon, imageUrl, sortOrder, id]
  );
  const updated = queryOne(
    `SELECT c.*, COUNT(p.id) AS product_count FROM categories c LEFT JOIN products p ON p.category_id = c.id WHERE c.id = ? GROUP BY c.id`,
    [id]
  );
  res.json({ message: 'Category updated successfully.', category: { ...updated, product_count: Number(updated.product_count) } });
});

// Change / reassign items from one category to another
app.post('/api/admin/categories/reassign', requireAdmin, (req, res) => {
  const fromCategoryId = Number(req.body.from_category_id || 0);
  const toCategoryId = Number(req.body.to_category_id || 0);
  const productIds = Array.isArray(req.body.product_ids) ? req.body.product_ids.map(Number).filter(Boolean) : [];

  const targetCat = queryOne('SELECT * FROM categories WHERE id = ?', [toCategoryId]);
  if (!targetCat) {
    return res.status(400).json({ error: 'Please select a valid destination category.' });
  }

  let movedCount = 0;
  if (productIds.length > 0) {
    const placeholders = productIds.map(() => '?').join(',');
    const resRun = run(
      `UPDATE products SET category_id = ? WHERE id IN (${placeholders})`,
      [toCategoryId, ...productIds]
    );
    movedCount = resRun.changes;
  } else if (fromCategoryId > 0) {
    if (fromCategoryId === toCategoryId) {
      return res.status(400).json({ error: 'Source and destination categories must be different.' });
    }
    const sourceCat = queryOne('SELECT * FROM categories WHERE id = ?', [fromCategoryId]);
    if (!sourceCat) {
      return res.status(404).json({ error: 'Source category not found.' });
    }
    const resRun = run('UPDATE products SET category_id = ? WHERE category_id = ?', [
      toCategoryId,
      fromCategoryId,
    ]);
    movedCount = resRun.changes;
  } else {
    return res.status(400).json({ error: 'Select a source category or specific products to move.' });
  }

  res.json({
    message: `Moved ${movedCount} item${movedCount === 1 ? '' : 's'} to "${targetCat.name}".`,
    movedCount,
    targetCategory: targetCat,
  });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const moveToId = Number(req.query.moveTo || req.body?.moveToId || 0);
  const category = queryOne('SELECT * FROM categories WHERE id = ?', [id]);
  if (!category) {
    return res.status(404).json({ error: 'Category not found.' });
  }

  const countRow = queryOne('SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?', [id]);
  const productCount = Number(countRow.cnt);

  if (productCount > 0) {
    if (!moveToId) {
      return res.status(409).json({
        error: `"${category.name}" still contains ${productCount} item(s). Move them to another category first.`,
        requiresReassign: true,
        productCount,
      });
    }
    if (moveToId === id) {
      return res.status(400).json({ error: 'Choose a different category to move items into.' });
    }
    const target = queryOne('SELECT id FROM categories WHERE id = ?', [moveToId]);
    if (!target) {
      return res.status(400).json({ error: 'Destination category does not exist.' });
    }
    run('UPDATE products SET category_id = ? WHERE category_id = ?', [moveToId, id]);
  }

  run('DELETE FROM categories WHERE id = ?', [id]);
  res.json({
    message:
      productCount > 0
        ? `Moved ${productCount} item(s) and deleted "${category.name}".`
        : `Deleted category "${category.name}".`,
  });
});

// --- Products CRUD ---
app.get('/api/admin/products', requireAdmin, (_req, res) => {
  const rows = queryAll(`
    SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM products p
    JOIN categories c ON c.id = p.category_id
    ORDER BY p.id DESC
  `).map(sanitizeProduct);
  res.json(rows);
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const name = String(req.body.name || '').trim();
  const categoryId = Number(req.body.category_id || 0);
  const price = Number(req.body.price);
  const comparePrice =
    req.body.compare_price !== undefined && req.body.compare_price !== '' && req.body.compare_price !== null
      ? Number(req.body.compare_price)
      : null;
  const stock = req.body.stock !== undefined ? Math.max(0, Math.floor(Number(req.body.stock))) : 25;
  const description = String(req.body.description || '').trim();
  const imageUrl = String(req.body.image_url || '/assets/images/hero-tech.jpg').trim();
  const sku = String(req.body.sku || `NX-${Date.now().toString(36).toUpperCase()}`).trim();
  const badge = String(req.body.badge || '').trim();
  const featured = req.body.featured ? 1 : 0;
  let specs = req.body.specs;
  if (typeof specs === 'string') {
    try {
      specs = JSON.parse(specs);
    } catch {
      specs = [];
    }
  }
  if (!Array.isArray(specs)) specs = [];

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Product name is required.' });
  }
  const cat = queryOne('SELECT id FROM categories WHERE id = ?', [categoryId]);
  if (!cat) {
    return res.status(400).json({ error: 'Please select a valid category.' });
  }
  if (Number.isNaN(price) || price < 0) {
    return res.status(400).json({ error: 'Please enter a valid price.' });
  }

  let slug = slugify(req.body.slug || name);
  const slugExists = queryOne('SELECT id FROM products WHERE slug = ?', [slug]);
  if (slugExists) slug = `${slug}-${Date.now().toString(36)}`;

  const result = run(
    `INSERT INTO products
      (category_id, name, slug, sku, description, specs, price, compare_price, stock, image_url, featured, badge)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [categoryId, name, slug, sku, description, JSON.stringify(specs), price, comparePrice, stock, imageUrl, featured, badge]
  );

  const created = sanitizeProduct(
    queryOne(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
      [result.lastInsertRowid]
    )
  );
  res.status(201).json({ message: 'Product added successfully.', product: created });
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const current = queryOne('SELECT * FROM products WHERE id = ?', [id]);
  if (!current) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const name = String(req.body.name ?? current.name).trim();
  const categoryId = req.body.category_id !== undefined ? Number(req.body.category_id) : Number(current.category_id);
  const price = req.body.price !== undefined ? Number(req.body.price) : Number(current.price);
  const comparePrice =
    req.body.compare_price !== undefined
      ? req.body.compare_price === '' || req.body.compare_price === null
        ? null
        : Number(req.body.compare_price)
      : current.compare_price;
  const stock = req.body.stock !== undefined ? Math.max(0, Math.floor(Number(req.body.stock))) : Number(current.stock);
  const description = String(req.body.description ?? current.description).trim();
  const imageUrl = String(req.body.image_url ?? current.image_url).trim();
  const sku = String(req.body.sku ?? current.sku).trim();
  const badge = String(req.body.badge ?? current.badge).trim();
  const featured = req.body.featured !== undefined ? (req.body.featured ? 1 : 0) : Number(current.featured);
  let specs = current.specs;
  if (req.body.specs !== undefined) {
    specs = typeof req.body.specs === 'string' ? req.body.specs : JSON.stringify(req.body.specs);
  }

  const cat = queryOne('SELECT id FROM categories WHERE id = ?', [categoryId]);
  if (!cat) return res.status(400).json({ error: 'Invalid category selected.' });
  if (!name || Number.isNaN(price) || price < 0) {
    return res.status(400).json({ error: 'Valid name and non-negative price are required.' });
  }

  run(
    `UPDATE products
     SET category_id = ?, name = ?, sku = ?, description = ?, specs = ?, price = ?, compare_price = ?, stock = ?, image_url = ?, featured = ?, badge = ?
     WHERE id = ?`,
    [categoryId, name, sku, description, specs, price, comparePrice, stock, imageUrl, featured, badge, id]
  );

  const updated = sanitizeProduct(
    queryOne(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
      [id]
    )
  );
  res.json({ message: 'Product updated successfully.', product: updated });
});

app.patch('/api/admin/products/:id/category', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const categoryId = Number(req.body.category_id || 0);
  const product = queryOne('SELECT * FROM products WHERE id = ?', [id]);
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  const cat = queryOne('SELECT * FROM categories WHERE id = ?', [categoryId]);
  if (!cat) return res.status(400).json({ error: 'Invalid category selected.' });

  run('UPDATE products SET category_id = ? WHERE id = ?', [categoryId, id]);
  res.json({ message: `Moved "${product.name}" to "${cat.name}".`, category: cat });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = queryOne('SELECT name FROM products WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });
  run('DELETE FROM products WHERE id = ?', [id]);
  res.json({ message: `Deleted "${existing.name}".` });
});

// --- Orders & Users for Admin ---
app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  const orders = queryAll('SELECT * FROM orders ORDER BY id DESC');
  res.json(
    orders.map((o) => ({
      ...o,
      subtotal: Number(o.subtotal),
      shipping: Number(o.shipping),
      total: Number(o.total),
      items: queryAll('SELECT * FROM order_items WHERE order_id = ?', [o.id]),
    }))
  );
});

app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const allowed = ['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  const status = String(req.body.status || '').trim();
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  run('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
  res.json({ message: `Order status updated to ${status}.`, status });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const users = queryAll(
    `SELECT id, name, email, contact, address, substr(password, 1, 14) || '...' AS password_hash_preview, created_at
     FROM users ORDER BY id DESC`
  );
  res.json(users);
});

// Static assets
app.use(express.static(PUBLIC_DIR, { maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0 }));

// Clean 404 fallback
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found.' });
  }
  res.status(404).sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error('[Nexivo Server Error]', err);
  res.status(500).json({ error: 'Internal server error.' });
});

initDb()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Nexivo e-commerce server running on http://localhost:${PORT}`);
      console.log(`SQLite database file: ${DB_PATH}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize SQLite database:', err);
    process.exit(1);
  });
