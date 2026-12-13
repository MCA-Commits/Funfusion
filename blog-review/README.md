# Movies & TV — Blogs & Reviews Module

A lightweight, zero-dependency, standalone **Blogs & Reviews module** built with **Vanilla HTML, CSS, and JavaScript** for a Movies & TV Shows entertainment website.

It works out of the box—either by opening `index.html` directly in a browser or by running the included zero-dependency Node static server—and can be dropped straight into an existing website.

---

## Features

- **Editorial Blogs & Deep Dives**
  - Featured + responsive article grid for Movies & TV Shows
  - Full-article reader modal with spotlight metadata, interactive reader comments, and own-comment deletion
  - Publish, **Edit**, and **Delete** your own blog articles directly from the UI
  - Save / Bookmark articles (`Saved` tab)
- **Critic & Audience Reviews**
  - Overall rating summary bar with 5★–1★ distribution filter
  - Filter by category (`Movies` / `TV Shows`), reviewer role (`Critic` / `Audience`), and star rating
  - **Spoiler Protection** toggle (blurs spoiler reviews until clicked)
  - Pros & Cons chips, Helpful (`▲`) upvote counter, and Write / **Edit** / **Delete** Review modals
- **Search, Sort & Persistence**
  - Live search across titles, shows/movies, authors, tags, and review content
  - Sort by Latest, Highest Rated, Most Helpful, or Most Discussed
  - Automatic `localStorage` persistence with a **Reset Demo Data** action
- **Scoped CSS & XSS-Safe Rendering**
  - All styles are scoped under `.br-module` with `.br-*` class prefixes so they will not collide with your host site's CSS

---

## Project Structure

```text
├── index.html                  # Standalone entry page (works via file:// or HTTP server)
├── package.json                # Scripts for running the local server & unit tests
├── server.js                   # Optional zero-dependency Node static server
├── src/
│   ├── blogsReviewsModule.js   # Main mountable module API (BlogsReviewsModule.mount)
│   ├── components/
│   │   └── renderers.js        # XSS-safe HTML renderers
│   ├── core/
│   │   └── store.js            # State management & localStorage persistence
│   ├── data/
│   │   └── seedData.js         # Sample Movies & TV blogs and reviews
│   └── styles/
│       └── blogs-reviews.css   # Scoped cinema-editorial styles
└── tests/
    └── store.test.js           # Node unit tests (no external test runner needed)
```

---

## Quick Start (Run Locally)

### Option 1: Open directly in your browser
Double-click `index.html` (or open it in Chrome/Edge/Firefox). No build tools or `npm install` needed.

### Option 2: Run with the included Node server (Node.js 18+)
```bash
git clone <your-repo-url>
cd <repo-folder>
npm start
```
Then open `http://127.0.0.1:4173` in your browser.

*(You can also use `python -m http.server 4173` or VS Code Live Server.)*

---

## Run Tests

```bash
npm test
```

---

## Embed Into Your Existing Website

1. Copy the `src/` folder into your website project.
2. Include the scoped stylesheet and scripts on the page where you want the module:

```html
<link rel="stylesheet" href="./src/styles/blogs-reviews.css" />

<div id="blogs-reviews-root"></div>

<script src="./src/data/seedData.js"></script>
<script src="./src/core/store.js"></script>
<script src="./src/components/renderers.js"></script>
<script src="./src/blogsReviewsModule.js"></script>
<script>
  const moduleInstance = window.BlogsReviewsModule.mount('#blogs-reviews-root', {
    eyebrow: 'Your Site Name',
    title: 'Blogs & Reviews',
    subtitle: 'Latest film essays and community ratings.',
    defaultTab: 'all', // 'all' | 'blogs' | 'reviews' | 'saved'
    storageKey: 'my_site_blogs_reviews_v1',
    onReviewSubmit(review) {
      // Optional hook: POST review to your backend API
      console.log('New review:', review);
    },
    onBlogPublish(blog) {
      // Optional hook: POST blog to your backend API
      console.log('New blog:', blog);
    }
  });
</script>
```

3. To tear down the module cleanly (for example in an SPA route change), call `moduleInstance.destroy()`.
