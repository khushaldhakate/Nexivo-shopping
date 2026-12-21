# Nexivo — Modern E-Commerce Web Application

A full-stack, mobile-friendly, SEO-optimized e-commerce platform built with **HTML, Tailwind CSS, JavaScript, Node.js, Express, and SQLite (`sql.js`)**, ready for one-click deployment on **Render**.

## Key Features
- **Custom Brand & Logo**: **Nexivo** geometric emblem & wordmark (`public/assets/logo.svg`, `public/assets/favicon.svg`).
- **Light & Dark Mode**: Defaults to **Light Mode** with an instant toggle persisted in `localStorage`.
- **Smooth UI/UX & Animations**: Scroll reveals, glassmorphic navigation, slide-over shopping cart drawer, shimmer loading skeletons, toast notifications, and responsive mobile drawer.
- **Actors & SHA-256 Auth**:
  - **Customer (`users` table)**: `name`, `email`, `contact` (digits only, max 10 digits), `address`, `password` (SHA-256 hex).
  - **Admin (`admins` table)**: `mail`, `address`, `password` (SHA-256 hex).
- **Complete Admin Control (`/admin.html`)**:
  1. **Add Categories**
  2. **Update Categories** (name, slug, description, icon, image, sort order)
  3. **Delete Categories** (safely reassign items to another category before deletion)
  4. **Change Categories** (bulk move all items between categories *and* quick inline dropdown per product row)
  5. **Add, Edit & Delete Items and Prices** (with stock, SKU, badge, featured flag, image presets)
  6. **Order Management & Customer List** (displays masked SHA-256 password hash preview)
- **Technical Blogs for SEO & Organic Traffic (`/blogs.html`)**:
  - 3 in-depth, illustrated technical articles with code snippets, comparison tables, reading progress bar, auto-generated Table of Contents, and `BlogPosting` JSON-LD schema:
    1. *Edge AI Explained: How On-Device NPUs Power Faster, Private Smart Devices*
    2. *USB4 v2 & Thunderbolt 5: The Complete Engineering Guide to 120Gbps Connectivity*
    3. *Spatial Audio & Hybrid Active Noise Cancellation: Inside Modern Wireless Acoustics*

## Default Seeded Credentials
- **Admin**: `admin@nexivo.store` / `Admin@123`
- **Customer**: `aarav@nexivo.store` / `User@123`

> Passwords are hashed using SHA-256 as specified in `prompt.txt`. For high-security production systems beyond lab requirements, consider upgrading to salted `bcrypt` or `argon2`.

## Local Setup & Run
```bash
npm install
npm run build:css
npm start
```
Open `http://localhost:3000`.

## Deploy to Render
This project includes a ready-to-use `render.yaml` Blueprint.
1. Push `pratical_1` to a GitHub repository.
2. On [Render](https://render.com), click **New → Blueprint** (or **New → Web Service**).
3. Set:
   - **Build Command**: `npm install && npm run build:css`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
   - **Environment Variable** `SITE_URL`: your live Render URL (e.g. `https://nexivo-store.onrender.com`) so canonical URLs, `/robots.txt`, and `/sitemap.xml` point to your live domain.
   - *(Optional)* Attach a Render Persistent Disk and set `DB_PATH=/var/data/nexivo.db` so data survives redeploys (on the free tier `render.yaml` uses `/tmp/nexivo.db` which auto-seeds on restart).

## SEO Ranking Checklist (Google & Bing)
1. **Dynamic XML Sitemap**: Live at `/sitemap.xml` (automatically includes categories, products, and all blog posts).
2. **Dynamic `robots.txt`**: Live at `/robots.txt` pointing crawlers to `/sitemap.xml`.
3. **Server-Side Meta Injection**: `/product.html?slug=...` and `/blog.html?slug=...` dynamically inject unique `<title>`, `<meta name="description">`, `<meta name="keywords">`, Open Graph, Twitter Cards, canonical URL, and JSON-LD (`Product` / `BlogPosting`).
4. **After deploying to Render**:
   - Verify your site in **Google Search Console** and submit `https://<your-domain>/sitemap.xml`.
   - Verify your site in **Bing Webmaster Tools** (you can import directly from GSC) and submit `/sitemap.xml`.
   - Share your 3 technical blog posts on LinkedIn, Dev.to, Reddit (`r/hardware`, `r/LocalLLaMA`, `r/headphones`), and X to earn early backlinks and referral traffic within the first month.
   - Publish 1–2 new technical articles weekly to steadily grow long-tail search impressions.
