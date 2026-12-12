'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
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
const uiApi = require('../shared/js/toast.js');
const { createAuthService } = require('../server/authService.js');
const rootServer = require('../server.js');
const blogReviewServer = require('../blog-review/server.js');

// 1. Client Session tests (including expiration & safe next URLs)
assert(sessionApi.getSession() === null, 'Session should start null');
const savedSession = sessionApi.setSession({
  email: 'alex@funfusion.tv',
  provider: 'Email',
  mode: 'signup',
  rememberMe: true
});
assert(savedSession && savedSession.name === 'alex', 'Should derive name from email');
assert(sessionApi.isAuthenticated() === true, 'Should report authenticated');
assert(sessionApi.getSession().mode === 'signup', 'Should preserve signup mode');
assert(sessionApi.getSession().rememberMe === true, 'Should preserve rememberMe flag');

// Expired client session check
sessionApi.setSession({
  email: 'expired@funfusion.tv',
  expiresAt: Date.now() - 1000
});
assert(sessionApi.getSession() === null, 'Expired client session must return null');
assert(sessionApi.isAuthenticated() === false, 'Expired client session must not report authenticated');

// Safe next URL sanitization
assert(sessionApi.sanitizeNextUrl('/home/index.html') === '/home/index.html', 'Internal path allowed');
assert(sessionApi.sanitizeNextUrl('https://evil.example/phish', '../home/index.html') === '../home/index.html', 'External redirect blocked');
assert(sessionApi.sanitizeNextUrl('//evil.example', '../home/index.html') === '../home/index.html', 'Protocol-relative redirect blocked');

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

// 3b. Client-side user-scoped localStorage isolation
sessionApi.setSession({ id: 'usr_alpha', email: 'alpha@funfusion.tv' });
watchlistApi.toggleWatchlist('dune-part-two');
assert(watchlistApi.isInWatchlist('dune-part-two') === true, 'User Alpha should have dune-part-two in scoped watchlist');
assert(watchlistApi.getActiveStorageKey().endsWith('_usr_alpha'), 'Watchlist key should be scoped to usr_alpha');

sessionApi.setSession({ id: 'usr_beta', email: 'beta@funfusion.tv' });
assert(watchlistApi.isInWatchlist('dune-part-two') === false, 'User Beta must NOT see User Alpha localStorage watchlist');
assert(watchlistApi.getCounts().totalUnique === 0, 'User Beta should start with empty scoped watchlist');
watchlistApi.toggleFavourite('andor-s2');

sessionApi.setSession({ id: 'usr_alpha', email: 'alpha@funfusion.tv' });
assert(watchlistApi.isInWatchlist('dune-part-two') === true, 'User Alpha watchlist must remain intact');
assert(watchlistApi.isFavourite('andor-s2') === false, 'User Alpha must NOT see User Beta favourites');
watchlistApi.replaceState({ watchlistIds: ['sinners'], favouriteIds: ['black-ledger'], watchedIds: [] });
assert(watchlistApi.isInWatchlist('sinners') === true && watchlistApi.isFavourite('black-ledger') === true, 'replaceState should restore imported/undo snapshot');
assert(typeof uiApi.showToast === 'function' && typeof uiApi.trapFocus === 'function', 'FunFusionUI helpers should be exported');
sessionApi.clearSession();
watchlistApi.clearAll();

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

