const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { sha256 } = require('./auth');

const DEFAULT_DB_PATH = path.join(__dirname, '..', 'data', 'nexivo.db');
const DB_PATH = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : DEFAULT_DB_PATH;

let db = null;

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function saveDb() {
  if (!db) return;
  ensureDir(DB_PATH);
  const data = db.export();
  const buffer = Buffer.from(data);
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, DB_PATH);
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function run(sql, params = [], persist = true) {
  db.run(sql, params);
  const lastIdRow = queryOne('SELECT last_insert_rowid() AS id');
  const changesRow = queryOne('SELECT changes() AS changes');
  if (persist) saveDb();
  return {
    lastInsertRowid: lastIdRow ? Number(lastIdRow.id) : 0,
    changes: changesRow ? Number(changesRow.changes) : 0,
  };
}

function createSchema() {
  db.run(`PRAGMA foreign_keys = ON;`);

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      contact TEXT NOT NULL CHECK(length(contact) <= 10),
      address TEXT NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mail TEXT UNIQUE NOT NULL,
      address TEXT NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT DEFAULT '',
      icon TEXT DEFAULT 'cpu',
      image_url TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      sku TEXT DEFAULT '',
      description TEXT DEFAULT '',
      specs TEXT DEFAULT '[]',
      price REAL NOT NULL,
      compare_price REAL DEFAULT NULL,
      stock INTEGER DEFAULT 25,
      rating REAL DEFAULT 4.8,
      review_count INTEGER DEFAULT 36,
      image_url TEXT DEFAULT '',
      featured INTEGER DEFAULT 0,
      badge TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_contact TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      payment_method TEXT DEFAULT 'COD',
      subtotal REAL NOT NULL,
      shipping REAL DEFAULT 0,
      total REAL NOT NULL,
      status TEXT DEFAULT 'Confirmed',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER,
      product_name TEXT NOT NULL,
      price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      image_url TEXT DEFAULT '',
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS blogs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      content TEXT NOT NULL,
      meta_title TEXT NOT NULL,
      meta_description TEXT NOT NULL,
      meta_keywords TEXT NOT NULL,
      image_url TEXT NOT NULL,
      author TEXT DEFAULT 'Nexivo Engineering Lab',
      read_time TEXT DEFAULT '6 min read',
      published_at TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function seedIfNeeded() {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@nexivo.store').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
  const adminAddress = process.env.ADMIN_ADDRESS || 'Nexivo HQ, 42 Innovation Drive, Bengaluru 560001';

  const existingAdmin = queryOne('SELECT id FROM admins WHERE mail = ?', [adminEmail]);
  if (!existingAdmin) {
    run(
      'INSERT INTO admins (mail, address, password) VALUES (?, ?, ?)',
      [adminEmail, adminAddress, sha256(adminPassword)],
      false
    );
  }

  const userCount = queryOne('SELECT COUNT(*) AS cnt FROM users');
  if (userCount && Number(userCount.cnt) === 0) {
    run(
      'INSERT INTO users (name, email, contact, address, password) VALUES (?, ?, ?, ?, ?)',
      [
        'Aarav Sharma',
        'aarav@nexivo.store',
        '9876543210',
        '14 MG Road, Indiranagar, Bengaluru 560038',
        sha256('User@123'),
      ],
      false
    );
  }

  const catCount = queryOne('SELECT COUNT(*) AS cnt FROM categories');
  if (catCount && Number(catCount.cnt) === 0) {
    const categories = [
      {
        name: 'Audio & ANC',
        slug: 'audio-anc',
        description: 'Hi-Res wireless headphones, studio earbuds, and spatial audio gear.',
        icon: 'headphones',
        image_url: '/assets/images/blog-spatial-audio.jpg',
        sort_order: 1,
      },
      {
        name: 'Smart Wearables',
        slug: 'smart-wearables',
        description: 'Titanium smartwatches, AMOLED fitness trackers, and health sensors.',
        icon: 'watch',
        image_url: '/assets/images/prod-watch.jpg',
        sort_order: 2,
      },
      {
        name: 'Laptops & Hubs',
        slug: 'laptops-hubs',
        description: 'Ultrabooks, Thunderbolt 5 docks, and USB4 high-speed connectivity.',
        icon: 'laptop',
        image_url: '/assets/images/blog-usb4.jpg',
        sort_order: 3,
      },
      {
        name: 'AI & Compute',
        slug: 'ai-compute',
        description: 'Edge AI dev kits, neural accelerators, and smart workstation modules.',
        icon: 'cpu',
        image_url: '/assets/images/blog-edge-ai.jpg',
        sort_order: 4,
      },
      {
        name: 'Desk Accessories',
        slug: 'desk-accessories',
        description: 'Mechanical keyboards, GaN fast chargers, and ergonomic precision mice.',
        icon: 'keyboard',
        image_url: '/assets/images/hero-tech.jpg',
        sort_order: 5,
      },
      {
        name: 'Smart Home',
        slug: 'smart-home',
        description: 'Matter-ready hubs, ambient desk lights, and intelligent power strips.',
        icon: 'home',
        image_url: '/assets/images/hero-tech.jpg',
        sort_order: 6,
      },
    ];

    categories.forEach((c) => {
      run(
        'INSERT INTO categories (name, slug, description, icon, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
        [c.name, c.slug, c.description, c.icon, c.image_url, c.sort_order],
        false
      );
    });
  }

  const prodCount = queryOne('SELECT COUNT(*) AS cnt FROM products');
  if (prodCount && Number(prodCount.cnt) === 0) {
    const catMap = {};
    queryAll('SELECT id, slug FROM categories').forEach((row) => {
      catMap[row.slug] = row.id;
    });

    const products = [
      {
        category_slug: 'audio-anc',
        name: 'Nexivo Pulse One ANC Headphones',
        slug: 'nexivo-pulse-one-anc-headphones',
        sku: 'NX-AUD-001',
        description: 'Flagship hybrid active noise cancelling wireless headphones featuring 40mm planar-hybrid drivers, LDAC Hi-Res codec support, head-tracked spatial audio, and up to 48 hours of battery life.',
        specs: [
          { label: 'Drivers', value: '40mm Titanium Hybrid' },
          { label: 'Noise Cancellation', value: 'Adaptive -48dB Hybrid ANC' },
          { label: 'Battery Life', value: '48 Hours (ANC On)' },
          { label: 'Connectivity', value: 'Bluetooth 5.4 + USB-C Lossless' },
        ],
        price: 14999,
        compare_price: 18999,
        stock: 32,
        rating: 4.9,
        review_count: 148,
        image_url: '/assets/images/blog-spatial-audio.jpg',
        featured: 1,
        badge: 'Bestseller',
      },
      {
        category_slug: 'audio-anc',
        name: 'Nexivo AirBuds Pro Studio',
        slug: 'nexivo-airbuds-pro-studio',
        sku: 'NX-AUD-002',
        description: 'Featherlight true wireless earbuds tuned for studio clarity with triple-mic beamforming call isolation, IP55 sweat resistance, and ultra-low 38ms gaming latency mode.',
        specs: [
          { label: 'Codec', value: 'aptX Lossless / AAC / SBC' },
          { label: 'Water Rating', value: 'IP55 Dust & Sweat' },
          { label: 'Case Battery', value: '36 Hours Total' },
          { label: 'Weight', value: '4.3g per earbud' },
        ],
        price: 6999,
        compare_price: 8999,
        stock: 45,
        rating: 4.8,
        review_count: 96,
        image_url: '/assets/images/blog-spatial-audio.jpg',
        featured: 1,
        badge: 'New',
      },
      {
        category_slug: 'smart-wearables',
        name: 'Nexivo Chronos Titanium Watch',
        slug: 'nexivo-chronos-titanium-watch',
        sku: 'NX-WRB-001',
        description: 'Grade-5 titanium smartwatch with a 1.43-inch LTPO AMOLED sapphire display, dual-frequency L1+L5 GPS, ECG/SpO2 biometric sensors, and a remarkable 14-day battery.',
        specs: [
          { label: 'Display', value: '1.43" LTPO AMOLED (2000 nits)' },
          { label: 'Case', value: 'Grade-5 Brushed Titanium' },
          { label: 'Water Resistance', value: '5 ATM / Dive Ready' },
          { label: 'Battery', value: 'Up to 14 Days' },
        ],
        price: 17499,
        compare_price: 21999,
        stock: 19,
        rating: 4.9,
        review_count: 82,
        image_url: '/assets/images/prod-watch.jpg',
        featured: 1,
        badge: 'Flagship',
      },
      {
        category_slug: 'smart-wearables',
        name: 'Nexivo Halo Smart Band X',
        slug: 'nexivo-halo-smart-band-x',
        sku: 'NX-WRB-002',
        description: 'Slim aerospace-aluminum recovery band with continuous HRV sleep staging, skin temperature trends, silent haptic alarms, and magnetic fast charging.',
        specs: [
          { label: 'Sensors', value: 'HRV, SpO2, Temp, 6-Axis IMU' },
          { label: 'Battery', value: '10 Days Typical Use' },
          { label: 'Charging', value: 'Magnetic USB-C (45 min full)' },
          { label: 'Strap', value: 'Breathable Woven Knit' },
        ],
        price: 4499,
        compare_price: 5499,
        stock: 60,
        rating: 4.6,
        review_count: 54,
        image_url: '/assets/images/hero-tech.jpg',
        featured: 0,
        badge: 'Value',
      },
      {
        category_slug: 'laptops-hubs',
        name: 'Nexivo ThunderDock Pro 14-in-1',
        slug: 'nexivo-thunderdock-pro-14-in-1',
        sku: 'NX-LPT-001',
        description: 'CNC anodized aluminum Thunderbolt 5 / USB4 v2 workstation dock delivering up to 120Gbps bandwidth boost, dual 8K display output, 2.5GbE LAN, and 140W EPR power delivery.',
        specs: [
          { label: 'Bandwidth', value: '80Gbps Bi-Dir / 120Gbps Boost' },
          { label: 'Power Delivery', value: '140W Host Charging' },
          { label: 'Displays', value: 'Dual 6K/8K or Triple 4K@144Hz' },
          { label: 'Ports', value: '3× TB5, 4× USB-A, SD 4.0, 2.5GbE' },
        ],
        price: 12999,
        compare_price: 15999,
        stock: 28,
        rating: 4.9,
        review_count: 112,
        image_url: '/assets/images/blog-usb4.jpg',
        featured: 1,
        badge: 'Pro Pick',
      },
      {
        category_slug: 'laptops-hubs',
        name: 'Nexivo LinkC 240W Braided USB4 Cable',
        slug: 'nexivo-linkc-240w-usb4-cable',
        sku: 'NX-LPT-002',
        description: 'Double-braided aramid-core USB4 cable rated for 240W Extended Power Range charging, 80Gbps data transfers, and crisp 8K@60Hz external displays.',
        specs: [
          { label: 'Power Rating', value: '240W (48V / 5A EPR)' },
          { label: 'Data Rate', value: 'Up to 80Gbps USB4 v2' },
          { label: 'Length', value: '2.0 Meters' },
          { label: 'Connectors', value: 'Aluminum Shell, Gold-Plated' },
        ],
        price: 1899,
        compare_price: 2499,
        stock: 110,
        rating: 4.8,
        review_count: 204,
        image_url: '/assets/images/blog-usb4.jpg',
        featured: 0,
        badge: 'Popular',
      },
      {
        category_slug: 'ai-compute',
        name: 'Nexivo NeuralCore Edge Dev Kit',
        slug: 'nexivo-neuralcore-edge-dev-kit',
        sku: 'NX-AIC-001',
        description: 'Compact low-power Edge AI accelerator kit delivering 45 TOPS INT8 inference for computer vision, local LLM quantization, robotics, and smart IoT pipelines.',
        specs: [
          { label: 'AI Performance', value: '45 TOPS (INT8 Sparse)' },
          { label: 'Memory', value: '16GB LPDDR5X Unified' },
          { label: 'Power Envelope', value: '7W – 25W Configurable' },
          { label: 'Interfaces', value: 'PCIe Gen4, CSI-2, GPIO, GbE' },
        ],
        price: 24999,
        compare_price: 29999,
        stock: 14,
        rating: 5.0,
        review_count: 41,
        image_url: '/assets/images/blog-edge-ai.jpg',
        featured: 1,
        badge: 'Hot',
      },
      {
        category_slug: 'ai-compute',
        name: 'Nexivo VisionCam AI Sensor Module',
        slug: 'nexivo-visioncam-ai-sensor',
        sku: 'NX-AIC-002',
        description: 'On-device smart depth camera with integrated NPU for real-time object detection, gesture recognition, and privacy-first local video analytics.',
        specs: [
          { label: 'Sensor', value: '12MP Low-Light Stacked CMOS' },
          { label: 'On-Chip NPU', value: '6 TOPS Embedded Inference' },
          { label: 'Frame Rate', value: '4K@60fps / 1080p@120fps' },
          { label: 'Mount', value: 'Tripod 1/4" + Magnetic Base' },
        ],
        price: 8999,
        compare_price: 10999,
        stock: 22,
        rating: 4.7,
        review_count: 29,
        image_url: '/assets/images/blog-edge-ai.jpg',
        featured: 0,
        badge: '',
      },
      {
        category_slug: 'desk-accessories',
        name: 'Nexivo KeyCraft 75% Mechanical Keyboard',
        slug: 'nexivo-keycraft-75-mechanical-keyboard',
        sku: 'NX-DSK-001',
        description: 'Gasket-mounted CNC aluminum wireless mechanical keyboard with hot-swappable linear switches, PBT double-shot keycaps, rotary encoder knob, and QMK/VIA support.',
        specs: [
          { label: 'Layout', value: '75% Compact (82 Keys + Knob)' },
          { label: 'Mounting', value: 'Silicone Gasket Mount' },
          { label: 'Connectivity', value: '2.4GHz / BT 5.3 / USB-C' },
          { label: 'Battery', value: '4000mAh Rechargeable' },
        ],
        price: 9499,
        compare_price: 11999,
        stock: 26,
        rating: 4.9,
        review_count: 131,
        image_url: '/assets/images/hero-tech.jpg',
        featured: 1,
        badge: 'Editor Pick',
      },
      {
        category_slug: 'desk-accessories',
        name: 'Nexivo GaNFlow 140W 4-Port Charger',
        slug: 'nexivo-ganflow-140w-charger',
        sku: 'NX-DSK-002',
        description: 'Pocket-sized Gallium Nitride fast wall charger capable of powering a laptop, tablet, and smartphone simultaneously with intelligent thermal load balancing.',
        specs: [
          { label: 'Max Output', value: '140W Total (PD 3.1 PPS)' },
          { label: 'Ports', value: '3× USB-C + 1× USB-A' },
          { label: 'Technology', value: 'GaN III Thermal Shield' },
          { label: 'Weight', value: '245g Foldable Prongs' },
        ],
        price: 4299,
        compare_price: 5299,
        stock: 74,
        rating: 4.8,
        review_count: 168,
        image_url: '/assets/images/blog-usb4.jpg',
        featured: 0,
        badge: 'Top Rated',
      },
      {
        category_slug: 'smart-home',
        name: 'Nexivo AuraGlow Matter Desk Lamp',
        slug: 'nexivo-auraglow-matter-desk-lamp',
        sku: 'NX-SMH-001',
        description: 'Flicker-free CRI 97+ architectural desk lamp with automatic circadian color tuning, Matter-over-Thread integration, and touch capacitive dimming slider.',
        specs: [
          { label: 'Color Index', value: 'CRI 97+ / 2700K – 6500K' },
          { label: 'Smart Home', value: 'Matter, HomeKit, Alexa, Google' },
          { label: 'Brightness', value: '1100 Lumens Peak' },
          { label: 'Material', value: 'Bead-Blasted Aluminum' },
        ],
        price: 5799,
        compare_price: 7199,
        stock: 34,
        rating: 4.7,
        review_count: 63,
        image_url: '/assets/images/hero-tech.jpg',
        featured: 1,
        badge: 'New',
      },
      {
        category_slug: 'smart-home',
        name: 'Nexivo MeshHub Thread Bridge',
        slug: 'nexivo-meshhub-thread-bridge',
        sku: 'NX-SMH-002',
        description: 'Low-latency local smart home hub uniting Zigbee, Thread, and Matter accessories with zero cloud dependency and encrypted LAN automation.',
        specs: [
          { label: 'Protocols', value: 'Matter, Thread, Zigbee 3.0' },
          { label: 'Ethernet', value: '1GbE PoE Supported' },
          { label: 'Local Processing', value: 'Quad-Core ARM + 2GB RAM' },
          { label: 'Privacy', value: '100% Local Automation' },
        ],
        price: 6499,
        compare_price: 7999,
        stock: 21,
        rating: 4.8,
        review_count: 37,
        image_url: '/assets/images/blog-edge-ai.jpg',
        featured: 0,
        badge: '',
      },
    ];

    products.forEach((p) => {
      const catId = catMap[p.category_slug];
      if (!catId) return;
      run(
        `INSERT INTO products
          (category_id, name, slug, sku, description, specs, price, compare_price, stock, rating, review_count, image_url, featured, badge)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          catId,
          p.name,
          p.slug,
          p.sku,
          p.description,
          JSON.stringify(p.specs),
          p.price,
          p.compare_price,
          p.stock,
          p.rating,
          p.review_count,
          p.image_url,
          p.featured,
          p.badge,
        ],
        false
      );
    });
  }

  const blogCount = queryOne('SELECT COUNT(*) AS cnt FROM blogs');
  if (blogCount && Number(blogCount.cnt) === 0) {
    const blogs = [
      {
        title: 'Edge AI Explained: How On-Device NPUs Power Faster, Private Smart Devices',
        slug: 'edge-ai-on-device-npu-guide',
        category: 'AI & Silicon',
        excerpt: 'Discover how dedicated Neural Processing Units (NPUs), INT8 quantization, and local inference engines deliver sub-10ms AI experiences without sending user data to the cloud.',
        meta_title: 'Edge AI & On-Device NPUs Explained (2026 Engineering Guide) | Nexivo Tech Blog',
        meta_description: 'Learn how Edge AI chips and Neural Processing Units (NPUs) run INT8/INT4 models locally for low-latency, privacy-first smart devices, laptops, and IoT systems.',
        meta_keywords: 'Edge AI, NPU, Neural Processing Unit, INT8 quantization, on-device AI, local LLM, TOPS benchmark, Nexivo tech blog',
        image_url: '/assets/images/blog-edge-ai.jpg',
        author: 'Rohan Mehta · Systems Architect',
        read_time: '7 min read',
        published_at: '2026-12-10',
        content: `
<p>Over the last two years, the biggest shift in consumer electronics hasn't been screen resolution or clock speed—it has been the rise of <strong>dedicated Neural Processing Units (NPUs)</strong> embedded directly inside laptops, wearables, smart cameras, and edge dev kits.</p>

<h2 id="why-edge-ai">Why Run AI on the Edge Instead of the Cloud?</h2>
<p>Cloud inference is ideal for massive foundation models, yet everyday tasks—real-time voice isolation, gesture recognition, camera background segmentation, and local semantic search—suffer from round-trip network latency, recurring GPU API costs, and privacy exposure.</p>
<ul>
  <li><strong>Ultra-low latency:</strong> Local inference responds in <code>2ms – 15ms</code> instead of waiting <code>200ms+</code> for a cloud round-trip.</li>
  <li><strong>Privacy by default:</strong> Audio streams, security video frames, and personal notes never leave the device.</li>
  <li><strong>Energy efficiency:</strong> A modern NPU executes matrix multiplications at roughly <strong>5–10× better performance per watt</strong> than a general-purpose CPU or discrete GPU.</li>
  <li><strong>Offline reliability:</strong> Smart locks, wearables, and industrial sensors keep working even when internet connectivity drops.</li>
</ul>

<h2 id="quantization">Understanding INT8 &amp; INT4 Quantization</h2>
<p>Most neural networks are trained in <code>FP32</code> or <code>BF16</code> precision. Deploying those weights directly onto compact silicon consumes excessive memory bandwidth. Quantization compresses weights into 8-bit or 4-bit integers with minimal accuracy loss:</p>
<pre><code>// Example: Converting an FP32 model to INT8 with ONNX Runtime
import onnxruntime as ort
from onnxruntime.quantization import quantize_dynamic, QuantType

quantize_dynamic(
    model_input="vision_model_fp32.onnx",
    model_output="vision_model_int8.onnx",
    weight_type=QuantType.QInt8
)

# Run on local NPU execution provider when available
session = ort.InferenceSession(
    "vision_model_int8.onnx",
    providers=["CoreMLExecutionProvider", "DmlExecutionProvider", "CPUExecutionProvider"]
)</code></pre>

<h2 id="tops-comparison">Comparing Compute Engines for Local Inference</h2>
<table>
  <thead>
    <tr>
      <th>Engine</th>
      <th>Typical Power Draw</th>
      <th>Best Workload</th>
      <th>Memory Bottleneck</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>CPU (SIMD/AVX)</td>
      <td>15W – 45W</td>
      <td>Control flow &amp; tiny models</td>
      <td>Moderate</td>
    </tr>
    <tr>
      <td>Discrete GPU</td>
      <td>75W – 350W</td>
      <td>Training &amp; large LLMs</td>
      <td>High VRAM capacity</td>
    </tr>
    <tr>
      <td>Dedicated NPU</td>
      <td>2W – 15W</td>
      <td>Always-on CV, ANC &amp; small LLMs</td>
      <td>Unified LPDDR5X bandwidth</td>
    </tr>
  </tbody>
</table>

<blockquote>
  <strong>Key Engineering Takeaway:</strong> Peak TOPS numbers only tell half the story. Real-world tokens-per-second and frame latency depend just as heavily on <em>unified memory bandwidth</em> and operator compiler support (ONNX, TensorRT, CoreML, OpenVINO).
</blockquote>

<h2 id="choosing-hardware">Choosing the Right Edge AI Hardware</h2>
<p>If you are prototyping vision pipelines or running local quantized models, look for at least <strong>16GB of unified LPDDR5X memory</strong>, a thermal envelope under 25W, and native support for FP16/INT8 mixed precision. Explore our <a href="/shop.html?category=ai-compute" class="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">AI &amp; Compute collection</a> to test production-ready edge dev kits.</p>
`,
      },
      {
        title: 'USB4 v2 & Thunderbolt 5: The Complete Engineering Guide to 120Gbps Connectivity',
        slug: 'usb4-v2-thunderbolt-5-guide',
        category: 'Hardware & I/O',
        excerpt: 'From PAM-3 signaling and Bandwidth Boost to 240W EPR charging, learn what actually differentiates USB4 v2, Thunderbolt 5, and older USB-C cables.',
        meta_title: 'USB4 v2 vs Thunderbolt 5 Explained: Speed, Power & Cables | Nexivo',
        meta_description: 'Deep technical breakdown of USB4 v2 and Thunderbolt 5: PAM-3 signaling, 80Gbps/120Gbps Bandwidth Boost, 240W PD 3.1 charging, and how to pick the right dock.',
        meta_keywords: 'USB4 v2, Thunderbolt 5, 120Gbps, PAM-3 signaling, 240W USB-C, PD 3.1 EPR, docking station guide, Nexivo',
        image_url: '/assets/images/blog-usb4.jpg',
        author: 'Ananya Nair · Hardware Engineer',
        read_time: '6 min read',
        published_at: '2026-12-14',
        content: `
<p>Not all USB-C cables are created equal. Two connectors can look physically identical yet differ by <strong>40× in data throughput</strong> and <strong>4× in power delivery</strong>. With USB4 v2 and Thunderbolt 5 now arriving on creator workstations and docking stations, understanding the underlying physical layer saves both money and troubleshooting hours.</p>

<h2 id="pam3-signaling">How PAM-3 Signaling Unlocks 80Gbps–120Gbps</h2>
<p>Legacy USB4 and Thunderbolt 4 relied on <strong>NRZ (Non-Return-to-Zero)</strong> signaling—encoding 1 bit per clock transition across two voltage levels. USB4 v2 upgrades the physical layer to <strong>PAM-3 (Pulse Amplitude Modulation with 3 levels)</strong>, transmitting more bits per cycle over existing copper traces and passive connectors up to 1 meter.</p>
<ul>
  <li><strong>Symmetric mode:</strong> 40Gbps × 2 lanes transmit + 40Gbps × 2 lanes receive = <strong>80Gbps bi-directional</strong>.</li>
  <li><strong>Bandwidth Boost (Asymmetric):</strong> Reallocates 3 lanes to transmit and 1 lane to receive, hitting <strong>120Gbps downstream</strong> for dual 8K or triple 4K@144Hz monitors.</li>
</ul>

<h2 id="spec-matrix">Thunderbolt 4 vs USB4 v2 vs Thunderbolt 5</h2>
<table>
  <thead>
    <tr>
      <th>Feature</th>
      <th>Thunderbolt 4</th>
      <th>USB4 v2 (80Gbps)</th>
      <th>Thunderbolt 5</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Bi-Directional Bandwidth</td>
      <td>40 Gbps</td>
      <td>80 Gbps</td>
      <td>80 Gbps (120 Gbps Boost)</td>
    </tr>
    <tr>
      <td>PCIe Tunneling</td>
      <td>32 Gbps min</td>
      <td>Optional / Gen4</td>
      <td>64 Gbps (Gen4 x4)</td>
    </tr>
    <tr>
      <td>Max Power Delivery</td>
      <td>Up to 100W (140W opt.)</td>
      <td>Up to 240W EPR</td>
      <td>140W min / 240W max</td>
    </tr>
    <tr>
      <td>Signaling</td>
      <td>NRZ</td>
      <td>PAM-3</td>
      <td>PAM-3</td>
    </tr>
  </tbody>
</table>

<h2 id="pd-epr">240W EPR Charging &amp; E-Marker Chips</h2>
<p>Every certified high-power cable contains a tiny <strong>E-Marker microchip</strong> inside the connector housing that advertises voltage, current, and lane speed over the USB-C Configuration Channel (CC) pin during handshake:</p>
<pre><code>// Simplified USB PD 3.1 EPR power profile negotiation
PDO_1:  5V  @ 3A  ->  15W  (Phones &amp; Earbuds)
PDO_2:  9V  @ 3A  ->  27W  (Fast Mobile Charge)
PDO_3: 20V  @ 5A  -> 100W  (Standard Ultrabooks)
EPR_1: 28V  @ 5A  -> 140W  (Creator Laptops &amp; Docks)
EPR_2: 48V  @ 5A  -> 240W  (Workstation Class Devices)</code></pre>

<blockquote>
  <strong>Buying Tip:</strong> Always check for a braided cable rated <code>240W / 80Gbps</code> with a verified E-Marker chip. Plugging a 60W charge-only cable into a Thunderbolt dock will throttle your external display and NVMe SSD enclosures.
</blockquote>

<h2 id="setup-checklist">Single-Cable Desk Setup Checklist</h2>
<ol>
  <li>Pair a <strong>140W GaN charger</strong> with an active or passive certified USB4 v2 cable.</li>
  <li>Verify your dock supports <strong>2.5GbE LAN</strong> and <strong>DisplayPort 2.1</strong> passthrough for high-refresh monitors.</li>
  <li>Check our <a href="/shop.html?category=laptops-hubs" class="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">Laptops &amp; Hubs catalog</a> for tested Thunderbolt docks and braided 240W cables.</li>
</ol>
`,
      },
      {
        title: 'Spatial Audio & Hybrid Active Noise Cancellation: Inside Modern Wireless Acoustics',
        slug: 'spatial-audio-hybrid-anc-architecture',
        category: 'Audio Engineering',
        excerpt: 'A technical walkthrough of feedforward + feedback ANC phase inversion, HRTF head-tracking filters, and why Bluetooth LE Audio and LDAC matter for audiophiles.',
        meta_title: 'How Hybrid ANC & Spatial Audio Work (Technical Deep Dive) | Nexivo',
        meta_description: 'Explore the DSP engineering behind hybrid active noise cancellation, phase-inverted anti-noise, HRTF spatial audio, and lossless Bluetooth codecs like LDAC and aptX.',
        meta_keywords: 'Hybrid ANC, Spatial Audio, Active Noise Cancellation, HRTF, LDAC, Bluetooth LE Audio, DSP headphones, Nexivo',
        image_url: '/assets/images/blog-spatial-audio.jpg',
        author: 'Kabir Verma · Acoustic DSP Lead',
        read_time: '6 min read',
        published_at: '2026-12-18',
        content: `
<p>Modern wireless headphones are miniature digital signal processing (DSP) computers worn over your ears. Delivering crisp <strong>-48dB active noise cancellation</strong> while simultaneously rendering 360-degree <strong>head-tracked spatial audio</strong> requires sub-microsecond acoustic modeling.</p>

<h2 id="hybrid-anc">Feedforward vs. Feedback vs. Hybrid ANC</h2>
<p>Active Noise Cancellation creates an inverted sound wave (180° out of phase) to destructively interfere with ambient noise before it reaches your eardrum:</p>
<ul>
  <li><strong>Feedforward ANC:</strong> External microphones capture incoming sound early, giving the DSP extra time to compute anti-noise for mid-to-high frequencies (500Hz – 2kHz).</li>
  <li><strong>Feedback ANC:</strong> Internal microphones inside the earcup listen to what actually reached your ear, dynamically correcting low-frequency rumble (50Hz – 300Hz) and seal leaks from glasses.</li>
  <li><strong>Hybrid ANC:</strong> Combines both loops using adaptive LMS (Least Mean Squares) filtering, delivering smooth cancellation across the widest frequency band without hiss or "cabin pressure."</li>
</ul>

<pre><code>// Conceptual adaptive anti-noise loop in DSP
void process_anc_sample(float ext_mic, float err_mic, Filter *W) {
    float anti_noise = -dot_product(W-&gt;coeffs, W-&gt;buffer);
    output_to_driver(anti_noise);

    // Update FIR filter taps to minimize residual error
    for (int i = 0; i &lt; W-&gt;taps; i++) {
        W-&gt;coeffs[i] += W-&gt;mu * err_mic * W-&gt;buffer[i];
    }
}</code></pre>

<h2 id="hrtf-spatial">How Spatial Audio Tricks Your Brain (HRTF)</h2>
<p>Humans locate sounds in 3D space using two primary cues: <strong>Interaural Time Difference (ITD)</strong>—the microseconds a sound takes to travel from the nearer ear to the farther ear—and <strong>Interaural Level Difference (ILD)</strong>, plus spectral pinna reflections. A <strong>Head-Related Transfer Function (HRTF)</strong> applies those exact filters in real time while a 6-axis IMU gyroscope updates the virtual soundstage as you turn your head.</p>

<h2 id="codecs">Bluetooth Audio Codec Comparison</h2>
<table>
  <thead>
    <tr>
      <th>Codec</th>
      <th>Max Bitrate</th>
      <th>Max Sample Depth</th>
      <th>Typical Latency</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>SBC</td>
      <td>328 kbps</td>
      <td>16-bit / 48 kHz</td>
      <td>150 – 220 ms</td>
    </tr>
    <tr>
      <td>AAC</td>
      <td>256 kbps</td>
      <td>16-bit / 44.1 kHz</td>
      <td>120 – 180 ms</td>
    </tr>
    <tr>
      <td>LDAC</td>
      <td>990 kbps</td>
      <td>24-bit / 96 kHz</td>
      <td>90 – 140 ms</td>
    </tr>
    <tr>
      <td>LC3 / aptX Lossless</td>
      <td>Up to 1.2 Mbps</td>
      <td>16-bit CD Lossless</td>
      <td>20 – 45 ms</td>
    </tr>
  </tbody>
</table>

<blockquote>
  <strong>Acoustic Engineering Tip:</strong> Passive isolation still handles frequencies above 3kHz far better than DSP alone. Always check earpad seal and driver tuning before judging ANC specs purely by decibel numbers.
</blockquote>

<p>Ready to experience flagship hybrid ANC and head-tracked spatial sound? Browse our <a href="/shop.html?category=audio-anc" class="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">Audio &amp; ANC lineup</a> engineered for both studio accuracy and daily travel.</p>
`,
      },
    ];

    blogs.forEach((b) => {
      run(
        `INSERT INTO blogs
          (title, slug, category, excerpt, content, meta_title, meta_description, meta_keywords, image_url, author, read_time, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          b.title,
          b.slug,
          b.category,
          b.excerpt,
          b.content,
          b.meta_title,
          b.meta_description,
          b.meta_keywords,
          b.image_url,
          b.author,
          b.read_time,
          b.published_at,
        ],
        false
      );
    });
  }

  saveDb();
}

async function initDb() {
  if (db) return db;
  ensureDir(DB_PATH);
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }
  createSchema();
  seedIfNeeded();
  return db;
}

module.exports = {
  initDb,
  queryAll,
  queryOne,
  run,
  saveDb,
  slugify,
  DB_PATH,
};
