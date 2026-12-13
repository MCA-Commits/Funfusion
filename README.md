# FunFusion — Movies, Series, Watchlist & Editorial Reviews

**FunFusion** is a zero-external-dependency full-stack web application built with **HTML5**, **CSS3**, **Vanilla JavaScript (UMD)**, and **Node.js built-in modules (`http`, `fs`, `path`, `crypto`, `tls`, `node:sqlite`)** running on Node.js 22+.

---

## Folder Structure

```text
├── frontend/                  # Client pages, UI styles, shared scripts & assets
│   ├── index.html             # Root auth redirect entry screen
│   ├── login/                 # Login, Signup & Password Reset UI
│   ├── home/                  # Homepage, Hero Showcase & Movie Catalog UI
│   ├── watchlist-favourites/  # Personal Watchlist, Favourites & Screening Progress
│   ├── blog-review/           # Blogs & Reviews module (hosted + standalone server/tests)
│   ├── shared/                # Shared cinema theme CSS, poster/video player, session & navbar
│   └── package.json           # Frontend convenience scripts (`start:blogs`, `test`)
├── backend/                   # Node.js server, APIs, SQLite storage, scripts & tests
│   ├── server.js              # Main HTTP server (API routes + serves ../frontend statically)
│   ├── server/                # env, SQLite db, authService, dataService, catalogService, mailer, rateLimiter
│   ├── scripts/               # migrate-db.js, backup-db.js, sync-catalog.js
│   ├── data/                  # Runtime SQLite database (`funfusion.sqlite`) & backups/ (gitignored)
│   ├── tests/                 # End-to-end backend/API/security/migration tests
│   └── package.json           # Backend scripts (`start`, `migrate`, `backup`, `sync-catalog`, `test`)
├── .env.example               # Environment configuration template (root or backend/.env)
└── package.json               # Unified workspace scripts (`start`, `migrate`, `test:all`)
```

## Core Architecture & Technology Stack

- **Backend (`backend/server.js`, `backend/server/`)**: Zero-dependency Node HTTP server enforcing route-level `302` authentication guards, `HttpOnly; SameSite=Lax` cookies, strict static-asset allowlisting against `frontend/`, Content Security Policy (`script-src 'self'`), security headers, JSON `Content-Type` validation (`415`), and SQLite-backed sliding-window rate limiting (`429`).
- **Database (`backend/server/db.js`, `backend/data/funfusion.sqlite`)**: Relational SQLite database (WAL mode, foreign keys, `IMMEDIATE` transactions) storing `users`, `sessions`, `password_reset_codes`, `rate_limits`, `movies`, `watchlists`, `blogs`, `blog_comments`, `blog_bookmarks`, `reviews`, and `review_helpful_votes`.
- **Frontend (`frontend/login/`, `frontend/home/`, `frontend/watchlist-favourites/`, `frontend/blog-review/`, `frontend/shared/`)**: Dark cinema UI (`#090c12` / `#f20c18`), responsive grids (`320px` to `1920px`), real poster images with graceful SVG fallback, privacy-enhanced YouTube video embeds (`youtube-nocookie.com`) + Related Videos + 24s Canvas/WebAudio offline fallback preview, and accessible modals/toasts.

---

## Quick Start (Windows / macOS / Linux)

**Prerequisites:** Node.js **22+** (built-in `node:sqlite` support). No `npm install` packages required!

### 1. Configure Environment Variables (Optional for External Providers)

```bash
cp .env.example .env
```

Key environment variables (all optional for local run):

| Variable | Description | Default |
| :--- | :--- | :--- |
| `PORT` / `HOST` | Server listen port and bind address | `4173` / `127.0.0.1` |
| `NODE_ENV` | `development` or `production` | `development` |
| `FUNFUSION_SESSION_SECRET` | HMAC secret pepper for stored session/OTP hashes | `""` (raw SHA-256 fallback) |
| `FUNFUSION_COOKIE_SECURE` | Set `true` behind HTTPS/TLS reverse proxies | `false` |
| `TMDB_API_KEY` / `TMDB_READ_ACCESS_TOKEN` | Enable live TMDB posters, metadata & official trailers sync | `""` |
| `YOUTUBE_API_KEY` | Enable YouTube Data API v3 promo/interview sync | `""` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Enable real Google OAuth 2.0 login (`/api/auth/oauth/google`) | `""` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Send real password-reset verification emails (never exposed in API JSON) | Dev mode logs to server terminal |

### 2. Initialize / Migrate SQLite Database

Creates a timestamped pre-migration backup of any legacy `auth-store.json` or `app-data.json` inside `backend/data/backups/`, then initializes all tables cleanly inside SQLite:

```bash
npm run migrate
```

### 3. Start the Application

```bash
npm start
# or directly inside backend/:
# npm --prefix backend start
```

Open `http://127.0.0.1:4173` in your browser. Unauthenticated visitors start at `/login/index.html` and redirect automatically to `/home/index.html` after signing in.

*(To run the Editorial Blogs & Reviews module standalone: `npm run start:blogs` or `npm --prefix frontend/blog-review start`.)*

---

## Database Backup, Restore & Catalog Sync

- **Manual Backup:**
  ```bash
  npm run backup
  ```
  Creates a timestamped backup inside `backend/data/backups/`.
- **Restore from Backup:**
  Stop `node backend/server.js`, copy the chosen `.sqlite` snapshot (and remove stale `-wal`/`-shm` files if switching files) back to `backend/data/funfusion.sqlite`, then restart `npm start`.
- **Optional External Catalog Sync (requires TMDB/YouTube API keys in `.env` or `backend/.env`):**
  ```bash
  npm run sync-catalog
  ```

---

## REST API Summary

- **Auth (`/api/auth/*`):** `GET /session`, `GET /providers`, `GET /oauth/google`, `GET /oauth/google/callback`, `POST /register`, `POST /login`, `POST /forgot-password`, `POST /reset-password`, `POST /logout`
- **Catalog (`/api/catalog*`, Auth required):** `GET /api/catalog`, `GET /api/catalog/:id`, `GET /api/catalog/:id/videos`, `POST /api/catalog/:id/sync`
- **Watchlist (`/api/watchlist`, Auth required):** `GET /api/watchlist`, `PUT / POST /api/watchlist`
- **Blogs & Reviews (`/api/blogs-reviews*`, Auth required):** `GET /api/blogs-reviews`, `POST /blogs`, `PATCH / DELETE /blogs/:id`, `POST /blogs/:id/bookmark`, `POST /blogs/:id/comments`, `DELETE /blogs/:id/comments/:commentId`, `POST /reviews`, `PATCH / DELETE /reviews/:id`, `POST /reviews/:id/helpful`, `POST /reset`

---

## Running Tests

```bash
npm test
npm run test:blogs
npm run test:all
# Or per directory:
npm --prefix backend test
npm --prefix frontend test
```
