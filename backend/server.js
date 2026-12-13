'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { getConfig } = require('./server/env.js');
const { createDatabase } = require('./server/db.js');
const { createAuthService } = require('./server/authService.js');
const { createDataService } = require('./server/dataService.js');
const { createCatalogService } = require('./server/catalogService.js');

const BACKEND_DIR = __dirname;
const DEFAULT_DIST_DIR = path.resolve(BACKEND_DIR, '..', 'frontend', 'dist');
const FALLBACK_PUBLIC_DIR = path.resolve(BACKEND_DIR, '..', 'frontend');
const DEFAULT_PUBLIC_DIR = fs.existsSync(DEFAULT_DIST_DIR) ? DEFAULT_DIST_DIR : FALLBACK_PUBLIC_DIR;
const SESSION_COOKIE_NAME = 'ff_session';
const MAX_BODY_BYTES = 64 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

const LOGIN_SPA_PATHS = new Set(['/login', '/login/', '/login/index.html', '/signup', '/signup/']);
const ROOT_ENTRY_PATHS = new Set(['/', '/index.html']);

const LEGACY_ROUTE_REDIRECTS = new Map([
  ['/home/index.html', '/home'],
  ['/watchlist-favourites', '/watchlist'],
  ['/watchlist-favourites/', '/watchlist'],
  ['/watchlist-favourites/index.html', '/watchlist'],
  ['/blog-review', '/blog'],
  ['/blog-review/', '/blog'],
  ['/blog-review/index.html', '/blog']
]);

function isProtectedSpaPath(rawPath) {
  return /^\/(home|movies|watchlist|favourites|player|blog|reviews|profile)(\/.*)?$/.test(rawPath);
}

const ALLOWED_STATIC_EXACT = new Set([
  'index.html',
  'favicon.ico',
  'vite.svg'
]);

const ALLOWED_STATIC_PREFIXES = [
  'assets/'
];

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' https://image.tmdb.org https://i.ytimg.com data:",
  "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com",
  "connect-src 'self'",
  "media-src 'self' mediastream: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join('; ');

function isAllowedPublicPath(normalizedRel) {
  if (!normalizedRel) return false;
  const parts = normalizedRel.split('/');
  if (parts.some((seg) => !seg || seg.startsWith('.'))) {
    return false;
  }
  if (ALLOWED_STATIC_EXACT.has(normalizedRel)) {
    return true;
  }
  return ALLOWED_STATIC_PREFIXES.some((prefix) => normalizedRel.startsWith(prefix));
}

function baseSecurityHeaders() {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
  };
}

function sendText(res, statusCode, message, extraHeaders) {
  res.writeHead(
    statusCode,
    Object.assign(
      {
        'Content-Type': 'text/plain; charset=utf-8'
      },
      baseSecurityHeaders(),
      extraHeaders || {}
    )
  );
  res.end(message);
}

function sendJson(res, statusCode, payload, extraHeaders) {
  res.writeHead(
    statusCode,
    Object.assign(
      {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      },
      baseSecurityHeaders(),
      extraHeaders || {}
    )
  );
  res.end(JSON.stringify(payload));
}

function sendRedirect(res, location, method, extraHeaders) {
  res.writeHead(
    302,
    Object.assign(
      {
        Location: location,
        'Cache-Control': 'no-store, no-cache, must-revalidate'
      },
      baseSecurityHeaders(),
      extraHeaders || {}
    )
  );
  if (method === 'HEAD') {
    res.end();
  } else {
    res.end(`Redirecting to ${location}`);
  }
}

function parseCookies(req) {
  const header = (req.headers && req.headers.cookie) || '';
  const cookies = {};
  if (!header) return cookies;
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  });
  return cookies;
}

function extractSessionToken(req) {
  const authHeader = (req.headers && req.headers.authorization) || '';
  if (/^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, '').trim();
  }
  const cookies = parseCookies(req);
  return cookies[SESSION_COOKIE_NAME] || '';
}

function isRequestHttps(req, forceSecure) {
  if (forceSecure) return true;
  if (req && req.socket && req.socket.encrypted) return true;
  const proto = req && req.headers && req.headers['x-forwarded-proto'];
  return Boolean(proto && /^https$/i.test(String(proto).split(',')[0].trim()));
}