// 5. Server request-handler & authentication integration tests
function dispatchRequest(serverInstance, reqPath, options) {
  const opts = typeof options === 'string' ? { method: options } : (options || {});
  const method = opts.method || 'GET';
  const reqHeaders = Object.assign({}, opts.headers || {});
  if (opts.cookie) {
    reqHeaders.cookie = opts.cookie;
  }

  return new Promise((resolve) => {
    const headers = {};
    let statusCode = 0;
    const chunks = [];

    const req = {
      url: reqPath,
      method,
      headers: Object.fromEntries(
        Object.entries(reqHeaders).map(([k, v]) => [k.toLowerCase(), v])
      ),
      body: opts.body
    };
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

function extractCookiePair(setCookieHeader) {
  if (!setCookieHeader) return '';
  const first = Array.isArray(setCookieHeader) ? setCookieHeader[0] : String(setCookieHeader);
  return first.split(';')[0].trim();
}

async function runServerAndAuthTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'funfusion-auth-test-'));
  const tmpAuthPath = path.join(tmpDir, 'auth-store.json');
  const tmpDataPath = path.join(tmpDir, 'app-data.json');
  const testAuthService = createAuthService({
    storePath: tmpAuthPath,
    shortSessionTtlMs: 250 // Short TTL for expiration test
  });
  const testServer = rootServer.createAppServer({
    authService: testAuthService,
    dataStorePath: tmpDataPath
  });

  try {
    // A. Unauthenticated routing tests
    const rootEntry = await dispatchRequest(testServer, '/');
    assert(rootEntry.status === 302, 'Unauthenticated / must redirect');
    assert(rootEntry.headers.location === '/login/index.html', 'Root / must route to Login first');

    const protectedRoutes = [
      '/home/index.html',
      '/home/',
      '/watchlist-favourites/index.html',
      '/blog-review/index.html',
      '/blog-review/index.html?q=Dune'
    ];
    for (const r of protectedRoutes) {
      const res = await dispatchRequest(testServer, r);
      assert(res.status === 302, `Expected 302 redirect for unauthenticated ${r}, got ${res.status}`);
      assert(
        res.headers.location.startsWith('/login/index.html?next='),
        `Expected redirect to login for ${r}, got ${res.headers.location}`
      );
    }

    const loginPage = await dispatchRequest(testServer, '/login/index.html');
    assert(loginPage.status === 200, 'Login page must be accessible without auth');
    assert(loginPage.body.includes('Create Account') && loginPage.body.includes('Forgot password?'), 'Login page must include Sign Up and Forgot Password');

    const publicAssets = [
      '/login/login.css',
      '/login/login.js',
      '/login/assets/poster-collage.jpg',
      '/shared/css/theme.css',
      '/shared/js/session.js'
    ];
    for (const asset of publicAssets) {
      const res = await dispatchRequest(testServer, asset);
      assert(res.status === 200, `Expected 200 for public asset ${asset}, got ${res.status}`);
    }

    // B. New user registration & secure password hashing
    const secretPw = 'FunFusion!2026';
    const weakReg = await dispatchRequest(testServer, '/api/auth/register', {
      method: 'POST',
      body: { fullName: 'Alex Mercer', email: 'alex@funfusion.tv', password: 'weak', confirmPassword: 'weak' }
    });
    assert(weakReg.status === 400, 'Weak password must be rejected');

    const regRes = await dispatchRequest(testServer, '/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Alex Mercer',
        email: 'Alex@FunFusion.tv',
        password: secretPw,
        confirmPassword: secretPw,
        rememberMe: true
      }
    });
    assert(regRes.status === 201, `Registration should return 201, got ${regRes.status}`);
    const regJson = JSON.parse(regRes.body);
    assert(regJson.ok === true && regJson.user.email === 'alex@funfusion.tv', 'Email should normalize to lowercase');
    assert(!('passwordHash' in regJson.user) && !('password' in regJson.user), 'User response must not expose password');

    // Verify stored user hash on disk has no plain-text password
    const storedRaw = fs.readFileSync(tmpAuthPath, 'utf8');
    assert(!storedRaw.includes(secretPw), 'Plain-text password must NEVER be stored');
    const storedData = JSON.parse(storedRaw);
    assert(storedData.users[0].passwordHash.startsWith('scrypt$'), 'Password must be salted scrypt hash');

    // C. Duplicate email prevention
    const dupRes = await dispatchRequest(testServer, '/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Duplicate User',
        email: 'ALEX@funfusion.tv',
        password: secretPw,
        confirmPassword: secretPw
      }
    });
    assert(dupRes.status === 409, 'Duplicate email must return 409 Conflict');

    // D. Incorrect password login
    const badLogin = await dispatchRequest(testServer, '/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@funfusion.tv', password: 'WrongPassword!1' }
    });
    assert(badLogin.status === 401, 'Incorrect password must return 401');

    // E. Existing user login & authenticated session persistence (refresh simulation)
    const goodLogin = await dispatchRequest(testServer, '/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@funfusion.tv', password: secretPw, rememberMe: true }
    });
    assert(goodLogin.status === 200, 'Valid login must return 200');
    const authCookie = extractCookiePair(goodLogin.headers['set-cookie']);
    assert(authCookie.startsWith('ff_session='), 'Login must set ff_session cookie');

    const sessionCheck = await dispatchRequest(testServer, '/api/auth/session', { cookie: authCookie });
    assert(sessionCheck.status === 200, 'Session check must succeed after login');
    assert(JSON.parse(sessionCheck.body).authenticated === true, 'Session should report authenticated');

    // Authenticated user accessing root / and /login/index.html redirects to Home
    const authedRoot = await dispatchRequest(testServer, '/', { cookie: authCookie });
    assert(authedRoot.status === 302 && authedRoot.headers.location === '/home/index.html', 'Authenticated / must redirect to Home');

    const authedLogin = await dispatchRequest(testServer, '/login/index.html', { cookie: authCookie });
    assert(authedLogin.status === 302 && authedLogin.headers.location === '/home/index.html', 'Authenticated /login/index.html must redirect to Home');

    // Authenticated user accessing protected pages returns 200
    for (const r of protectedRoutes) {
      const res = await dispatchRequest(testServer, r, { cookie: authCookie });
      assert(res.status === 200, `Expected 200 for authenticated ${r}, got ${res.status}`);
    }

    // F. Logout invalidates session
    const logoutRes = await dispatchRequest(testServer, '/api/auth/logout', { method: 'POST', cookie: authCookie });
    assert(logoutRes.status === 200, 'Logout should return 200');

    const afterLogoutSession = await dispatchRequest(testServer, '/api/auth/session', { cookie: authCookie });
    assert(afterLogoutSession.status === 401, 'Logged-out session must return 401');

    const afterLogoutHome = await dispatchRequest(testServer, '/home/index.html', { cookie: authCookie });
    assert(afterLogoutHome.status === 302, 'Logged-out access to Home must redirect to Login');

    // G. Session expiration test (shortSessionTtlMs = 250ms when rememberMe = false)
    const shortLogin = await dispatchRequest(testServer, '/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@funfusion.tv', password: secretPw, rememberMe: false }
    });
    assert(shortLogin.status === 200, 'Short session login should succeed');
    const shortCookie = extractCookiePair(shortLogin.headers['set-cookie']);

    await new Promise((r) => setTimeout(r, 320));
    const expiredSession = await dispatchRequest(testServer, '/api/auth/session', { cookie: shortCookie });
    assert(expiredSession.status === 401, 'Expired session must return 401');
    assert(JSON.parse(expiredSession.body).expired === true, 'Expired flag should be true');

    const expiredHome = await dispatchRequest(testServer, '/home/index.html', { cookie: shortCookie });
    assert(expiredHome.status === 302, 'Expired session accessing Home must redirect to Login');

    // H. Forgot password & reset flow
    const forgotRes = await dispatchRequest(testServer, '/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'alex@funfusion.tv' }
    });
    assert(forgotRes.status === 200, 'Forgot password should generate reset code');
    const resetCode = JSON.parse(forgotRes.body).demoResetCode;
    assert(/^\d{6}$/.test(resetCode), 'Should issue 6-digit reset code');

    const newPw = 'UpdatedPass#2026';
    const resetRes = await dispatchRequest(testServer, '/api/auth/reset-password', {
      method: 'POST',
      body: { email: 'alex@funfusion.tv', code: resetCode, newPassword: newPw, confirmPassword: newPw }
    });
    assert(resetRes.status === 200, 'Password reset should succeed');

    const oldPwLogin = await dispatchRequest(testServer, '/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@funfusion.tv', password: secretPw }
    });
    assert(oldPwLogin.status === 401, 'Old password must fail after reset');

    const newPwLogin = await dispatchRequest(testServer, '/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@funfusion.tv', password: newPw }
    });
    assert(newPwLogin.status === 200, 'New password must succeed after reset');
    const alexCookie = extractCookiePair(newPwLogin.headers['set-cookie']);

    // I. Server-side Data Persistence & Multi-User Isolation (/api/watchlist & /api/blogs-reviews)
    const unauthWatchlist = await dispatchRequest(testServer, '/api/watchlist');
    assert(unauthWatchlist.status === 401, 'Unauthenticated /api/watchlist must return 401');

    const unauthBlogs = await dispatchRequest(testServer, '/api/blogs-reviews');
    assert(unauthBlogs.status === 401, 'Unauthenticated /api/blogs-reviews must return 401');

    // User A (Alex) saves watchlist, publishes a blog, comments, bookmarks, publishes review, upvotes
    const alexSaveWl = await dispatchRequest(testServer, '/api/watchlist', {
      method: 'PUT',
      cookie: alexCookie,
      body: { watchlistIds: ['dune-part-two'], favouriteIds: ['severance-s2'], watchedIds: [] }
    });
    assert(alexSaveWl.status === 200, 'Alex should save watchlist on server');

    const alexBlogRes = await dispatchRequest(testServer, '/api/blogs-reviews/blogs', {
      method: 'POST',
      cookie: alexCookie,
      body: {
        title: 'Alex Essay on Sci-Fi Audio',
        category: 'Movies',
        subCategory: 'Deep Dive',
        excerpt: 'Why sound matters.',
        content: 'First paragraph.\n\nSecond paragraph.',
        tags: ['Sci-Fi', 'Audio'],
        author: 'Alex Mercer'
      }
    });
    assert(alexBlogRes.status === 201, 'Alex should publish blog to server');
    const alexBlogId = JSON.parse(alexBlogRes.body).blog.id;

    const alexCommentRes = await dispatchRequest(testServer, `/api/blogs-reviews/blogs/${alexBlogId}/comments`, {
      method: 'POST',
      cookie: alexCookie,
      body: { author: 'Alex Mercer', text: 'Opening comment!' }
    });
    assert(alexCommentRes.status === 201, 'Alex should comment on blog');

    const alexBookmarkRes = await dispatchRequest(testServer, `/api/blogs-reviews/blogs/${alexBlogId}/bookmark`, {
      method: 'POST',
      cookie: alexCookie
    });
    assert(alexBookmarkRes.status === 200 && JSON.parse(alexBookmarkRes.body).bookmarked === true, 'Alex should bookmark blog');

    const alexReviewRes = await dispatchRequest(testServer, '/api/blogs-reviews/reviews', {
      method: 'POST',
      cookie: alexCookie,
      body: {
        mediaTitle: 'Dune: Part Two',
        mediaType: 'Movies',
        releaseYear: 2024,
        rating: 5,
        headline: 'Sound & scale perfection',
        body: 'Theater benchmark.',
        reviewerName: 'Alex Mercer'
      }
    });
    assert(alexReviewRes.status === 201, 'Alex should publish review to server');
    const alexReviewId = JSON.parse(alexReviewRes.body).review.id;

    const alexHelpfulRes = await dispatchRequest(testServer, `/api/blogs-reviews/reviews/${alexReviewId}/helpful`, {
      method: 'POST',
      cookie: alexCookie
    });
    assert(alexHelpfulRes.status === 200 && JSON.parse(alexHelpfulRes.body).helpfulCount === 1, 'Alex helpful vote should increment');

    // Register User B (Sam) on the same server
    const samReg = await dispatchRequest(testServer, '/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Sam Rivera',
        email: 'sam@funfusion.tv',
        password: secretPw,
        confirmPassword: secretPw
      }
    });
    assert(samReg.status === 201, 'Sam should register cleanly');
    const samCookie = extractCookiePair(samReg.headers['set-cookie']);

    // Verify Sam's watchlist is isolated (empty)
    const samWlRes = await dispatchRequest(testServer, '/api/watchlist', { cookie: samCookie });
    const samWl = JSON.parse(samWlRes.body).watchlist;
    assert(samWl.watchlistIds.length === 0 && samWl.favouriteIds.length === 0, 'Sam watchlist must be empty and isolated from Alex');

    // Verify Sam's blogs/reviews view isolates bookmarks, helpful votes, and ownership
    const samBrRes = await dispatchRequest(testServer, '/api/blogs-reviews', { cookie: samCookie });
    const samBr = JSON.parse(samBrRes.body).data;
    assert(samBr.bookmarkedBlogIds.length === 0, 'Sam must have 0 bookmarks');
    assert(samBr.helpfulReviewIds.length === 0, 'Sam must have 0 helpful votes');
    const alexBlogSeenBySam = samBr.blogs.find((b) => b.id === alexBlogId);
    assert(alexBlogSeenBySam && alexBlogSeenBySam.comments.length === 1, 'Sam should see community blog & comment');
    assert(alexBlogSeenBySam.isUserCreated === false, 'Sam must not own Alex blog');

    // Sam cannot delete Alex's blog or review
    const samDeleteAlexBlog = await dispatchRequest(testServer, `/api/blogs-reviews/blogs/${alexBlogId}`, {
      method: 'DELETE',
      cookie: samCookie
    });
    assert(samDeleteAlexBlog.status === 403, 'Sam must be forbidden from deleting Alex blog');

    const samDeleteAlexReview = await dispatchRequest(testServer, `/api/blogs-reviews/reviews/${alexReviewId}`, {
      method: 'DELETE',
      cookie: samCookie
    });
    assert(samDeleteAlexReview.status === 403, 'Sam must be forbidden from deleting Alex review');

    // Verify Alex's data persists across sessions/devices
    const alexWlCheck = await dispatchRequest(testServer, '/api/watchlist', { cookie: alexCookie });
    const alexWlData = JSON.parse(alexWlCheck.body).watchlist;
    assert(alexWlData.watchlistIds.includes('dune-part-two') && alexWlData.favouriteIds.includes('severance-s2'), 'Alex watchlist must persist on server');

    const alexBrCheck = await dispatchRequest(testServer, '/api/blogs-reviews', { cookie: alexCookie });
    const alexBrData = JSON.parse(alexBrCheck.body).data;
    assert(alexBrData.bookmarkedBlogIds.includes(alexBlogId), 'Alex bookmark must persist on server');
    assert(alexBrData.helpfulReviewIds.includes(alexReviewId), 'Alex helpful vote must persist on server');
    assert(alexBrData.blogs.find((b) => b.id === alexBlogId).isUserCreated === true, 'Alex owns Alex blog');

    // J. Security & HTTP method checks
    const blockedDataFile = await dispatchRequest(testServer, '/data/app-data.json');
    assert(blockedDataFile.status === 403, 'Data files must be blocked from static serving');
    const headLogin = await dispatchRequest(testServer, '/login/index.html', 'HEAD');
    assert(headLogin.status === 200 && headLogin.body === '', 'HEAD /login/index.html must return 200 with empty body');

    const blockedServerFile = await dispatchRequest(testServer, '/server/authService.js');
    assert(blockedServerFile.status === 403, 'Server source files must be blocked');

    const traversal = await dispatchRequest(testServer, '/../package.json');
    assert(traversal.status === 403 || traversal.status === 404, 'Traversal must be blocked');

    const badEncoding = await dispatchRequest(testServer, '/%E0%A4%A');
    assert(badEncoding.status === 400, 'Malformed URI should return 400');

    const badMethod = await dispatchRequest(testServer, '/', 'POST');
    assert(badMethod.status === 405, 'POST / should return 405');

    const notFound = await dispatchRequest(testServer, '/nonexistent-page.html');
    assert(notFound.status === 404, 'Missing file should return 404');

    // Standalone blog-review server check
    const standalone = await dispatchRequest(blogReviewServer, '/');
    assert(standalone.status === 200, 'Standalone blog-review server / should return 200');
    assert(standalone.body.includes('BlogsReviewsModule.mount'), 'Standalone should serve blog-review entry');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runServerAndAuthTests()
  .then(() => {
    console.log('All FunFusion authentication, routing, integration & unit tests passed!');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
