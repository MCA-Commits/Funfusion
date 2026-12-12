'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { createAuthService } = require('./server/authService.js');
const { createDataService } = require('./server/dataService.js');

const PORT = Number(process.env.PORT) || 4173;
const ROOT_DIR = __dirname;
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

const PROTECTED_HTML_PATHS = new Set([
  '/home',
  '/home/',
  '/home/index.html',
  '/watchlist-favourites',
  '/watchlist-favourites/',
  '/watchlist-favourites/index.html',
  '/blog-review',
  '/blog-review/',
  '/blog-review/index.html'
]);

const LOGIN_HTML_PATHS = new Set(['/login', '/login/', '/login/index.html']);
const ROOT_ENTRY_PATHS = new Set(['/', '/index.html']);

function sendText(res, statusCode, message, extraHeaders) {
  res.writeHead(
    statusCode,
    Object.assign(
      {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff'
      },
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
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store'
      },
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
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Content-Type-Options': 'nosniff'
      },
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

function buildSessionCookie(token, maxAgeSeconds) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax'
  ];
  if (typeof maxAgeSeconds === 'number' && maxAgeSeconds > 0) {
    parts.push(`Max-Age=${maxAgeSeconds}`);
  }
  return parts.join('; ');
}

function buildClearSessionCookie() {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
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
  const authService = opts.authService || createAuthService({ storePath: opts.authStorePath });
  const dataService = opts.dataService || createDataService({ storePath: opts.dataStorePath });

  function requireAuthenticatedUser(req, res) {
    const token = extractSessionToken(req);
    const check = authService.validateSession(token);
    if (!check.valid || !check.user) {
      const headers = token ? { 'Set-Cookie': buildClearSessionCookie() } : {};
      sendJson(res, 401, { ok: false, authenticated: false, expired: Boolean(check.expired), error: 'Authentication required.' }, headers);
      return null;
    }
    return check.user;
  }

  async function parseJsonOrRespond(req, res) {
    try {
      return await readJsonBody(req);
    } catch (err) {
      if (err && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { ok: false, error: 'Request payload is too large.' });
      } else {
        sendJson(res, 400, { ok: false, error: 'Invalid JSON request body.' });
      }
      return null;
    }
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
      const result = dataService.toggleBookmark(user.id, blogBookmarkMatch[1]);
      sendJson(res, result.status, result);
      return;
    }

    const blogItemMatch = pathname.match(/^\/api\/blogs-reviews\/blogs\/([^/]+)$/);
    if (blogItemMatch && req.method === 'DELETE') {
      const result = dataService.deleteBlog(user.id, blogItemMatch[1]);
      sendJson(res, result.status, result);
      return;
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
      const result = dataService.toggleHelpful(user.id, reviewHelpfulMatch[1]);
      sendJson(res, result.status, result);
      return;
    }

    const reviewItemMatch = pathname.match(/^\/api\/blogs-reviews\/reviews\/([^/]+)$/);
    if (reviewItemMatch && req.method === 'DELETE') {
      const result = dataService.deleteReview(user.id, reviewItemMatch[1]);
      sendJson(res, result.status, result);
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Blogs & Reviews endpoint not found.' });
  }

  async function handleAuthApi(req, res, pathname) {
    const token = extractSessionToken(req);

    if (pathname === '/api/auth/session') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendJson(res, 405, { error: 'Method Not Allowed' }, { Allow: 'GET, HEAD' });
        return;
      }
      const check = authService.validateSession(token);
      if (!check.valid) {
        const headers = token ? { 'Set-Cookie': buildClearSessionCookie() } : {};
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

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method Not Allowed' }, { Allow: 'POST' });
      return;
    }

    if (pathname === '/api/auth/logout') {
      authService.logout(token);
      sendJson(
        res,
        200,
        { ok: true, message: 'Signed out successfully.' },
        { 'Set-Cookie': buildClearSessionCookie() }
      );
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      if (err && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { ok: false, error: 'Request payload is too large.' });
      } else {
        sendJson(res, 400, { ok: false, error: 'Invalid JSON request body.' });
      }
      return;
    }

    if (pathname === '/api/auth/register') {
      const result = authService.register(body);
      if (!result.ok) {
        sendJson(res, result.status, { ok: false, code: result.code, error: result.error, errors: result.errors });
        return;
      }
      sendJson(
        res,
        result.status,
        { ok: true, user: result.user, session: result.session },
        { 'Set-Cookie': buildSessionCookie(result.session.token, result.session.maxAgeSeconds) }
      );
      return;
    }

    if (pathname === '/api/auth/login') {
      const result = authService.login(body);
      if (!result.ok) {
        sendJson(res, result.status, { ok: false, error: result.error });
        return;
      }
      sendJson(
        res,
        result.status,
        { ok: true, user: result.user, session: result.session },
        { 'Set-Cookie': buildSessionCookie(result.session.token, result.session.maxAgeSeconds) }
      );
      return;
    }

    if (pathname === '/api/auth/social') {
      const result = authService.socialLogin(body);
      if (!result.ok) {
        sendJson(res, result.status, { ok: false, error: result.error });
        return;
      }
      sendJson(
        res,
        result.status,
        { ok: true, user: result.user, session: result.session },
        { 'Set-Cookie': buildSessionCookie(result.session.token, result.session.maxAgeSeconds) }
      );
      return;
    }

    if (pathname === '/api/auth/forgot-password') {
      const result = authService.requestPasswordReset(body);
      sendJson(res, result.status, result);
      return;
    }

    if (pathname === '/api/auth/reset-password') {
      const result = authService.resetPassword(body);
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

    if (rawPath.startsWith('/api/auth/')) {
      handleAuthApi(req, res, rawPath).catch(() => {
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

    const relativePath = rawPath === '/' ? 'index.html' : rawPath.replace(/^\/+/, '');
    const resolvedPath = path.resolve(ROOT_DIR, relativePath);

    if (resolvedPath !== ROOT_DIR && !resolvedPath.startsWith(ROOT_DIR + path.sep)) {
      sendText(res, 403, 'Forbidden');
      return;
    }

    // Never expose internal server code or auth data store over static HTTP.
    const normalizedRel = path.relative(ROOT_DIR, resolvedPath).replace(/\\/g, '/');
    if (
      normalizedRel === 'server.js' ||
      normalizedRel.startsWith('server/') ||
      normalizedRel.startsWith('data/')
    ) {
      sendText(res, 403, 'Forbidden');
      return;
    }

    const token = extractSessionToken(req);
    const sessionCheck = token ? authService.validateSession(token) : { valid: false };
    const isAuthed = Boolean(sessionCheck.valid);

    if (ROOT_ENTRY_PATHS.has(rawPath)) {
      const target = isAuthed ? '/home/index.html' : '/login/index.html';
      sendRedirect(res, target, req.method);
      return;
    }

    if (LOGIN_HTML_PATHS.has(rawPath)) {
      if (isAuthed) {
        sendRedirect(res, '/home/index.html', req.method);
        return;
      }
    }

    if (PROTECTED_HTML_PATHS.has(rawPath)) {
      if (!isAuthed) {
        const nextUrl = encodeURIComponent(rawPath + queryString);
        const extra = token ? { 'Set-Cookie': buildClearSessionCookie() } : {};
        sendRedirect(res, `/login/index.html?next=${nextUrl}`, req.method, extra);
        return;
      }
    }

    fs.stat(resolvedPath, (statErr, stats) => {
      if (statErr) {
        sendText(res, 404, 'Not Found');
        return;
      }

      const filePath = stats.isDirectory() ? path.join(resolvedPath, 'index.html') : resolvedPath;
      if (!filePath.startsWith(ROOT_DIR + path.sep)) {
        sendText(res, 403, 'Forbidden');
        return;
      }

      fs.readFile(filePath, (readErr, content) => {
        if (readErr) {
          sendText(res, 404, 'Not Found');
          return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const headers = {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'X-Content-Type-Options': 'nosniff'
        };
        if (ext === '.html') {
          headers['Cache-Control'] = 'no-store, no-cache, must-revalidate';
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
  server.authService = authService;
  server.dataService = dataService;
  return server;
}

const defaultServer = createAppServer();
defaultServer.createAppServer = createAppServer;

if (require.main === module) {
  defaultServer.listen(PORT, '127.0.0.1', () => {
    console.log(`FunFusion running at http://127.0.0.1:${PORT}`);
  });
}

module.exports = defaultServer;
