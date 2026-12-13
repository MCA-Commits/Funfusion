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

const catalogSeed = require('../server/seeds/catalogSeed.js');
const blogsSeed = require('../server/seeds/blogsReviewsSeed.js');
const { createDatabase } = require('../server/db.js');
const { createAppServer } = require('../server.js');

const frontendDir = path.resolve(__dirname, '..', '..', 'frontend');
const distDir = path.join(frontendDir, 'dist');

// 1. Seed Catalog & Editorial Data verification
const allCatalog = catalogSeed.getAll();
assert(allCatalog.length >= 28, 'Catalog should contain all curated titles');
const duneItem = catalogSeed.getById('dune-part-two');
assert(duneItem !== null && duneItem.trailerYoutubeId === 'Way9Dexny3w', 'Should resolve known catalog ID & trailer');
assert(catalogSeed.getVerifiedVideos(duneItem).length >= 3, 'Dune should have trailer, teaser, and BTS videos');
assert(Array.isArray(blogsSeed.blogs) && blogsSeed.blogs.length >= 4, 'Blogs seed should contain curated blogs');
assert(Array.isArray(blogsSeed.reviews) && blogsSeed.reviews.length >= 5, 'Reviews seed should contain curated reviews');

// 2. React Module-wise JSX Structure & Legacy HTML Removal verification
const requiredJsxFiles = [
  'src/App.jsx',
  'src/main.jsx',
  'src/components/Navbar.jsx',
  'src/components/Footer.jsx',
  'src/components/ProtectedRoute.jsx',
  'src/components/PosterVisual.jsx',
  'src/components/ToastRegion.jsx',
  'src/modules/auth/Login.jsx',
  'src/modules/auth/Signup.jsx',
  'src/modules/home/Home.jsx',
  'src/modules/movies/Movies.jsx',
  'src/modules/movies/MovieDetails.jsx',
  'src/modules/watchlist/Watchlist.jsx',
  'src/modules/favourites/Favourites.jsx',
  'src/modules/player/Player.jsx',
  'src/modules/blog/Blog.jsx',
  'src/modules/reviews/Reviews.jsx',
  'src/modules/profile/Profile.jsx'
];

requiredJsxFiles.forEach((relPath) => {
  const fullPath = path.join(frontendDir, relPath);
  assert(fs.existsSync(fullPath), `Missing required React JSX file: ${relPath}`);
});

const legacyHtmlFiles = [
  'login/index.html',
  'home/index.html',
  'watchlist-favourites/index.html',
  'blog-review/index.html'
];
legacyHtmlFiles.forEach((relPath) => {
  assert(!fs.existsSync(path.join(frontendDir, relPath)), `Legacy standalone HTML page must be removed: ${relPath}`);
});

const appJsxContent = fs.readFileSync(path.join(frontendDir, 'src/App.jsx'), 'utf8');
[
  './modules/auth/Login',
  './modules/auth/Signup',
  './modules/home/Home',
  './modules/movies/Movies',
  './modules/movies/MovieDetails',
  './modules/watchlist/Watchlist',
  './modules/favourites/Favourites',
  './modules/player/Player',
  './modules/blog/Blog',
  './modules/reviews/Reviews',
  './modules/profile/Profile',
  './components/Navbar',
  './components/Footer',
  './components/ProtectedRoute'
].forEach((imp) => {
  assert(appJsxContent.includes(imp), `App.jsx must import separated module: ${imp}`);
});

// 3. Built Vite SPA Dist verification
const distIndexPath = path.join(distDir, 'index.html');
assert(fs.existsSync(distIndexPath), 'Built React production frontend/dist/index.html must exist (run npm run build:frontend)');
const distIndexContent = fs.readFileSync(distIndexPath, 'utf8');
const builtAssetRefs = [...distIndexContent.matchAll(/(?:href|src)=["']([^"'#?]+)["']/g)].map((m) => m[1]);
assert(builtAssetRefs.some((ref) => ref.includes('/assets/') && ref.endsWith('.js')), 'dist/index.html must reference built JS bundle');
builtAssetRefs.forEach((target) => {
  if (/^(https?:|mailto:|data:|javascript:)/i.test(target)) return;
  const rel = target.replace(/^\/+/, '');
  assert(fs.existsSync(path.join(distDir, rel)), `Missing built asset in dist/: ${target}`);
});

