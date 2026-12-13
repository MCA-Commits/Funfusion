'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const ROOT_LEGACY_DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const DEFAULT_DB_PATH = path.join(DATA_DIR, 'funfusion.sqlite');
const DEFAULT_BACKUP_DIR = path.join(DATA_DIR, 'backups');
const DEFAULT_LEGACY_AUTH_PATH = path.join(DATA_DIR, 'auth-store.json');
const DEFAULT_LEGACY_DATA_PATH = path.join(DATA_DIR, 'app-data.json');

/**
 * Copy a file into backupDir with a timestamp prefix if it exists.
 */
function backupFileIfExists(sourcePath, backupDir, label) {
  if (!sourcePath || sourcePath === ':memory:' || !fs.existsSync(sourcePath)) {
    return null;
  }
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const baseName = path.basename(sourcePath);
  const prefix = label ? `${label}-` : '';
  const destPath = path.join(backupDir, `${prefix}${stamp}-${baseName}`);
  fs.copyFileSync(sourcePath, destPath);
  return destPath;
}

/**
 * Safely serialize writes using SQLite IMMEDIATE transactions.
 */
function runTransaction(db, workFn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = workFn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors if connection already aborted.
    }
    throw err;
  }
}

function initializeSchema(db) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT,
      provider TEXT NOT NULL DEFAULT 'Email',
      provider_subject TEXT,
      role TEXT NOT NULL DEFAULT 'member',
      created_at INTEGER NOT NULL,
      updated_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      provider TEXT NOT NULL DEFAULT 'Email',
      remember_me INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS password_reset_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reset_codes_user ON password_reset_codes(user_id);

    CREATE TABLE IF NOT EXISTS rate_limits (
      bucket_key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      window_start INTEGER NOT NULL,
      blocked_until INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS movies (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      release_year INTEGER NOT NULL,
      genre TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'English',
      rating REAL NOT NULL DEFAULT 4.5,
      duration TEXT NOT NULL,
      badge TEXT NOT NULL DEFAULT 'Featured',
      director TEXT NOT NULL,
      cast_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]',
      synopsis TEXT NOT NULL,
      poster_url TEXT,
      backdrop_url TEXT,
      trailer_youtube_id TEXT,
      related_videos_json TEXT NOT NULL DEFAULT '[]',
      palette_json TEXT NOT NULL DEFAULT '{}',
      motif TEXT NOT NULL DEFAULT 'saturn',
      blog_id TEXT,
      review_query TEXT,
      tmdb_id INTEGER,
      source TEXT NOT NULL DEFAULT 'seed',
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS watchlists (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      movie_id TEXT NOT NULL,
      in_watchlist INTEGER NOT NULL DEFAULT 0,
      is_favourite INTEGER NOT NULL DEFAULT 0,
      is_watched INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, movie_id)
    );
    CREATE INDEX IF NOT EXISTS idx_watchlists_user ON watchlists(user_id);

    CREATE TABLE IF NOT EXISTS blogs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      content_json TEXT NOT NULL,
      category TEXT NOT NULL,
      sub_category TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      author TEXT NOT NULL,
      author_role TEXT NOT NULL DEFAULT 'Member Contributor',
      author_user_id TEXT,
      published_at TEXT NOT NULL,
      updated_at TEXT,
      read_time TEXT NOT NULL,
      featured INTEGER NOT NULL DEFAULT 0,
      accent TEXT NOT NULL DEFAULT 'crimson',
      media_meta_json TEXT NOT NULL DEFAULT '{}',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS blog_comments (
      id TEXT PRIMARY KEY,
      blog_id TEXT NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
      author TEXT NOT NULL,
      author_user_id TEXT,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_blog_comments_blog ON blog_comments(blog_id);

    CREATE TABLE IF NOT EXISTS blog_bookmarks (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blog_id TEXT NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, blog_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      media_title TEXT NOT NULL,
      media_type TEXT NOT NULL,
      release_year INTEGER NOT NULL,
      rating INTEGER NOT NULL,
      headline TEXT NOT NULL,
      body TEXT NOT NULL,
      pros_json TEXT NOT NULL DEFAULT '[]',
      cons_json TEXT NOT NULL DEFAULT '[]',
      reviewer_name TEXT NOT NULL,
      reviewer_type TEXT NOT NULL DEFAULT 'Audience',
      author_user_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT,
      helpful_count INTEGER NOT NULL DEFAULT 0,
      contains_spoiler INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS review_helpful_votes (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, review_id)
    );
  `);
}

function hasMigration(db, name) {
  const row = db.prepare('SELECT 1 AS found FROM schema_migrations WHERE name = ?').get(name);
  return Boolean(row && row.found);
}

function markMigration(db, name) {
  db.prepare('INSERT OR IGNORE INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(name, Date.now());
}

function parseJsonFileSafe(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf8').trim();
  if (!raw) return null;
  return JSON.parse(raw);
}

/**
 * Import legacy auth-store.json and app-data.json into SQLite inside a single transaction
 * after creating timestamped backup copies in backupDir.
 */
function migrateLegacyJsonIfNeeded(db, options) {
  const opts = options || {};
  const legacyAuthPath = opts.legacyAuthPath;
  const legacyDataPath = opts.legacyDataPath;
  const backupDir = opts.backupDir || DEFAULT_BACKUP_DIR;
  const backups = [];

  if (!legacyAuthPath && !legacyDataPath) return { migrated: false, backups };
  if (hasMigration(db, 'legacy_json_import_v1')) return { migrated: false, backups };

  const hasAuthFile = Boolean(legacyAuthPath && fs.existsSync(legacyAuthPath));
  const hasDataFile = Boolean(legacyDataPath && fs.existsSync(legacyDataPath));
  if (!hasAuthFile && !hasDataFile) {
    markMigration(db, 'legacy_json_import_v1');
    return { migrated: false, backups };
  }

  if (hasAuthFile) {
    const b1 = backupFileIfExists(legacyAuthPath, backupDir, 'pre-sqlite');
    if (b1) backups.push(b1);
  }
  if (hasDataFile) {
    const b2 = backupFileIfExists(legacyDataPath, backupDir, 'pre-sqlite');
    if (b2) backups.push(b2);
  }

  const legacyAuth = hasAuthFile ? parseJsonFileSafe(legacyAuthPath) : null;
  const legacyData = hasDataFile ? parseJsonFileSafe(legacyDataPath) : null;

  runTransaction(db, () => {
    const now = Date.now();

    if (legacyAuth && Array.isArray(legacyAuth.users)) {
      const insertUser = db.prepare(`
        INSERT OR IGNORE INTO users (id, full_name, email, password_hash, provider, role, created_at)
        VALUES (?, ?, ?, ?, ?, 'member', ?)
      `);
      legacyAuth.users.forEach((u) => {
        if (!u || !u.id || !u.email) return;
        insertUser.run(
          String(u.id),
          String(u.fullName || 'Member').trim(),
          String(u.email).trim().toLowerCase(),
          u.passwordHash || null,
          String(u.provider || 'Email'),
          Number(u.createdAt) || now
        );
      });
    }

    if (legacyAuth && Array.isArray(legacyAuth.sessions)) {
      const userExists = db.prepare('SELECT 1 AS ok FROM users WHERE id = ?');
      const insertSession = db.prepare(`
        INSERT OR IGNORE INTO sessions (token_hash, user_id, provider, remember_me, created_at, expires_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      legacyAuth.sessions.forEach((s) => {
        if (!s || !s.tokenHash || !s.userId || Number(s.expiresAt) <= now) return;
        if (!userExists.get(String(s.userId))) return;
        insertSession.run(
          String(s.tokenHash),
          String(s.userId),
          String(s.provider || 'Email'),
          s.rememberMe ? 1 : 0,
          Number(s.createdAt) || now,
          Number(s.expiresAt)
        );
      });
    }

    if (legacyData && typeof legacyData === 'object') {
      const userExists = db.prepare('SELECT 1 AS ok FROM users WHERE id = ?');
      if (legacyData.watchlistsByUser && typeof legacyData.watchlistsByUser === 'object') {
        const upsertWatchlist = db.prepare(`
          INSERT OR REPLACE INTO watchlists (user_id, movie_id, in_watchlist, is_favourite, is_watched, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        Object.keys(legacyData.watchlistsByUser).forEach((uid) => {
          if (!userExists.get(uid)) return;
          const entry = legacyData.watchlistsByUser[uid] || {};
          const wSet = new Set(Array.isArray(entry.watchlistIds) ? entry.watchlistIds : []);
          const fSet = new Set(Array.isArray(entry.favouriteIds) ? entry.favouriteIds : []);
          const dSet = new Set(Array.isArray(entry.watchedIds) ? entry.watchedIds : []);
          const allMovieIds = new Set([...wSet, ...fSet, ...dSet]);
          allMovieIds.forEach((movieId) => {
            upsertWatchlist.run(
              uid,
              String(movieId),
              wSet.has(movieId) ? 1 : 0,
              fSet.has(movieId) ? 1 : 0,
              dSet.has(movieId) ? 1 : 0,
              now
            );
          });
        });
      }

      if (Array.isArray(legacyData.blogs)) {
        const insertBlog = db.prepare(`
          INSERT OR IGNORE INTO blogs (
            id, title, excerpt, content_json, category, sub_category, tags_json,
            author, author_role, author_user_id, published_at, read_time, featured, accent, media_meta_json, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const insertComment = db.prepare(`
          INSERT OR IGNORE INTO blog_comments (id, blog_id, author, author_user_id, text, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        legacyData.blogs.forEach((b, idx) => {
          if (!b || !b.id || !b.title) return;
          insertBlog.run(
            String(b.id),
            String(b.title),
            String(b.excerpt || ''),
            JSON.stringify(Array.isArray(b.content) ? b.content : [String(b.content || '')]),
            b.category === 'TV Shows' ? 'TV Shows' : 'Movies',
            String(b.subCategory || 'Feature'),
            JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
            String(b.author || 'Contributor'),
            String(b.authorRole || 'Contributor'),
            b.authorUserId ? String(b.authorUserId) : null,
            String(b.publishedAt || '2026-11-01'),
            String(b.readTime || '4 min read'),
            b.featured ? 1 : 0,
            String(b.accent || 'crimson'),
            JSON.stringify(b.mediaMeta || {}),
            idx
          );
          if (Array.isArray(b.comments)) {
            b.comments.forEach((c) => {
              if (!c || !c.text) return;
              const cid = String(c.id || `c-${crypto.randomBytes(4).toString('hex')}`);
              insertComment.run(
                cid,
                String(b.id),
                String(c.author || 'Reader'),
                c.authorUserId ? String(c.authorUserId) : null,
                String(c.text),
                String(c.createdAt || '2026-11-01')
              );
            });
          }
        });
      }

      if (legacyData.bookmarksByUser && typeof legacyData.bookmarksByUser === 'object') {
        const insertBookmark = db.prepare(`
          INSERT OR IGNORE INTO blog_bookmarks (user_id, blog_id, created_at)
          VALUES (?, ?, ?)
        `);
        const blogExists = db.prepare('SELECT 1 AS ok FROM blogs WHERE id = ?');
        Object.keys(legacyData.bookmarksByUser).forEach((uid) => {
          if (!userExists.get(uid)) return;
          const list = Array.isArray(legacyData.bookmarksByUser[uid]) ? legacyData.bookmarksByUser[uid] : [];
          list.forEach((bid) => {
            if (blogExists.get(String(bid))) {
              insertBookmark.run(uid, String(bid), now);
            }
          });
        });
      }

      if (Array.isArray(legacyData.reviews)) {
        const insertReview = db.prepare(`
          INSERT OR IGNORE INTO reviews (
            id, media_title, media_type, release_year, rating, headline, body,
            pros_json, cons_json, reviewer_name, reviewer_type, author_user_id,
            created_at, helpful_count, contains_spoiler, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        legacyData.reviews.forEach((r, idx) => {
          if (!r || !r.id || !r.mediaTitle) return;
          insertReview.run(
            String(r.id),
            String(r.mediaTitle),
            r.mediaType === 'TV Shows' ? 'TV Shows' : 'Movies',
            Number(r.releaseYear) || 2025,
            Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
            String(r.headline || ''),
            String(r.body || ''),
            JSON.stringify(Array.isArray(r.pros) ? r.pros : []),
            JSON.stringify(Array.isArray(r.cons) ? r.cons : []),
            String(r.reviewerName || 'Member'),
            r.reviewerType === 'Critic' ? 'Critic' : 'Audience',
            r.authorUserId ? String(r.authorUserId) : null,
            String(r.createdAt || '2026-11-01'),
            Number(r.helpfulCount) || 0,
            r.containsSpoiler ? 1 : 0,
            idx
          );
        });
      }

      if (legacyData.helpfulByUser && typeof legacyData.helpfulByUser === 'object') {
        const insertHelpful = db.prepare(`
          INSERT OR IGNORE INTO review_helpful_votes (user_id, review_id, created_at)
          VALUES (?, ?, ?)
        `);
        const revExists = db.prepare('SELECT 1 AS ok FROM reviews WHERE id = ?');
        Object.keys(legacyData.helpfulByUser).forEach((uid) => {
          if (!userExists.get(uid)) return;
          const list = Array.isArray(legacyData.helpfulByUser[uid]) ? legacyData.helpfulByUser[uid] : [];
          list.forEach((rid) => {
            if (revExists.get(String(rid))) {
              insertHelpful.run(uid, String(rid), now);
            }
          });
        });
      }

      markMigration(db, 'seed_blogs_reviews_v1');
    }

    markMigration(db, 'legacy_json_import_v1');
  });

  return { migrated: true, backups };
}

/**
 * Open and initialize a FunFusion SQLite database instance.
 */
function createDatabase(options) {
  const opts = options || {};
  const dbPath = opts.dbPath || DEFAULT_DB_PATH;
  const isMemory = dbPath === ':memory:';
  const resolvedDefault = path.resolve(DEFAULT_DB_PATH);
  const isDefaultDb = !isMemory && path.resolve(dbPath) === resolvedDefault;

  if (!isMemory) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  initializeSchema(db);

  const defaultAuthSource = fs.existsSync(DEFAULT_LEGACY_AUTH_PATH)
    ? DEFAULT_LEGACY_AUTH_PATH
    : path.join(ROOT_LEGACY_DATA_DIR, 'auth-store.json');
  const defaultDataSource = fs.existsSync(DEFAULT_LEGACY_DATA_PATH)
    ? DEFAULT_LEGACY_DATA_PATH
    : path.join(ROOT_LEGACY_DATA_DIR, 'app-data.json');

  const legacyAuthPath =
    opts.legacyAuthPath !== undefined
      ? opts.legacyAuthPath
      : (isDefaultDb ? defaultAuthSource : null);
  const legacyDataPath =
    opts.legacyDataPath !== undefined
      ? opts.legacyDataPath
      : (isDefaultDb ? defaultDataSource : null);
  const backupDir = opts.backupDir || (isMemory ? DEFAULT_BACKUP_DIR : path.join(path.dirname(dbPath), 'backups'));

  const migrationResult = migrateLegacyJsonIfNeeded(db, {
    legacyAuthPath,
    legacyDataPath,
    backupDir
  });

  return {
    db,
    dbPath,
    backupDir,
    migrationResult,
    runTransaction: (arg1, arg2) => runTransaction(db, typeof arg1 === 'function' ? arg1 : arg2),
    hasMigration: (name) => hasMigration(db, name),
    markMigration: (name) => markMigration(db, name),
    close: () => {
      try {
        db.close();
      } catch {
        // Ignore double-close.
      }
    }
  };
}

module.exports = {
  DATA_DIR,
  DEFAULT_DB_PATH,
  DEFAULT_BACKUP_DIR,
  createDatabase,
  backupFileIfExists,
  runTransaction
};
