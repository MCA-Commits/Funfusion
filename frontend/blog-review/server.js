'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 4173;
const ROOT_DIR = __dirname;
const REAL_ROOT_DIR = fs.realpathSync(ROOT_DIR);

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

function isAllowedStandalonePath(normalizedRel) {
  if (!normalizedRel) return false;
  const parts = normalizedRel.split('/');
  if (parts.some((seg) => !seg || seg.startsWith('.'))) return false;
  if (normalizedRel === 'index.html' || normalizedRel === 'favicon.svg') return true;
  return normalizedRel.startsWith('src/');
}

function sendText(res, statusCode, message, extraHeaders) {
  res.writeHead(
    statusCode,
    Object.assign(
      {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin'
      },
      extraHeaders || {}
    )
  );
  res.end(message);
}

function handleRequest(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendText(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
    return;
  }

  let reqPath;
  try {
    reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    sendText(res, 400, 'Bad Request');
    return;
  }

  const relativePath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(ROOT_DIR, relativePath);

  if (resolvedPath !== ROOT_DIR && !resolvedPath.startsWith(ROOT_DIR + path.sep)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  const normalizedDirectRel = path.relative(ROOT_DIR, resolvedPath).replace(/\\/g, '/');
  if (normalizedDirectRel && !isAllowedStandalonePath(normalizedDirectRel)) {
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

    const normalizedRel = path.relative(REAL_ROOT_DIR, realFile).replace(/\\/g, '/');
    if (!realFile.startsWith(REAL_ROOT_DIR + path.sep) || !isAllowedStandalonePath(normalizedRel)) {
      sendText(res, 403, 'Forbidden');
      return;
    }

    fs.readFile(realFile, (readErr, content) => {
      if (readErr) {
        sendText(res, 404, 'Not Found');
        return;
      }

      const ext = path.extname(realFile).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin'
      });
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(content);
      }
    });
  });
}

const server = http.createServer(handleRequest);

if (require.main === module) {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Blogs & Reviews module running at http://127.0.0.1:${PORT}`);
  });
}

server.handleRequest = handleRequest;
module.exports = server;
