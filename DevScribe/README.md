# ⚡ DevScribe — Full-Stack Engineering Blogging Platform

> A modern, responsive full-stack technical publishing platform and personal engineering journal designed and built by **Kanak** (`@kanak_codes`).

Built with **Node.js**, **Express.js**, **MongoDB (Mongoose)** *(with automatic serverless-safe local JSON fallback)*, **JWT authentication**, **`bcryptjs` password hashing**, and a clean, responsive **HTML5 / CSS3 / Vanilla ES6+ JavaScript** frontend.

---

## ✨ Key Features

- **🔐 Secure JWT Authentication & 6-Digit OTP Verification**
  - Strict email & 5-point password strength validation with live progress checklist.
  - Two-step 6-digit OTP registration verification & custom Profile Photo (DP) upload.
  - Server-side `bcryptjs` password hashing (`select: false` in Mongoose schema) and JWT revocation on logout (`POST /api/auth/logout`).
- **🛡️ Protected Private Dashboard & User Profile**
  - Route guards on both frontend (`dashboard.html`, `create-blog.html`) and backend (`GET /api/posts/my`, `GET /api/dashboard/posts`).
  - Displays **only the logged-in user's own blogs** and personal analytics (Views, Reactions, Comments).
  - Full **User Profile** panel & **Edit Profile** modal (`PUT /api/auth/profile`) with DP upload, handle, and bio updates, plus one-click **Logout**.
- **📝 Full Blog CRUD + Live Markdown Studio**
  - Create, Read, Update (`PUT`/`PATCH`), and Delete blogs with author ownership verification.
  - Split-screen Markdown editor (`create-blog.html`) with formatting toolbar, tag chips, cover presets, and live preview.
- **📄 Dedicated Individual Blog Details Page (`blog.html`)**
  - Dynamic `/blog.html?id=<story-id>` (and `/blog/:id`) view with atomic view counter increment, full Markdown code blocks with one-click copy, native **Web Speech API** audio narration, emoji reactions (`🔥`, `💡`, `🚀`, `☕`), discussion comments, owner Edit/Delete actions, and related stories.
- **🔍 Database-Backed Search, Category Filters & Sorting**
  - Real-time search across title, excerpt, content, tags, and author; category chips (`Architecture`, `System Design`, `Modern CSS`, `Deep Dives`, `General Engineering`); and sorting (`Newest`, `Most Read`, `Top Reacted`, `Oldest`).
- **🎨 3-Theme Editorial UI & Mobile Responsiveness**
  - Switch seamlessly between **Obsidian** (dark), **Parchment** (light), and **Aurora** (sapphire) themes, plus dynamic reader font scaling (`A-` / `A+`) and reading progress indicator.

---

## 📁 Project Structure

```
DevScribe/
├── api/
│   └── index.js                 # Vercel serverless Express entry point
├── assets/
│   └── kanak.jpg                # Official author avatar
├── css/
│   ├── style.css                # Global design system, 3-theme engine, responsive navbar
│   ├── home.css                 # Hero spotlight, search/filter controls, responsive card grid
│   ├── blog.css                 # Individual blog details page, reactions, comments, related grid
│   ├── auth.css                 # Split auth layout, strength meter, OTP inputs, DP picker
│   ├── dashboard.css            # Private author banner, metrics, CRUD table, profile modal
│   └── editor.css               # Split-screen Markdown studio & tag chip manager
├── js/
│   ├── api.js                   # Production-ready REST API client & DB status indicator
│   ├── app.js                   # Theme engine, session verification, speech synth, XSS escape
│   ├── auth.js                  # Login, OTP registration & redirect handling
│   ├── home.js                  # Database blog feed, search, category filter & sort
│   ├── blog.js                  # Individual blog details, reactions, comments & delete modal
│   ├── dashboard.js             # Protected user-only dashboard, profile editor & logout
│   └── editor.js                # Markdown studio (Create & Update blog posts)
├── server/
│   ├── config/db.js             # MongoDB (Mongoose) connection + auto-seed + serverless-safe fallback
│   ├── models/
│   │   ├── User.js              # Mongoose User schema (hidden passwordHash)
│   │   └── Post.js              # Mongoose Post schema (tags, reactions, comments, views)
│   ├── controllers/
│   │   ├── authController.js    # OTP, register, login, profile update, logout
│   │   └── postController.js    # Full CRUD, user-scoped dashboard feed, reactions & comments
│   ├── middleware/
│   │   ├── authMiddleware.js    # JWT verification & logout token revocation store
│   │   └── securityMiddleware.js # Security HTTP headers & NoSQL injection sanitizer
│   ├── routes/
│   │   ├── authRoutes.js        # /api/auth/* routes
│   │   └── postRoutes.js        # /api/posts/* CRUD & /my protected feed
│   ├── data/                    # Initial seed & local JSON persistence fallback
│   ├── test-api.js              # Automated 24-test backend, CRUD & security suite
│   └── server.js                # Express app & static file server
├── index.html                   # Home feed (Search, Category Filters, Sort)
├── blog.html                    # Individual blog details view
├── login.html                   # Author Sign In
├── register.html                # Registration + 6-digit OTP Verification
├── dashboard.html               # Protected User Dashboard & Profile Manager
├── create-blog.html             # Protected Markdown Blog Studio
├── vercel.json                  # Vercel deployment & API rewrite config
├── render.yaml                  # Render Web Service deployment blueprint
├── package.json                 # Dependencies & npm scripts
├── .env.example                 # Environment variables template
├── start.bat                    # Windows 1-click local launcher
└── README.md                    # Documentation
```