// 5. Server HTTP dispatch harness
function dispatchRequest(serverInstance, reqPath, options) {
  const opts = typeof options === 'string' ? { method: options } : (options || {});
  const method = opts.method || 'GET';
  const reqHeaders = Object.assign({}, opts.headers || {});
  if (opts.cookie) {
    reqHeaders.cookie = opts.cookie;
  }
  if (opts.body !== undefined && !reqHeaders['content-type'] && !reqHeaders['Content-Type']) {
    reqHeaders['content-type'] = 'application/json';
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
      body: opts.body,
      socket: { remoteAddress: opts.ip || '127.0.0.1' }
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

async function runDatabaseMigrationTest(tmpDir) {
  const migDir = path.join(tmpDir, 'migration');
  fs.mkdirSync(migDir, { recursive: true });
  const legacyAuth = path.join(migDir, 'auth-store.json');
  const legacyData = path.join(migDir, 'app-data.json');
  const backupDir = path.join(migDir, 'backups');
  const migDbPath = path.join(migDir, 'migrated.sqlite');

  fs.writeFileSync(
    legacyAuth,
    JSON.stringify({
      users: [
        {
          id: 'usr_legacy1',
          fullName: 'Legacy User',
          email: 'legacy@funfusion.tv',
          passwordHash: 'scrypt$salt$hash',
          provider: 'Email',
          createdAt: 1700000000000
        }
      ],
      sessions: [],
      resetCodes: []
    })
  );
  fs.writeFileSync(
    legacyData,
    JSON.stringify({
      watchlistsByUser: {
        usr_legacy1: { watchlistIds: ['dune-part-two'], favouriteIds: ['severance-s2'], watchedIds: [] }
      },
      blogs: [
        {
          id: 'blog-legacy-1',
          title: 'Legacy Migrated Essay',
          excerpt: 'Summary',
          content: ['Body paragraph'],
          category: 'Movies',
          subCategory: 'Feature',
          tags: ['Cinema'],
          author: 'Legacy User',
          authorRole: 'Member Contributor',
          authorUserId: 'usr_legacy1',
          publishedAt: '2026-01-01',
          readTime: '1 min read',
          comments: []
        }
      ],
      reviews: [],
      bookmarksByUser: { usr_legacy1: ['blog-legacy-1'] },
      helpfulByUser: {}
    })
  );

  const migratedDb = createDatabase({
    dbPath: migDbPath,
    legacyAuthPath: legacyAuth,
    legacyDataPath: legacyData,
    backupDir
  });

  try {
    assert(migratedDb.migrationResult.migrated === true, 'Legacy JSON migration must execute');
    assert(migratedDb.migrationResult.backups.length === 2, 'Should create backup copies of both legacy JSON files');
    assert(migratedDb.migrationResult.backups.every((p) => fs.existsSync(p)), 'Backup files must exist on disk');

    const user = migratedDb.db.prepare('SELECT * FROM users WHERE id = ?').get('usr_legacy1');
    assert(user && user.email === 'legacy@funfusion.tv', 'Legacy user must migrate into SQLite');
    const wl = migratedDb.db.prepare('SELECT * FROM watchlists WHERE user_id = ?').all('usr_legacy1');
    assert(wl.length === 2, 'Legacy watchlist & favourites must migrate cleanly');
    const blog = migratedDb.db.prepare('SELECT * FROM blogs WHERE id = ?').get('blog-legacy-1');
    assert(blog && blog.title === 'Legacy Migrated Essay', 'Legacy blog must migrate into SQLite');
  } finally {
    migratedDb.close();
  }
}

async function runServerAndAuthTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'funfusion-sqlite-test-'));
  await runDatabaseMigrationTest(tmpDir);

  const tmpDbPath = path.join(tmpDir, 'test-funfusion.sqlite');
  let capturedOtp = null;
  const testServer = createAppServer({
    dbPath: tmpDbPath,
    shortSessionTtlMs: 250,
    silentConsole: true,
    onResetCode: ({ code }) => {
      capturedOtp = code;
    },
    rateLimitRules: {
      login: { maxAttempts: 4, windowMs: 60 * 1000, blockMs: 60 * 1000 },
      resetPassword: { maxAttempts: 5, windowMs: 60 * 1000, blockMs: 60 * 1000 }
    }
  });

  try {
    // A. Unauthenticated routing, health check & security headers
    const healthRes = await dispatchRequest(testServer, '/api/health');
    assert(healthRes.status === 200 && JSON.parse(healthRes.body).status === 'healthy', 'Health endpoint should return 200 healthy');

    const rootEntry = await dispatchRequest(testServer, '/');
    assert(rootEntry.status === 302 && rootEntry.headers.location === '/login', 'Root / must route to Login first');

    const protectedRoutes = [
      '/home',
      '/movies',
      '/movies/dune-part-two',
      '/watchlist',
      '/favourites',
      '/player/dune-part-two',
      '/blog',
      '/blog?q=Dune',
      '/reviews',
      '/profile'
    ];
    for (const r of protectedRoutes) {
      const res = await dispatchRequest(testServer, r);
      assert(res.status === 302 && res.headers.location.startsWith('/login?next='), `Expected 302 to /login?next= for ${r}, got ${res.status}`);
    }

    const legacyRoutes = ['/watchlist-favourites/index.html', '/blog-review/index.html', '/home/index.html'];
    for (const r of legacyRoutes) {
      const res = await dispatchRequest(testServer, r);
      assert(res.status === 302 && res.headers.location.startsWith('/login?next='), `Expected legacy route ${r} to redirect to /login`);
    }

    const loginPage = await dispatchRequest(testServer, '/login');
    assert(loginPage.status === 200 && loginPage.body.includes('id="root"'), 'Login React SPA route must be accessible');
    assert((await dispatchRequest(testServer, '/signup')).status === 200, 'Signup React SPA route must be accessible');
    assert(loginPage.headers['x-content-type-options'] === 'nosniff', 'Should emit X-Content-Type-Options');
    assert(loginPage.headers['x-frame-options'] === 'SAMEORIGIN', 'Should emit X-Frame-Options');
    assert(
      loginPage.headers['content-security-policy'] && !loginPage.headers['content-security-policy'].includes("script-src 'self' 'unsafe-inline'"),
      'HTML CSP should disallow unsafe-inline scripts'
    );

    // OAuth provider discovery & disabled communal social endpoint
    const providersRes = await dispatchRequest(testServer, '/api/auth/providers');
    assert(providersRes.status === 200 && JSON.parse(providersRes.body).ok === true, 'Providers endpoint should work');
    const communalSocialRes = await dispatchRequest(testServer, '/api/auth/social', {
      method: 'POST',
      body: { provider: 'Google' }
    });
    assert(communalSocialRes.status === 403, 'Communal social login bypass must return 403');

    // Content-Type validation
    const wrongContentType = await dispatchRequest(testServer, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: '{"email":"alex@funfusion.tv","password":"x"}'
    });
    assert(wrongContentType.status === 415, `Expected 415 Unsupported Media Type, got ${wrongContentType.status}`);

    // B. New user registration & SQLite salted scrypt storage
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

    const dbUser = testServer.dbWrapper.db.prepare('SELECT password_hash FROM users WHERE id = ?').get(regJson.user.id);
    assert(dbUser && dbUser.password_hash.startsWith('scrypt$'), 'Password must be stored as scrypt hash in SQLite');
    assert(!dbUser.password_hash.includes(secretPw), 'Plaintext password must NEVER be stored');

    // C. Duplicate email prevention
    const dupRes = await dispatchRequest(testServer, '/api/auth/register', {
      method: 'POST',
      body: { fullName: 'Dup', email: 'ALEX@funfusion.tv', password: secretPw, confirmPassword: secretPw }
    });
    assert(dupRes.status === 409, 'Duplicate email must return 409 Conflict');

    // D. Login rate limiting check (isolated IP)
    for (let i = 0; i < 4; i++) {
      const bad = await dispatchRequest(testServer, '/api/auth/login', {
        method: 'POST',
        ip: '10.0.0.50',
        body: { email: 'alex@funfusion.tv', password: 'WrongPassword!1' }
      });
      assert(bad.status === 401, `Attempt ${i + 1} wrong password should return 401`);
    }
    const throttledLogin = await dispatchRequest(testServer, '/api/auth/login', {
      method: 'POST',
      ip: '10.0.0.50',
      body: { email: 'alex@funfusion.tv', password: 'WrongPassword!1' }
    });
    assert(throttledLogin.status === 429 && throttledLogin.headers['retry-after'], '5th failed attempt must return 429 with Retry-After');

    // E. Valid login from clean IP & protected page access
    const goodLogin = await dispatchRequest(testServer, '/api/auth/login', {
      method: 'POST',
      ip: '10.0.0.51',
      body: { email: 'alex@funfusion.tv', password: secretPw, rememberMe: true }
    });
    assert(goodLogin.status === 200, 'Valid login must return 200');
    const authCookie = extractCookiePair(goodLogin.headers['set-cookie']);
    assert(authCookie.startsWith('ff_session='), 'Login must set ff_session cookie');
    assert(String(goodLogin.headers['set-cookie']).includes('HttpOnly'), 'Session cookie must include HttpOnly');

    for (const r of protectedRoutes) {
      const res = await dispatchRequest(testServer, r, { cookie: authCookie });
      assert(res.status === 200 && res.body.includes('id="root"'), `Expected 200 React SPA for authenticated ${r}`);
    }

    const rootAuthed = await dispatchRequest(testServer, '/', { cookie: authCookie });
    assert(rootAuthed.status === 302 && rootAuthed.headers.location === '/home', 'Authenticated / should redirect to /home');
    const loginAuthed = await dispatchRequest(testServer, '/login', { cookie: authCookie });
    assert(loginAuthed.status === 302 && loginAuthed.headers.location === '/home', 'Authenticated /login should redirect to /home');
    const signupAuthed = await dispatchRequest(testServer, '/signup', { cookie: authCookie });
    assert(signupAuthed.status === 302 && signupAuthed.headers.location === '/home', 'Authenticated /signup should redirect to /home');

    // F. Logout & Short session expiration
    const logoutRes = await dispatchRequest(testServer, '/api/auth/logout', { method: 'POST', cookie: authCookie, body: {} });
    assert(logoutRes.status === 200, 'Logout must return 200');
    assert((await dispatchRequest(testServer, '/api/auth/session', { cookie: authCookie })).status === 401, 'Logged-out session must return 401');

    const shortLogin = await dispatchRequest(testServer, '/api/auth/login', {
      method: 'POST',
      ip: '10.0.0.52',
      body: { email: 'alex@funfusion.tv', password: secretPw, rememberMe: false }
    });
    const shortCookie = extractCookiePair(shortLogin.headers['set-cookie']);
    await new Promise((r) => setTimeout(r, 320));
    const expiredSession = await dispatchRequest(testServer, '/api/auth/session', { cookie: shortCookie });
    assert(expiredSession.status === 401 && JSON.parse(expiredSession.body).expired === true, 'Expired session must return 401');

    // G. Hardened Password Reset (never exposes demoResetCode in API + invalidates after 5 wrong OTP attempts)
    capturedOtp = null;
    const forgotRes = await dispatchRequest(testServer, '/api/auth/forgot-password', {
      method: 'POST',
      ip: '10.0.0.53',
      body: { email: 'alex@funfusion.tv' }
    });
    assert(forgotRes.status === 200, 'Forgot password should return 200');
    const forgotJson = JSON.parse(forgotRes.body);
    assert(!('demoResetCode' in forgotJson), 'API response MUST NEVER expose demoResetCode in JSON');
    assert(/^\d{6}$/.test(capturedOtp), 'Mailer hook should receive 6-digit OTP');

    // Exhaust 5 wrong OTP tries -> invalidates active OTP
    const wrongCode = capturedOtp === '111111' ? '222222' : '111111';
    for (let i = 0; i < 4; i++) {
      const badOtp = await dispatchRequest(testServer, '/api/auth/reset-password', {
        method: 'POST',
        ip: '10.0.0.53',
        body: { email: 'alex@funfusion.tv', code: wrongCode, newPassword: 'UpdatedPass#2026', confirmPassword: 'UpdatedPass#2026' }
      });
      assert(badOtp.status === 400, 'Wrong OTP should return 400 before attempt limit');
    }
    const invalidatedOtpRes = await dispatchRequest(testServer, '/api/auth/reset-password', {
      method: 'POST',
      ip: '10.0.0.53',
      body: { email: 'alex@funfusion.tv', code: wrongCode, newPassword: 'UpdatedPass#2026', confirmPassword: 'UpdatedPass#2026' }
    });
    assert(invalidatedOtpRes.status === 429, '5th invalid OTP attempt should invalidate OTP and return 429');

    // Request fresh OTP from clean IP and complete reset
    capturedOtp = null;
    await dispatchRequest(testServer, '/api/auth/forgot-password', {
      method: 'POST',
      ip: '10.0.0.54',
      body: { email: 'alex@funfusion.tv' }
    });
    const newPw = 'UpdatedPass#2026';
    const resetOk = await dispatchRequest(testServer, '/api/auth/reset-password', {
      method: 'POST',
      ip: '10.0.0.54',
      body: { email: 'alex@funfusion.tv', code: capturedOtp, newPassword: newPw, confirmPassword: newPw }
    });
    assert(resetOk.status === 200, 'Valid OTP should update password');

    const newPwLogin = await dispatchRequest(testServer, '/api/auth/login', {
      method: 'POST',
      ip: '10.0.0.54',
      body: { email: 'alex@funfusion.tv', password: newPw }
    });
    assert(newPwLogin.status === 200, 'Login with updated password must succeed');
    const alexCookie = extractCookiePair(newPwLogin.headers['set-cookie']);

    // H. Movie Catalog API & Verified Promotional Videos
    assert((await dispatchRequest(testServer, '/api/catalog')).status === 401, 'Unauthenticated /api/catalog must return 401');
    const catList = await dispatchRequest(testServer, '/api/catalog?genre=Sci-Fi', { cookie: alexCookie });
    assert(catList.status === 200 && JSON.parse(catList.body).items.some((m) => m.id === 'dune-part-two'), 'Authenticated /api/catalog filter must work');
    const duneVideosRes = await dispatchRequest(testServer, '/api/catalog/dune-part-two/videos', { cookie: alexCookie });
    const duneVideos = JSON.parse(duneVideosRes.body);
    assert(duneVideosRes.status === 200 && duneVideos.videos.length >= 3, 'Should return verified videos for dune-part-two');
    const syncUnconfigured = await dispatchRequest(testServer, '/api/catalog/dune-part-two/sync', { method: 'POST', cookie: alexCookie, body: {} });
    assert(syncUnconfigured.status === 501, 'Sync without TMDB/YouTube API keys should return explicit 501 guidance');

    // I. Watchlist, Blogs, Reviews, Comments: Persistence, Editing, Ownership & Identity Spoof Prevention
    const alexSaveWl = await dispatchRequest(testServer, '/api/watchlist', {
      method: 'PUT',
      cookie: alexCookie,
      body: { watchlistIds: ['dune-part-two'], favouriteIds: ['severance-s2'], watchedIds: ['rrr-fire-water'] }
    });
    assert(alexSaveWl.status === 200, 'Alex should save watchlist');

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
        author: 'Spoofed Impostor Name'
      }
    });
    assert(alexBlogRes.status === 201, 'Alex should publish blog');
    const alexBlog = JSON.parse(alexBlogRes.body).blog;
    assert(alexBlog.author === 'Alex Mercer', 'Server MUST enforce authenticated user.fullName as blog author');

    // Edit own blog
    const editBlogRes = await dispatchRequest(testServer, `/api/blogs-reviews/blogs/${alexBlog.id}`, {
      method: 'PATCH',
      cookie: alexCookie,
      body: { title: 'Edited Alex Essay', excerpt: 'Edited excerpt.', content: 'Edited body paragraph.' }
    });
    assert(editBlogRes.status === 200 && JSON.parse(editBlogRes.body).blog.title === 'Edited Alex Essay', 'Alex can edit own blog');

    // Add comment (server enforces commenter name)
    const commentRes = await dispatchRequest(testServer, `/api/blogs-reviews/blogs/${alexBlog.id}/comments`, {
      method: 'POST',
      cookie: alexCookie,
      body: { author: 'FakeCommenter', text: 'Opening comment!' }
    });
    const commentObj = JSON.parse(commentRes.body).comment;
    assert(commentRes.status === 201 && commentObj.author === 'Alex Mercer', 'Server MUST enforce authenticated comment author');

    // Create & Edit review
    const alexRevRes = await dispatchRequest(testServer, '/api/blogs-reviews/reviews', {
      method: 'POST',
      cookie: alexCookie,
      body: {
        mediaTitle: 'Dune: Part Two',
        mediaType: 'Movies',
        releaseYear: 2024,
        rating: 5,
        headline: 'Sound perfection',
        body: 'Theater benchmark.',
        reviewerName: 'FakeReviewer'
      }
    });
    const alexRev = JSON.parse(alexRevRes.body).review;
    assert(alexRevRes.status === 201 && alexRev.reviewerName === 'Alex Mercer', 'Server MUST enforce reviewer identity');

    const editRevRes = await dispatchRequest(testServer, `/api/blogs-reviews/reviews/${alexRev.id}`, {
      method: 'PATCH',
      cookie: alexCookie,
      body: { headline: 'Edited sound perfection', rating: 4 }
    });
    assert(editRevRes.status === 200 && JSON.parse(editRevRes.body).review.rating === 4, 'Alex can edit own review');

    // Register User B (Sam) and test strict multi-user isolation + 403 checks
    const samReg = await dispatchRequest(testServer, '/api/auth/register', {
      method: 'POST',
      ip: '10.0.0.55',
      body: { fullName: 'Sam Rivera', email: 'sam@funfusion.tv', password: secretPw, confirmPassword: secretPw }
    });
    const samCookie = extractCookiePair(samReg.headers['set-cookie']);

    assert((await dispatchRequest(testServer, `/api/blogs-reviews/blogs/${alexBlog.id}`, { method: 'PATCH', cookie: samCookie, body: { title: 'Hack' } })).status === 403, 'Sam forbidden from editing Alex blog');
    assert((await dispatchRequest(testServer, `/api/blogs-reviews/blogs/${alexBlog.id}`, { method: 'DELETE', cookie: samCookie })).status === 403, 'Sam forbidden from deleting Alex blog');
    assert((await dispatchRequest(testServer, `/api/blogs-reviews/reviews/${alexRev.id}`, { method: 'PATCH', cookie: samCookie, body: { headline: 'Hack' } })).status === 403, 'Sam forbidden from editing Alex review');
    assert((await dispatchRequest(testServer, `/api/blogs-reviews/reviews/${alexRev.id}`, { method: 'DELETE', cookie: samCookie })).status === 403, 'Sam forbidden from deleting Alex review');
    assert((await dispatchRequest(testServer, `/api/blogs-reviews/blogs/${alexBlog.id}/comments/${commentObj.id}`, { method: 'DELETE', cookie: samCookie })).status === 403, 'Sam forbidden from deleting Alex comment');

    // Alex deletes own comment
    const delOwnComment = await dispatchRequest(testServer, `/api/blogs-reviews/blogs/${alexBlog.id}/comments/${commentObj.id}`, {
      method: 'DELETE',
      cookie: alexCookie
    });
    assert(delOwnComment.status === 200, 'Alex can delete own comment');

    // J. Strict Static File Protection Allowlist checks
    const blockedInternalPaths = [
      '/data/auth-store.json',
      '/data/funfusion.sqlite',
      '/backend/server.js',
      '/backend/data/funfusion.sqlite',
      '/frontend/shared/js/session.js',
      '/server.js',
      '/server/authService.js',
      '/.git/HEAD',
      '/.env',
      '/.env.example',
      '/package.json',
      '/README.md',
      '/tests/funfusion.test.js',
      '/blog-review/server.js',
      '/blog-review/package.json',
      '/blog-review/tests/store.test.js',
      '/scripts/migrate-db.js'
    ];
    for (const p of blockedInternalPaths) {
      const r = await dispatchRequest(testServer, p);
      assert(r.status === 403, `Sensitive/internal path ${p} MUST return 403 Forbidden, got ${r.status}`);
    }

    const headLogin = await dispatchRequest(testServer, '/login', 'HEAD');
    assert(headLogin.status === 200 && headLogin.body === '', 'HEAD /login must return 200 with empty body');

    assert((await dispatchRequest(testServer, '/%E0%A4%A')).status === 400, 'Malformed URI should return 400');
    assert((await dispatchRequest(testServer, '/', 'POST')).status === 405, 'POST / should return 405');
    assert((await dispatchRequest(testServer, '/secret-file.txt')).status === 403, 'Non-allowlisted root file should return 403');
    assert((await dispatchRequest(testServer, '/assets/nonexistent-script.js')).status === 404, 'Missing file inside allowlisted assets/ should return 404');

    const jsBundleRef = builtAssetRefs.find((ref) => ref.includes('/assets/') && ref.endsWith('.js'));
    const assetRes = await dispatchRequest(testServer, jsBundleRef);
    assert(assetRes.status === 200 && assetRes.headers['content-type'].includes('javascript'), 'Built React JS asset must serve with 200');
  } finally {
    testServer.dbWrapper.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runServerAndAuthTests()
  .then(() => {
    console.log('All FunFusion security, SQLite migration, catalog, routing & integration tests passed!');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
