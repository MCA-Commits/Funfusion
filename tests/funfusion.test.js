'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Create minimal window/localStorage mock for shared JS UMD modules
function createLocalStorageMock() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear()
  };
}

global.window = {
  localStorage: createLocalStorageMock(),
  dispatchEvent: () => {}
};
global.CustomEvent = function CustomEvent(name, detail) {
  return { name, detail };
};

const sessionApi = require('../shared/js/session.js');
const catalogApi = require('../shared/js/catalog.js');
const watchlistApi = require('../shared/js/watchlist.js');
const rootServer = require('../server.js');
const blogReviewServer = require('../blog-review/server.js');

// 1. Session tests
assert(sessionApi.getSession() === null, 'Session should start null');
const savedSession = sessionApi.setSession({ email: 'alex@funfusion.tv', provider: 'Email', mode: 'signup' });
assert(savedSession && savedSession.name === 'alex', 'Should derive name from email');
assert(sessionApi.isAuthenticated() === true, 'Should report authenticated');
assert(sessionApi.getSession().mode === 'signup', 'Should preserve signup mode');
sessionApi.clearSession();
assert(sessionApi.isAuthenticated() === false, 'Session should clear cleanly');

// Corrupted session handling
global.window.localStorage.setItem(sessionApi.STORAGE_KEY, '{broken-json');
assert(sessionApi.getSession() === null, 'Corrupted session JSON should safely return null');

// 2. Catalog tests
const allCatalog = catalogApi.getAll();
assert(allCatalog.length >= 10, 'Catalog should contain curated titles');
assert(catalogApi.getById('dune-part-two') !== null, 'Should resolve known catalog ID');
assert(catalogApi.getGenres().includes('Sci-Fi'), 'Should extract genres');
const posterHtml = catalogApi.renderPosterVisual({
  title: '<script>xss</script>',
  year: 2026,
  genre: 'Sci-Fi',
  palette: { from: '#000', via: '#111', accent: '#f20c18' },
  motif: 'saturn'
});
assert(!posterHtml.includes('<script>'), 'Poster renderer must escape HTML');

// 3. Watchlist tests
assert(watchlistApi.toggleWatchlist('dune-part-two') === true, 'Should add to watchlist');
assert(watchlistApi.toggleFavourite('dune-part-two') === true, 'Should add to favourites');
assert(watchlistApi.toggleWatched('shadow-protocol') === true, 'Should mark watched');
assert(watchlistApi.getCounts().watchlist === 1, 'Watchlist count should be 1');
assert(watchlistApi.getCounts().totalUnique === 2, 'Unique saved count should be 2');
watchlistApi.removeFromAll('dune-part-two');
assert(watchlistApi.isInWatchlist('dune-part-two') === false, 'Should remove from watchlist');
assert(watchlistApi.isFavourite('dune-part-two') === false, 'Should remove from favourites');
watchlistApi.clearAll();
assert(watchlistApi.getCounts().totalUnique === 0, 'clearAll should empty saved state');

// Corrupted watchlist handling
global.window.localStorage.setItem(watchlistApi.STORAGE_KEY, JSON.stringify({ watchlistIds: 'bad', favouriteIds: null }));
assert(Array.isArray(watchlistApi.getState().watchlistIds), 'Corrupted watchlist should normalize arrays');

// 4. Verify every HTML local asset/script/stylesheet reference resolves on disk
const htmlEntries = [
  'index.html',
  'home/index.html',
  'login/index.html',
  'watchlist-favourites/index.html',
  'blog-review/index.html'
];

const rootDir = path.resolve(__dirname, '..');
htmlEntries.forEach((relHtml) => {
  const fullHtml = path.join(rootDir, relHtml);
  const content = fs.readFileSync(fullHtml, 'utf8');
  const htmlDir = path.dirname(fullHtml);
  const matches = [...content.matchAll(/(?:href|src)=["']([^"'#?]+)["']/g)];
  matches.forEach((m) => {
    const target = m[1];
    if (/^(https?:|mailto:|data:|javascript:)/i.test(target)) return;
    const resolved = path.resolve(htmlDir, target);
    assert(fs.existsSync(resolved), `Missing local asset referenced in ${relHtml}: ${target}`);
  });
});

// 5. Server request-handler integration tests (works without requiring TCP port bind)
function dispatchRequest(serverInstance, reqPath, method = 'GET') {
  return new Promise((resolve) => {
    const headers = {};
    let statusCode = 0;
    const chunks = [];

    const req = { url: reqPath, method };
    const res = {
      writeHead(code, hdrs) {
        statusCode = code;
        Object.keys(hdrs || {}).forEach((k) => {
          headers[k.toLowerCase()] = hdrs[k];
        });
      },
      end(data) {
        if (data !== undefined && data !== null) {
          chunks.push(Buffer.isBuffer(data) ? data : Buffer.from(String(data)));
        }
        resolve({
          status: statusCode,
          headers,
          body: Buffer.concat(chunks).toString('utf8')
        });
      }
    };

    serverInstance.handleRequest(req, res);
  });
}

async function runServerTests() {
  const home = await dispatchRequest(rootServer, '/');
  assert(home.status === 200, 'Root / should return 200');
  assert(home.body.includes('Discover Stories Worth Watching'), 'Root should serve FunFusion Homepage');
  assert(home.headers['x-content-type-options'] === 'nosniff', 'Should include nosniff header');

  const routes = [
    '/home/index.html',
    '/home/',
    '/login/index.html',
    '/login/login.css',
    '/login/login.js',
    '/login/assets/poster-collage.jpg',
    '/blog-review/index.html',
    '/blog-review/index.html?q=Dune',
    '/watchlist-favourites/index.html',
    '/watchlist-favourites/watchlist.css',
    '/watchlist-favourites/watchlist.js',
    '/shared/css/theme.css',
    '/shared/js/session.js',
    '/shared/js/catalog.js',
    '/shared/js/watchlist.js',
    '/shared/js/navbar.js'
  ];

  for (const r of routes) {
    const res = await dispatchRequest(rootServer, r);
    assert(res.status === 200, `Expected 200 for ${r}, got ${res.status}`);
  }

  const headHome = await dispatchRequest(rootServer, '/', 'HEAD');
  assert(headHome.status === 200, 'HEAD / should return 200');
  assert(headHome.body === '', 'HEAD / body must be empty');

  const traversal = await dispatchRequest(rootServer, '/../package.json');
  assert(traversal.status === 403 || traversal.status === 404, 'Traversal must be blocked');

  const badEncoding = await dispatchRequest(rootServer, '/%E0%A4%A');
  assert(badEncoding.status === 400, 'Malformed URI should return 400');

  const badMethod = await dispatchRequest(rootServer, '/', 'POST');
  assert(badMethod.status === 405, 'POST should return 405');

  const notFound = await dispatchRequest(rootServer, '/nonexistent-page.html');
  assert(notFound.status === 404, 'Missing file should return 404');

  // Standalone blog-review server check
  const standalone = await dispatchRequest(blogReviewServer, '/');
  assert(standalone.status === 200, 'Standalone blog-review server / should return 200');
  assert(standalone.body.includes('BlogsReviewsModule.mount'), 'Standalone should serve blog-review entry');
}

runServerTests()
  .then(() => {
    console.log('All FunFusion integration & unit tests passed!');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