function buildSessionCookie(token, maxAgeSeconds, secureCookie) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax'
  ];
  if (secureCookie) {
    parts.push('Secure');
  }
  if (typeof maxAgeSeconds === 'number' && maxAgeSeconds > 0) {
    parts.push(`Max-Age=${maxAgeSeconds}`);
  }
  return parts.join('; ');
}

function buildClearSessionCookie(secureCookie) {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax${secureCookie ? '; Secure' : ''}; Max-Age=0`;
}

function getClientIp(req) {
  const forwarded = req && req.headers && req.headers['x-forwarded-for'];
  if (forwarded) {
    return String(forwarded).split(',')[0].trim() || '127.0.0.1';
  }
  return (req && req.socket && req.socket.remoteAddress) || '127.0.0.1';
}

function validateJsonContentType(req) {
  const headers = req && req.headers ? req.headers : {};
  const ct = String(headers['content-type'] || '').trim();
  const isMockBody = req && req.body !== undefined && typeof req.on !== 'function';
  if (!ct) {
    if (isMockBody) return true;
    const len = Number(headers['content-length'] || 0);
    return len === 0 ? false : false;
  }
  return /\bapplication\/json\b/i.test(ct);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (!validateJsonContentType(req)) {
      reject(new Error('UNSUPPORTED_MEDIA_TYPE'));
      return;
    }

    if (req.body !== undefined && typeof req.on !== 'function') {
      if (typeof req.body === 'string') {
        try {
          resolve(req.body ? JSON.parse(req.body) : {});
        } catch {
          reject(new Error('INVALID_JSON'));
        }
      } else {
        resolve(req.body || {});
      }
      return;
    }

    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        if (typeof req.destroy === 'function') req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', () => {
      reject(new Error('READ_ERROR'));
    });
  });
}

function createAppServer(options) {
  const opts = options || {};
  const PUBLIC_DIR = opts.publicDir ? path.resolve(opts.publicDir) : DEFAULT_PUBLIC_DIR;
  const REAL_PUBLIC_DIR = fs.realpathSync(PUBLIC_DIR);
  const cfg = Object.assign(getConfig(), opts.config || {});
  const dbWrapper =
    opts.dbWrapper ||
    createDatabase({
      dbPath: opts.dbPath,
      legacyAuthPath: opts.authStorePath,
      legacyDataPath: opts.dataStorePath
    });

  const authService =
    opts.authService ||
    createAuthService({
      dbWrapper,
      sessionSecret: opts.sessionSecret !== undefined ? opts.sessionSecret : cfg.sessionSecret,
      smtp: opts.smtp || cfg.smtp,
      isProduction: opts.isProduction !== undefined ? opts.isProduction : cfg.isProduction,
      silentConsole: opts.silentConsole,
      onResetCode: opts.onResetCode,
      rateLimitRules: opts.rateLimitRules,
      shortSessionTtlMs: opts.shortSessionTtlMs,
      rememberSessionTtlMs: opts.rememberSessionTtlMs,
      googleClientId: cfg.googleClientId,
      googleClientSecret: cfg.googleClientSecret,
      appBaseUrl: cfg.appBaseUrl
    });

  const dataService =
    opts.dataService ||
    createDataService({
      dbWrapper,
      seedData: opts.seedData
    });

  const catalogService =
    opts.catalogService ||
    createCatalogService({
      dbWrapper,
      tmdbApiKey: cfg.tmdbApiKey,
      tmdbAccessToken: cfg.tmdbAccessToken,
      youtubeApiKey: cfg.youtubeApiKey
    });

  function requireAuthenticatedUser(req, res) {
    const token = extractSessionToken(req);
    const check = authService.validateSession(token);
    const secure = isRequestHttps(req, cfg.cookieSecure);
    if (!check.valid || !check.user) {
      const headers = token ? { 'Set-Cookie': buildClearSessionCookie(secure) } : {};
      sendJson(
        res,
        401,
        { ok: false, authenticated: false, expired: Boolean(check.expired), error: 'Authentication required.' },
        headers
      );
      return null;
    }
    return check.user;
  }

  async function parseJsonOrRespond(req, res) {
    try {
      return await readJsonBody(req);
    } catch (err) {
      if (err && err.message === 'UNSUPPORTED_MEDIA_TYPE') {
        sendJson(res, 415, { ok: false, error: 'Content-Type must be application/json.' });
      } else if (err && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { ok: false, error: 'Request payload is too large.' });
      } else {
        sendJson(res, 400, { ok: false, error: 'Invalid JSON request body.' });
      }
      return null;
    }
  }

  function sendRateLimitedOrError(res, result, extraHeaders) {
    const hdrs = Object.assign({}, extraHeaders || {});
    if (result.status === 429 && result.retryAfterSeconds) {
      hdrs['Retry-After'] = String(result.retryAfterSeconds);
    }
    sendJson(
      res,
      result.status,
      {
        ok: false,
        code: result.code,
        error: result.error,
        errors: result.errors,
        retryAfterSeconds: result.retryAfterSeconds
      },
      hdrs
    );
  }

  async function handleCatalogApi(req, res, pathname, queryString) {
    const user = requireAuthenticatedUser(req, res);
    if (!user) return;

    if (pathname === '/api/catalog' && req.method === 'GET') {
      const params = new URLSearchParams(queryString || '');
      const items = catalogService.listCatalog({
        type: params.get('type') || 'All',
        genre: params.get('genre') || 'All',
        language: params.get('language') || 'All',
        search: params.get('search') || '',
        sort: params.get('sort') || 'featured'
      });
      sendJson(res, 200, {
        ok: true,
        items,
        providers: catalogService.getProviderStatus()
      });
      return;
    }

    const videosMatch = pathname.match(/^\/api\/catalog\/([^/]+)\/videos$/);
    if (videosMatch && req.method === 'GET') {
      const payload = catalogService.getVideosForMovie(videosMatch[1]);
      if (!payload) {
        sendJson(res, 404, { ok: false, error: 'Catalog item not found.' });
        return;
      }
      sendJson(res, 200, Object.assign({ ok: true }, payload));
      return;
    }

    const syncMatch = pathname.match(/^\/api\/catalog\/([^/]+)\/sync$/);
    if (syncMatch && req.method === 'POST') {
      const body = await parseJsonOrRespond(req, res);
      if (!body) return;
      try {
        const result = await catalogService.syncMovieWithProviders(syncMatch[1]);
        sendJson(res, result.status, result);
      } catch (err) {
        sendJson(res, 502, { ok: false, error: `Upstream metadata sync failed: ${err.message}` });
      }
      return;
    }

    const itemMatch = pathname.match(/^\/api\/catalog\/([^/]+)$/);
    if (itemMatch && req.method === 'GET') {
      const item = catalogService.getMovieById(itemMatch[1]);
      if (!item) {
        sendJson(res, 404, { ok: false, error: 'Catalog item not found.' });
        return;
      }
      sendJson(res, 200, { ok: true, item });
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Catalog endpoint not found.' });
  }

  async function handleWatchlistApi(req, res, pathname) {
    if (pathname !== '/api/watchlist') {
      sendJson(res, 404, { ok: false, error: 'Watchlist endpoint not found.' });
      return;
    }

    const user = requireAuthenticatedUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const watchlist = dataService.getWatchlist(user.id);
      sendJson(res, 200, { ok: true, watchlist });
      return;
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const body = await parseJsonOrRespond(req, res);
      if (!body) return;
      const watchlist = dataService.setWatchlist(user.id, body);
      sendJson(res, 200, { ok: true, watchlist });
      return;
    }

    sendJson(res, 405, { ok: false, error: 'Method Not Allowed' }, { Allow: 'GET, PUT, POST' });
  }

  async function handleBlogsReviewsApi(req, res, pathname) {
    const user = requireAuthenticatedUser(req, res);
    if (!user) return;

    if (pathname === '/api/blogs-reviews' && req.method === 'GET') {
      const data = dataService.getBlogsReviewsState(user.id);
      sendJson(res, 200, { ok: true, data });
      return;
    }

    if (pathname === '/api/blogs-reviews/reset' && req.method === 'POST') {
      const body = await parseJsonOrRespond(req, res);
      if (!body) return;
      const data = dataService.resetUserDemoState(user.id);
      sendJson(res, 200, { ok: true, data });
      return;
    }

    if (pathname === '/api/blogs-reviews/blogs' && req.method === 'POST') {
      const body = await parseJsonOrRespond(req, res);
      if (!body) return;
      const result = dataService.addBlog(user, body);
      sendJson(res, result.status, result);
      return;
    }

    const commentItemMatch = pathname.match(/^\/api\/blogs-reviews\/blogs\/([^/]+)\/comments\/([^/]+)$/);
    if (commentItemMatch && req.method === 'DELETE') {
      const result = dataService.deleteBlogComment(user.id, commentItemMatch[1], commentItemMatch[2]);
      sendJson(res, result.status, result);
      return;
    }

    const blogCommentMatch = pathname.match(/^\/api\/blogs-reviews\/blogs\/([^/]+)\/comments$/);
    if (blogCommentMatch && req.method === 'POST') {
      const body = await parseJsonOrRespond(req, res);
      if (!body) return;
      const result = dataService.addBlogComment(user, blogCommentMatch[1], body);
      sendJson(res, result.status, result);
      return;
    }

    const blogBookmarkMatch = pathname.match(/^\/api\/blogs-reviews\/blogs\/([^/]+)\/bookmark$/);
    if (blogBookmarkMatch && req.method === 'POST') {
      const body = await parseJsonOrRespond(req, res);
      if (!body) return;
      const result = dataService.toggleBookmark(user.id, blogBookmarkMatch[1]);
      sendJson(res, result.status, result);
      return;
    }

    const blogItemMatch = pathname.match(/^\/api\/blogs-reviews\/blogs\/([^/]+)$/);
    if (blogItemMatch) {
      if (req.method === 'PATCH' || req.method === 'PUT') {
        const body = await parseJsonOrRespond(req, res);
        if (!body) return;
        const result = dataService.updateBlog(user.id, blogItemMatch[1], body);
        sendJson(res, result.status, result);
        return;
      }
      if (req.method === 'DELETE') {
        const result = dataService.deleteBlog(user.id, blogItemMatch[1]);
        sendJson(res, result.status, result);
        return;
      }
    }

    if (pathname === '/api/blogs-reviews/reviews' && req.method === 'POST') {
      const body = await parseJsonOrRespond(req, res);
      if (!body) return;
      const result = dataService.addReview(user, body);
      sendJson(res, result.status, result);
      return;
    }

    const reviewHelpfulMatch = pathname.match(/^\/api\/blogs-reviews\/reviews\/([^/]+)\/helpful$/);
    if (reviewHelpfulMatch && req.method === 'POST') {
      const body = await parseJsonOrRespond(req, res);
      if (!body) return;
      const result = dataService.toggleHelpful(user.id, reviewHelpfulMatch[1]);
      sendJson(res, result.status, result);
      return;
    }

    const reviewItemMatch = pathname.match(/^\/api\/blogs-reviews\/reviews\/([^/]+)$/);
    if (reviewItemMatch) {
      if (req.method === 'PATCH' || req.method === 'PUT') {
        const body = await parseJsonOrRespond(req, res);
        if (!body) return;
        const result = dataService.updateReview(user.id, reviewItemMatch[1], body);
        sendJson(res, result.status, result);
        return;
      }
      if (req.method === 'DELETE') {
        const result = dataService.deleteReview(user.id, reviewItemMatch[1]);
        sendJson(res, result.status, result);
        return;
      }
    }

    sendJson(res, 404, { ok: false, error: 'Blogs & Reviews endpoint not found.' });
  }

  async function handleAuthApi(req, res, pathname, queryString) {
    const token = extractSessionToken(req);
    const clientIp = getClientIp(req);
    const secure = isRequestHttps(req, cfg.cookieSecure);

    if (pathname === '/api/auth/session') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendJson(res, 405, { error: 'Method Not Allowed' }, { Allow: 'GET, HEAD' });
        return;
      }
      const check = authService.validateSession(token);
      if (!check.valid) {
        const headers = token ? { 'Set-Cookie': buildClearSessionCookie(secure) } : {};
        sendJson(res, 401, { authenticated: false, expired: Boolean(check.expired) }, headers);
        return;
      }
      sendJson(res, 200, {
        authenticated: true,
        user: check.user,
        session: check.session
      });
      return;
    }

    if (pathname === '/api/auth/providers' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, providers: authService.getProviders() });
      return;
    }

    if (pathname === '/api/auth/oauth/google' && req.method === 'GET') {
      const start = authService.startGoogleOAuth();
      if (!start.ok) {
        sendRedirect(res, `/login?error=${encodeURIComponent(start.error)}`, req.method);
        return;
      }
      sendRedirect(res, start.location, req.method);
      return;
    }

    if (pathname === '/api/auth/oauth/google/callback' && req.method === 'GET') {
      const params = new URLSearchParams(queryString || '');
      try {
        const done = await authService.completeGoogleOAuth({
          code: params.get('code') || '',
          state: params.get('state') || ''
        });
        if (!done.ok) {
          sendRedirect(res, `/login?error=${encodeURIComponent(done.error)}`, req.method);
          return;
        }
        sendRedirect(res, '/home', req.method, {
          'Set-Cookie': buildSessionCookie(done.session.token, done.session.maxAgeSeconds, secure)
        });
      } catch {
        sendRedirect(res, `/login?error=${encodeURIComponent('Google sign-in verification failed.')}`, req.method);
      }
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method Not Allowed' }, { Allow: 'POST' });
      return;
    }

    if (pathname === '/api/auth/logout') {
      const body = await parseJsonOrRespond(req, res);
      if (!body) return;
      authService.logout(token);
      sendJson(
        res,
        200,
        { ok: true, message: 'Signed out successfully.' },
        { 'Set-Cookie': buildClearSessionCookie(secure) }
      );
      return;
    }

    const body = await parseJsonOrRespond(req, res);
    if (!body) return;

    if (pathname === '/api/auth/register') {
      const result = authService.register(body, clientIp);
      if (!result.ok) {
        sendRateLimitedOrError(res, result);
        return;
      }
      sendJson(
        res,
        result.status,
        { ok: true, user: result.user, session: result.session },
        { 'Set-Cookie': buildSessionCookie(result.session.token, result.session.maxAgeSeconds, secure) }
      );
      return;
    }

    if (pathname === '/api/auth/login') {
      const result = authService.login(body, clientIp);
      if (!result.ok) {
        sendRateLimitedOrError(res, result);
        return;
      }
      sendJson(
        res,
        result.status,
        { ok: true, user: result.user, session: result.session },
        { 'Set-Cookie': buildSessionCookie(result.session.token, result.session.maxAgeSeconds, secure) }
      );
      return;
    }

    if (pathname === '/api/auth/social') {
      const result = authService.socialLogin(body);
      sendJson(res, result.status, { ok: false, code: result.code, error: result.error });
      return;
    }

    if (pathname === '/api/auth/forgot-password') {
      const result = await authService.requestPasswordReset(body, clientIp);
      if (!result.ok) {
        sendRateLimitedOrError(res, result);
        return;
      }
      sendJson(res, result.status, result);
      return;
    }

    if (pathname === '/api/auth/reset-password') {
      const result = authService.resetPassword(body, clientIp);
      if (!result.ok) {
        sendRateLimitedOrError(res, result);
        return;
      }
      sendJson(res, result.status, result);
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Auth endpoint not found.' });
  }

  function handleRequest(req, res) {
    let rawPath;
    let queryString = '';
    const fullUrl = req.url || '/';
    const qIdx = fullUrl.indexOf('?');
    if (qIdx !== -1) {
      queryString = fullUrl.slice(qIdx);
    }

    try {
      rawPath = decodeURIComponent(fullUrl.split('?')[0]);
    } catch {
      sendText(res, 400, 'Bad Request');
      return;
    }

    if (rawPath === '/api/health' && (req.method === 'GET' || req.method === 'HEAD')) {
      sendJson(res, 200, { ok: true, status: 'healthy', timestamp: Date.now() });
      return;
    }

    if (rawPath.startsWith('/api/auth/')) {
      handleAuthApi(req, res, rawPath, queryString).catch(() => {
        sendJson(res, 500, { ok: false, error: 'Internal server error.' });
      });
      return;
    }

    if (rawPath === '/api/catalog' || rawPath.startsWith('/api/catalog/')) {
      handleCatalogApi(req, res, rawPath, queryString).catch(() => {
        sendJson(res, 500, { ok: false, error: 'Internal server error.' });
      });
      return;
    }

    if (rawPath === '/api/watchlist' || rawPath.startsWith('/api/watchlist/')) {
      handleWatchlistApi(req, res, rawPath).catch(() => {
        sendJson(res, 500, { ok: false, error: 'Internal server error.' });
      });
      return;
    }

    if (rawPath === '/api/blogs-reviews' || rawPath.startsWith('/api/blogs-reviews/')) {
      handleBlogsReviewsApi(req, res, rawPath).catch(() => {
        sendJson(res, 500, { ok: false, error: 'Internal server error.' });
      });
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendText(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
      return;
    }

    const token = extractSessionToken(req);
    const secure = isRequestHttps(req, cfg.cookieSecure);
    const sessionCheck = token ? authService.validateSession(token) : { valid: false };
    const isAuthed = Boolean(sessionCheck.valid);

    if (LEGACY_ROUTE_REDIRECTS.has(rawPath)) {
      const legacyTarget = LEGACY_ROUTE_REDIRECTS.get(rawPath);
      if (!isAuthed) {
        const nextUrl = encodeURIComponent(legacyTarget + queryString);
        const extra = token ? { 'Set-Cookie': buildClearSessionCookie(secure) } : {};
        sendRedirect(res, `/login?next=${nextUrl}`, req.method, extra);
      } else {
        sendRedirect(res, legacyTarget + queryString, req.method);
      }
      return;
    }

    if (ROOT_ENTRY_PATHS.has(rawPath)) {
      const target = isAuthed ? '/home' : '/login';
      sendRedirect(res, target, req.method);
      return;
    }

    if (LOGIN_SPA_PATHS.has(rawPath)) {
      if (isAuthed) {
        sendRedirect(res, '/home', req.method);
        return;
      }
    }

    const isSpaRoute = LOGIN_SPA_PATHS.has(rawPath) || isProtectedSpaPath(rawPath);
    if (isProtectedSpaPath(rawPath) && !isAuthed) {
      const nextUrl = encodeURIComponent(rawPath + queryString);
      const extra = token ? { 'Set-Cookie': buildClearSessionCookie(secure) } : {};
      sendRedirect(res, `/login?next=${nextUrl}`, req.method, extra);
      return;
    }

    const relativePath = isSpaRoute
      ? 'index.html'
      : rawPath === '/'
        ? 'index.html'
        : rawPath.replace(/^\/+/, '');
    const resolvedPath = path.resolve(PUBLIC_DIR, relativePath);

    if (resolvedPath !== PUBLIC_DIR && !resolvedPath.startsWith(PUBLIC_DIR + path.sep)) {
      sendText(res, 403, 'Forbidden');
      return;
    }

    const normalizedDirectRel = path.relative(PUBLIC_DIR, resolvedPath).replace(/\\/g, '/');
    if (!isSpaRoute && !isAllowedPublicPath(normalizedDirectRel)) {
      sendText(res, 403, 'Forbidden');
      return;
    }

    fs.stat(resolvedPath, (statErr, stats) => {
      if (statErr) {
        sendText(res, 404, 'Not Found');
        return;
      }

      const filePath = stats.isDirectory() ? path.join(resolvedPath, 'index.html') : resolvedPath;
      let realFile;
      try {
        realFile = fs.realpathSync(filePath);
      } catch {
        sendText(res, 404, 'Not Found');
        return;
      }

      if (!realFile.startsWith(REAL_PUBLIC_DIR + path.sep)) {
        sendText(res, 403, 'Forbidden');
        return;
      }

      const normalizedRel = path.relative(REAL_PUBLIC_DIR, realFile).replace(/\\/g, '/');
      if (!isAllowedPublicPath(normalizedRel)) {
        sendText(res, 403, 'Forbidden');
        return;
      }

      fs.readFile(realFile, (readErr, content) => {
        if (readErr) {
          sendText(res, 404, 'Not Found');
          return;
        }

        const ext = path.extname(realFile).toLowerCase();
        const headers = Object.assign(
          {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
          },
          baseSecurityHeaders()
        );
        if (ext === '.html') {
          headers['Cache-Control'] = 'no-store, no-cache, must-revalidate';
          headers['Content-Security-Policy'] = CSP_HEADER;
        }
        res.writeHead(200, headers);
        if (req.method === 'HEAD') {
          res.end();
        } else {
          res.end(content);
        }
      });
    });
  }

  const server = http.createServer(handleRequest);
  server.handleRequest = handleRequest;
  server.dbWrapper = dbWrapper;
  server.authService = authService;
  server.dataService = dataService;
  server.catalogService = catalogService;
  return server;
}

if (require.main === module) {
  const cfg = getConfig();
  const appServer = createAppServer({ config: cfg });
  appServer.listen(cfg.port, cfg.host, () => {
    console.log(`FunFusion running at http://${cfg.host}:${cfg.port} (SQLite WAL mode)`);
  });
  module.exports = appServer;
} else {
  module.exports = {
    createAppServer
  };
}
