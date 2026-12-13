'use strict';

const fs = require('fs');
const path = require('path');

const BACKEND_DIR = path.resolve(__dirname, '..');
const REPO_ROOT_DIR = path.resolve(__dirname, '..', '..');

function loadSingleDotEnv(targetPath) {
  if (!targetPath || !fs.existsSync(targetPath)) return;

  try {
    const content = fs.readFileSync(targetPath, 'utf8');
    content.split(/\r?\n/).forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) return;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) return;

      const key = line.slice(0, eqIdx).trim();
      if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) return;

      let value = line.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    });
  } catch {
    // Ignore unreadable .env files gracefully.
  }
}

/**
 * Parse local .env files (backend/.env first, then repository root .env) without overwriting process.env.
 */
function loadDotEnv(envPath) {
  if (envPath) {
    loadSingleDotEnv(envPath);
    return;
  }
  loadSingleDotEnv(path.join(BACKEND_DIR, '.env'));
  loadSingleDotEnv(path.join(REPO_ROOT_DIR, '.env'));
}

loadDotEnv();

function readBool(val, defaultValue) {
  if (val === undefined || val === '') return defaultValue;
  return /^(1|true|yes|on)$/i.test(String(val).trim());
}

/**
 * Return normalized server configuration from environment variables.
 */
function getConfig() {
  const port = Number(process.env.PORT) || 4173;
  const nodeEnv = String(process.env.NODE_ENV || 'development').trim().toLowerCase();
  const isProduction = nodeEnv === 'production';
  const defaultHost = isProduction || Boolean(process.env.RENDER) ? '0.0.0.0' : '127.0.0.1';
  const host = String(process.env.HOST || defaultHost).trim() || defaultHost;
  const appBaseUrl = String(
    process.env.APP_BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://${host}:${port}`
  ).replace(/\/+$/, '');

  return {
    port,
    host,
    nodeEnv,
    isProduction,
    appBaseUrl,
    sessionSecret: String(process.env.FUNFUSION_SESSION_SECRET || '').trim(),
    cookieSecure: readBool(process.env.FUNFUSION_COOKIE_SECURE, false),
    tmdbApiKey: String(process.env.TMDB_API_KEY || '').trim(),
    tmdbAccessToken: String(process.env.TMDB_READ_ACCESS_TOKEN || '').trim(),
    youtubeApiKey: String(process.env.YOUTUBE_API_KEY || '').trim(),
    googleClientId: String(process.env.GOOGLE_CLIENT_ID || '').trim(),
    googleClientSecret: String(process.env.GOOGLE_CLIENT_SECRET || '').trim(),
    smtp: {
      host: String(process.env.SMTP_HOST || '').trim(),
      port: Number(process.env.SMTP_PORT) || 587,
      secure: readBool(process.env.SMTP_SECURE, false),
      user: String(process.env.SMTP_USER || '').trim(),
      pass: String(process.env.SMTP_PASS || '').trim(),
      from: String(process.env.SMTP_FROM || 'no-reply@funfusion.local').trim()
    }
  };
}

module.exports = {
  loadDotEnv,
  getConfig
};