---

## 📡 REST API Reference

Base URL: `/api` (e.g., `http://localhost:5000/api` locally or `https://<your-domain>/api` in production)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & active database (`mongodb` / fallback) status |
| `POST` | `/api/auth/send-otp` | Public | Validate email/password and dispatch 6-digit OTP |
| `POST` | `/api/auth/verify-otp` | Public | Verify OTP, hash password, create user & return JWT |
| `POST` | `/api/auth/register` | Public | Direct registration endpoint |
| `POST` | `/api/auth/login` | Public | Authenticate credentials and issue JWT |
| `GET` | `/api/auth/me` | **Private (JWT)** | Validate session & fetch current user profile |
| `PUT` | `/api/auth/profile` | **Private (JWT)** | Update logged-in user's name, handle, bio & DP |
| `POST` | `/api/auth/logout` | Public / JWT | Revoke active JWT token on server |
| `GET` | `/api/posts` | Public | Retrieve all blogs (`?status=&category=&search=&sort=`) |
| `GET` | `/api/posts/my` | **Private (JWT)** | Retrieve **only** logged-in user's blogs & analytics |
| `GET` | `/api/dashboard/posts` | **Private (JWT)** | Alias for `/api/posts/my` |
| `GET` | `/api/posts/:id` | Public | Get individual blog details & increment view count |
| `POST` | `/api/posts` | **Private (JWT)** | Create a new blog post |
| `PUT` / `PATCH` | `/api/posts/:id` | **Private (JWT)** | Update an existing blog post (owner verified) |
| `DELETE` | `/api/posts/:id` | **Private (JWT)** | Delete a blog post (owner verified) |
| `POST` | `/api/posts/:id/react` | Public | Increment `fire`, `insight`, `shipped`, or `relatable` |
| `POST` | `/api/posts/:id/comments` | Public | Add a discussion comment |

---

## 🛠️ Local Development Setup

### 1. Environment Variables
Create a `.env` file in the root directory based on `.env.example`:
```env
PORT=5000
JWT_SECRET=your_super_secret_jwt_key
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/devscribe?retryWrites=true&w=majority
```
*(If `MONGODB_URI` is left blank locally, DevScribe automatically falls back to local JSON persistence so you can still develop and run tests offline.)*

### 2. Install & Start
```bash
npm install
npm start
```
Open `http://localhost:5000` in your browser (or double-click `start.bat` on Windows).

### 3. Run Automated Tests
```bash
npm test
```
Runs the 24-test integration suite covering OTP auth, JWT protection, private user-only dashboard isolation, full CRUD, search/category filters, NoSQL injection prevention, and logout token revocation.

---

## ☁️ Deploying to Production (Vercel / Render)

### Option A: Deploy on Render (Full Persistent Node.js Server)
1. Push your repository to GitHub (`DevScribe/`).
2. Go to [Render Dashboard](https://dashboard.render.com/) -> **New +** -> **Web Service** -> Connect your GitHub repo.
3. Set **Root Directory** to `DevScribe`, **Build Command** to `npm install`, and **Start Command** to `npm start`.
4. Add environment variables `MONGODB_URI` (your MongoDB Atlas URI) and `JWT_SECRET`, then click **Create Web Service**.

### Option B: Deploy on Vercel (Serverless Express + Static Frontend)
1. Go to [Vercel](https://vercel.com/new) -> Import your GitHub repository.
2. Set **Root Directory** to `DevScribe` (`vercel.json` and `api/index.js` are already pre-configured).
3. Add `MONGODB_URI` and `JWT_SECRET` under **Environment Variables**, then click **Deploy**.

---

## 🔑 Demo Author Credentials
- **Email**: `kanak@devscribe.io`
- **Password**: `password123`

---

## 📜 Attribution
Designed, architected, and developed by **Kanak** (`@kanak_codes`).
