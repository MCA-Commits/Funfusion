# FunFusion — Entertainment, Streaming & Reviews Web Application

**FunFusion** is a modular entertainment discovery, watchlist, and editorial review web application built with **HTML5**, **CSS3**, and **Vanilla JavaScript** (plus a zero-dependency Node.js static server for local development and testing).

---

## Technologies Used

- **HTML5** – Semantic multi-page structure and accessible modals/forms.
- **CSS3** – Shared design tokens (`shared/css/theme.css`), responsive CSS Grid/Flexbox layouts, and smooth transitions.
- **Vanilla JavaScript** – Modular client-side state, catalog filtering, watchlist management, and interactive blogs/reviews.
- **LocalStorage** – Browser persistence for user session (`FunFusionSession`), watchlist/favourites (`FunFusionWatchlist_v1`), and blogs/reviews (`entertainment_blogs_reviews_v1`).
- **Node.js (Built-ins Only)** – Zero-dependency static HTTP server (`server.js`) and test suites.

---

## Project Structure

```text
Funfusion/
├── index.html                        # Main FunFusion Homepage (Hero, Catalog, Editorial Spotlight)
├── package.json                      # Root start & test scripts
├── server.js                         # Zero-dependency Node static server for the entire app
├── README.md
│
├── shared/                           # Shared styling, navigation, and browser state utilities
│   ├── css/
│   │   └── theme.css
│   └── js/
│       ├── catalog.js                # Curated Movies & TV Shows catalog + vector poster art
│       ├── navbar.js                 # Shared responsive navbar & footer across modules
│       ├── session.js                # FunFusionSession localStorage helper
│       └── watchlist.js              # FunFusionWatchlist_v1 localStorage helper
│
├── home/                             # Homepage styles, logic, and /home/ redirect entry
│   ├── index.html                    # Redirects cleanly to ../index.html
│   ├── home.css
│   └── home.js
│
├── login/                            # Split-card Login & Sign Up module
│   ├── assets/
│   │   └── poster-collage.jpg
│   ├── index.html
│   ├── login.css
│   └── login.js
│
├── blog-review/                      # Standalone & integrated Editorial Blogs & Reviews module
│   ├── index.html
│   ├── package.json
│   ├── server.js
│   ├── README.md
│   ├── src/
│   │   ├── blogsReviewsModule.js
│   │   ├── components/renderers.js
│   │   ├── core/store.js
│   │   ├── data/seedData.js
│   │   └── styles/blogs-reviews.css
│   └── tests/store.test.js
│
├── watchlist-favourites/             # Personal Watchlist, Favourites & Watched library
│   ├── index.html
│   ├── watchlist.css
│   └── watchlist.js
│
└── tests/
    └── funfusion.test.js             # Shared, Watchlist, Catalog & HTTP server integration tests
```

---

## Core Modules

1. **Homepage (`index.html`, `home/`)**
   - Interactive featured title spotlight with FunFusion Originals collage preview.
   - Live metrics synced with the catalog, Watchlist, and Blogs & Reviews store.
   - Filterable and searchable Movies & TV catalog (`All`, `Movies`, `TV Shows`, genres, sorting) with title detail modal.
   - Live Editorial Blogs & Community Reviews spotlight with spoiler-safe cards linking into `blog-review/`.

2. **Login (`login/`)**
   - Responsive split-card UI pairing the cinematic poster collage with a `#222222` auth panel and `#f20c18` branding.
   - Email validation, Sign In / Create Account toggle, demo social sign-in buttons, and `FunFusionSession` persistence.

3. **Blogs & Reviews (`blog-review/`)**
   - Editorial essays, reader comments, critic & audience reviews, 5★–1★ distribution filter, spoiler reveal toggle, helpful upvotes, bookmarks, and publish modals.
   - Works both integrated inside FunFusion and standalone via `npm start` in `blog-review/`.

4. **Watchlist & Favourites (`watchlist-favourites/`)**
   - Tabbed personal library (`All Saved`, `Watchlist`, `Favourites`, `Watched`), live search, type filtering, quick status toggles, and deep links to reviews.

---

## Running Locally & Testing

### Run the full FunFusion app
```bash
npm start
```
Then open `http://127.0.0.1:4173` in your browser.

### Run all tests
```bash
npm test
npm --prefix blog-review test
```
