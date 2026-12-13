'use strict';

const crypto = require('crypto');
const defaultSeedData = require('../../frontend/blog-review/src/data/seedData.js');
const { createDatabase } = require('./db.js');

function todayIso() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function createId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
}

function uniqueStrings(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  list.forEach((item) => {
    const val = String(item || '').trim();
    if (val && !seen.has(val)) {
      seen.add(val);
      result.push(val);
    }
  });
  return result;
}

function parseJson(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function estimateReadTime(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 180));
  return `${mins} min read`;
}

/**
 * Create a SQLite-backed domain data service for watchlists, blogs, comments, bookmarks, reviews, and votes.
 */
function createDataService(options) {
  const opts = options || {};
  const dbWrapper = opts.dbWrapper || createDatabase({
    dbPath: opts.dbPath,
    legacyDataPath: opts.storePath
  });
  const db = dbWrapper.db;
  const runTransaction = dbWrapper.runTransaction;
  const seed = opts.seedData || defaultSeedData || { blogs: [], reviews: [] };

  function ensureInitialSeeded() {
    if (dbWrapper.hasMigration('seed_blogs_reviews_v1')) return;
    const blogCount = db.prepare('SELECT COUNT(*) AS cnt FROM blogs').get().cnt;
    const reviewCount = db.prepare('SELECT COUNT(*) AS cnt FROM reviews').get().cnt;

    runTransaction(db, () => {
      if (blogCount === 0 && Array.isArray(seed.blogs)) {
        const insertBlog = db.prepare(`
          INSERT OR IGNORE INTO blogs (
            id, title, excerpt, content_json, category, sub_category, tags_json,
            author, author_role, author_user_id, published_at, read_time, featured, accent, media_meta_json, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
        `);
        const insertComment = db.prepare(`
          INSERT OR IGNORE INTO blog_comments (id, blog_id, author, author_user_id, text, created_at)
          VALUES (?, ?, ?, NULL, ?, ?)
        `);

        seed.blogs.forEach((b, idx) => {
          insertBlog.run(
            String(b.id),
            String(b.title),
            String(b.excerpt || ''),
            JSON.stringify(Array.isArray(b.content) ? b.content : []),
            b.category === 'TV Shows' ? 'TV Shows' : 'Movies',
            String(b.subCategory || 'Feature'),
            JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
            String(b.author || 'Editor'),
            String(b.authorRole || 'Contributor'),
            String(b.publishedAt || '2026-11-01'),
            String(b.readTime || '4 min read'),
            b.featured ? 1 : 0,
            String(b.accent || 'crimson'),
            JSON.stringify(b.mediaMeta || {}),
            idx
          );
          if (Array.isArray(b.comments)) {
            b.comments.forEach((c) => {
              insertComment.run(
                String(c.id),
                String(b.id),
                String(c.author || 'Reader'),
                String(c.text || ''),
                String(c.createdAt || '2026-11-01')
              );
            });
          }
        });
      }

      if (reviewCount === 0 && Array.isArray(seed.reviews)) {
        const insertReview = db.prepare(`
          INSERT OR IGNORE INTO reviews (
            id, media_title, media_type, release_year, rating, headline, body,
            pros_json, cons_json, reviewer_name, reviewer_type, author_user_id,
            created_at, helpful_count, contains_spoiler, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)
        `);

        seed.reviews.forEach((r, idx) => {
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
            String(r.reviewerName || 'Critic'),
            r.reviewerType === 'Critic' ? 'Critic' : 'Audience',
            String(r.createdAt || '2026-11-01'),
            Number(r.helpfulCount) || 0,
            r.containsSpoiler ? 1 : 0,
            idx
          );
        });
      }

      dbWrapper.markMigration('seed_blogs_reviews_v1');
    });
  }

  ensureInitialSeeded();

  function normalizeWatchlist(entry) {
    const item = entry && typeof entry === 'object' ? entry : {};
    return {
      watchlistIds: uniqueStrings(item.watchlistIds),
      favouriteIds: uniqueStrings(item.favouriteIds),
      watchedIds: uniqueStrings(item.watchedIds)
    };
  }

  function getWatchlist(userId) {
    const uid = String(userId || '').trim();
    if (!uid) return normalizeWatchlist(null);

    const rows = db.prepare(`
      SELECT movie_id, in_watchlist, is_favourite, is_watched
      FROM watchlists
      WHERE user_id = ?
      ORDER BY updated_at ASC, rowid ASC
    `).all(uid);

    const out = { watchlistIds: [], favouriteIds: [], watchedIds: [] };
    rows.forEach((r) => {
      if (r.in_watchlist) out.watchlistIds.push(r.movie_id);
      if (r.is_favourite) out.favouriteIds.push(r.movie_id);
      if (r.is_watched) out.watchedIds.push(r.movie_id);
    });
    return out;
  }

  function setWatchlist(userId, payload) {
    const uid = String(userId || '').trim();
    if (!uid) return null;

    const normalized = normalizeWatchlist(payload);
    const wSet = new Set(normalized.watchlistIds);
    const fSet = new Set(normalized.favouriteIds);
    const dSet = new Set(normalized.watchedIds);
    const allIds = uniqueStrings([
      ...normalized.watchlistIds,
      ...normalized.favouriteIds,
      ...normalized.watchedIds
    ]);
    const now = Date.now();

    runTransaction(db, () => {
      db.prepare('DELETE FROM watchlists WHERE user_id = ?').run(uid);
      const insert = db.prepare(`
        INSERT INTO watchlists (user_id, movie_id, in_watchlist, is_favourite, is_watched, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      allIds.forEach((movieId) => {
        insert.run(
          uid,
          movieId,
          wSet.has(movieId) ? 1 : 0,
          fSet.has(movieId) ? 1 : 0,
          dSet.has(movieId) ? 1 : 0,
          now
        );
      });
    });

    return normalized;
  }

  function mapCommentRow(row, userId) {
    return {
      id: row.id,
      author: row.author,
      authorUserId: row.author_user_id || null,
      text: row.text,
      createdAt: row.created_at,
      updatedAt: row.updated_at || null,
      isUserCreated: Boolean(userId && row.author_user_id && row.author_user_id === userId)
    };
  }

  function mapBlogRow(row, comments, userId) {
    return {
      id: row.id,
      title: row.title,
      excerpt: row.excerpt,
      content: parseJson(row.content_json, []),
      category: row.category,
      subCategory: row.sub_category,
      tags: parseJson(row.tags_json, []),
      author: row.author,
      authorRole: row.author_role,
      authorUserId: row.author_user_id || null,
      publishedAt: row.published_at,
      updatedAt: row.updated_at || null,
      readTime: row.read_time,
      featured: Boolean(row.featured),
      accent: row.accent || 'crimson',
      mediaMeta: parseJson(row.media_meta_json, {}),
      comments: comments || [],
      isUserCreated: Boolean(userId && row.author_user_id && row.author_user_id === userId)
    };
  }

  function mapReviewRow(row, userId) {
    return {
      id: row.id,
      mediaTitle: row.media_title,
      mediaType: row.media_type,
      releaseYear: Number(row.release_year),
      rating: Number(row.rating),
      headline: row.headline,
      body: row.body,
      pros: parseJson(row.pros_json, []),
      cons: parseJson(row.cons_json, []),
      reviewerName: row.reviewer_name,
      reviewerType: row.reviewer_type,
      authorUserId: row.author_user_id || null,
      createdAt: row.created_at,
      updatedAt: row.updated_at || null,
      helpfulCount: Number(row.helpful_count) || 0,
      containsSpoiler: Boolean(row.contains_spoiler),
      isUserCreated: Boolean(userId && row.author_user_id && row.author_user_id === userId)
    };
  }

  function getBlogsReviewsState(userId) {
    const uid = String(userId || '').trim();
    const blogRows = db.prepare('SELECT * FROM blogs ORDER BY published_at DESC, sort_order ASC, rowid DESC').all();
    const commentRows = db.prepare('SELECT * FROM blog_comments ORDER BY rowid ASC').all();
    const reviewRows = db.prepare('SELECT * FROM reviews ORDER BY created_at DESC, sort_order ASC, rowid DESC').all();

    const commentsByBlog = new Map();
    commentRows.forEach((c) => {
      if (!commentsByBlog.has(c.blog_id)) commentsByBlog.set(c.blog_id, []);
      commentsByBlog.get(c.blog_id).push(mapCommentRow(c, uid));
    });

    const bookmarkRows = uid
      ? db.prepare('SELECT blog_id FROM blog_bookmarks WHERE user_id = ?').all(uid)
      : [];
    const helpfulRows = uid
      ? db.prepare('SELECT review_id FROM review_helpful_votes WHERE user_id = ?').all(uid)
      : [];

    return {
      blogs: blogRows.map((b) => mapBlogRow(b, commentsByBlog.get(b.id) || [], uid)),
      reviews: reviewRows.map((r) => mapReviewRow(r, uid)),
      bookmarkedBlogIds: bookmarkRows.map((r) => r.blog_id),
      helpfulReviewIds: helpfulRows.map((r) => r.review_id)
    };
  }

  function getVerifiedAuthorName(user, fallback) {
    if (user && user.fullName && String(user.fullName).trim()) {
      return String(user.fullName).trim().slice(0, 80);
    }
    return fallback;
  }

  function addBlog(user, payload) {
    const input = payload || {};
    const title = String(input.title || '').trim().slice(0, 140);
    const excerpt = String(input.excerpt || '').trim().slice(0, 260);
    const rawContent = Array.isArray(input.content)
      ? input.content.map((p) => String(p || '').trim()).filter(Boolean).join('\n\n')
      : String(input.content || '').trim();

    if (!title || title.length < 3 || (!excerpt && !rawContent)) {
      return { ok: false, status: 400, error: 'Title (3+ chars) and article content are required.' };
    }

    const paragraphs = rawContent
      .slice(0, 10000)
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    const rawYear = Number(input.releaseYear) || new Date().getFullYear();
    const releaseYear = Math.min(2035, Math.max(1900, Math.round(rawYear)));
    const accents = ['crimson', 'amber', 'teal', 'violet'];
    const totalCount = db.prepare('SELECT COUNT(*) AS cnt FROM blogs').get().cnt;
    const tags = Array.isArray(input.tags)
      ? uniqueStrings(input.tags).slice(0, 6)
      : uniqueStrings(String(input.tags || '').split(',')).slice(0, 6);

    const author = getVerifiedAuthorName(user, 'Member');
    const category = input.category === 'TV Shows' ? 'TV Shows' : 'Movies';
    const subCategory = String(input.subCategory || 'Feature').trim().slice(0, 50) || 'Feature';
    const finalExcerpt = excerpt || (paragraphs[0] || '').slice(0, 220);
    const finalParagraphs = paragraphs.length ? paragraphs : [finalExcerpt];
    const readTime = String(input.readTime || estimateReadTime(rawContent || finalExcerpt)).trim().slice(0, 30);
    const mediaMeta = {
      subject: String(input.subject || title).trim().slice(0, 100),
      releaseYear,
      genre: category === 'TV Shows' ? 'Series Feature' : 'Film Essay'
    };

    const row = {
      id: createId('blog'),
      title,
      excerpt: finalExcerpt,
      content_json: JSON.stringify(finalParagraphs),
      category,
      sub_category: subCategory,
      tags_json: JSON.stringify(tags.length ? tags : ['Cinema']),
      author,
      author_role: 'Member Contributor',
      author_user_id: user ? user.id : null,
      published_at: todayIso(),
      updated_at: null,
      read_time: readTime,
      featured: 0,
      accent: accents[totalCount % accents.length],
      media_meta_json: JSON.stringify(mediaMeta)
    };

    runTransaction(db, () => {
      db.prepare(`
        INSERT INTO blogs (
          id, title, excerpt, content_json, category, sub_category, tags_json,
          author, author_role, author_user_id, published_at, read_time, featured, accent, media_meta_json, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, -1)
      `).run(
        row.id, row.title, row.excerpt, row.content_json, row.category, row.sub_category, row.tags_json,
        row.author, row.author_role, row.author_user_id, row.published_at, row.read_time, row.featured,
        row.accent, row.media_meta_json
      );
    });

    return { ok: true, status: 201, blog: mapBlogRow(row, [], user && user.id) };
  }

  function updateBlog(userId, blogId, payload) {
    const existing = db.prepare('SELECT * FROM blogs WHERE id = ?').get(blogId);
    if (!existing) {
      return { ok: false, status: 404, error: 'Blog post not found.' };
    }
    if (!existing.author_user_id || existing.author_user_id !== userId) {
      return { ok: false, status: 403, error: 'You can only edit blog posts you published.' };
    }

    const input = payload || {};
    const title = String(input.title !== undefined ? input.title : existing.title).trim().slice(0, 140);
    const excerpt = String(input.excerpt !== undefined ? input.excerpt : existing.excerpt).trim().slice(0, 260);
    const rawContent = input.content !== undefined
      ? (Array.isArray(input.content)
          ? input.content.map((p) => String(p || '').trim()).filter(Boolean).join('\n\n')
          : String(input.content || '').trim())
      : parseJson(existing.content_json, []).join('\n\n');

    if (!title || title.length < 3 || (!excerpt && !rawContent)) {
      return { ok: false, status: 400, error: 'Title (3+ chars) and article content are required.' };
    }

    const paragraphs = rawContent
      .slice(0, 10000)
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    const finalParagraphs = paragraphs.length ? paragraphs : [excerpt];

    const category = input.category === 'TV Shows' ? 'TV Shows' : (input.category === 'Movies' ? 'Movies' : existing.category);
    const subCategory = String(input.subCategory !== undefined ? input.subCategory : existing.sub_category).trim().slice(0, 50) || 'Feature';
    const existingMeta = parseJson(existing.media_meta_json, {});
    const rawYear = Number(input.releaseYear !== undefined ? input.releaseYear : existingMeta.releaseYear) || new Date().getFullYear();
    const releaseYear = Math.min(2035, Math.max(1900, Math.round(rawYear)));
    const nextTags = input.tags !== undefined
      ? (Array.isArray(input.tags)
          ? uniqueStrings(input.tags).slice(0, 6)
          : uniqueStrings(String(input.tags || '').split(',')).slice(0, 6))
      : parseJson(existing.tags_json, ['Cinema']);
    const mediaMeta = {
      subject: String(input.subject !== undefined ? input.subject : (existingMeta.subject || title)).trim().slice(0, 100),
      releaseYear,
      genre: category === 'TV Shows' ? 'Series Feature' : 'Film Essay'
    };
    const updatedAt = todayIso();
    const readTime = estimateReadTime(rawContent || excerpt);

    runTransaction(db, () => {
      db.prepare(`
        UPDATE blogs
        SET title = ?, excerpt = ?, content_json = ?, category = ?, sub_category = ?, tags_json = ?,
            media_meta_json = ?, read_time = ?, updated_at = ?
        WHERE id = ?
      `).run(
        title,
        excerpt || finalParagraphs[0],
        JSON.stringify(finalParagraphs),
        category,
        subCategory,
        JSON.stringify(nextTags.length ? nextTags : ['Cinema']),
        JSON.stringify(mediaMeta),
        readTime,
        updatedAt,
        blogId
      );
    });

    const updatedRow = db.prepare('SELECT * FROM blogs WHERE id = ?').get(blogId);
    const comments = db.prepare('SELECT * FROM blog_comments WHERE blog_id = ? ORDER BY rowid ASC').all(blogId)
      .map((c) => mapCommentRow(c, userId));

    return { ok: true, status: 200, blog: mapBlogRow(updatedRow, comments, userId) };
  }

  function deleteBlog(userId, blogId) {
    const target = db.prepare('SELECT id, author_user_id FROM blogs WHERE id = ?').get(blogId);
    if (!target) {
      return { ok: false, status: 404, error: 'Blog post not found.' };
    }
    if (!target.author_user_id || target.author_user_id !== userId) {
      return { ok: false, status: 403, error: 'You can only delete blog posts you published.' };
    }

    runTransaction(db, () => {
      db.prepare('DELETE FROM blogs WHERE id = ?').run(blogId);
    });
    return { ok: true, status: 200 };
  }

  function addBlogComment(user, blogId, payload) {
    const input = payload || {};
    const text = String(input.text || '').trim().slice(0, 500);
    if (!text) {
      return { ok: false, status: 400, error: 'Comment text is required.' };
    }

    const blog = db.prepare('SELECT id FROM blogs WHERE id = ?').get(blogId);
    if (!blog) {
      return { ok: false, status: 404, error: 'Blog post not found.' };
    }

    const row = {
      id: createId('c'),
      blog_id: blogId,
      author: getVerifiedAuthorName(user, 'Reader'),
      author_user_id: user ? user.id : null,
      text,
      created_at: todayIso(),
      updated_at: null
    };

    runTransaction(db, () => {
      db.prepare(`
        INSERT INTO blog_comments (id, blog_id, author, author_user_id, text, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(row.id, row.blog_id, row.author, row.author_user_id, row.text, row.created_at);
    });

    return { ok: true, status: 201, comment: mapCommentRow(row, user && user.id) };
  }

  function deleteBlogComment(userId, blogId, commentId) {
    const comment = db.prepare('SELECT * FROM blog_comments WHERE id = ? AND blog_id = ?').get(commentId, blogId);
    if (!comment) {
      return { ok: false, status: 404, error: 'Comment not found.' };
    }
    if (!comment.author_user_id || comment.author_user_id !== userId) {
      return { ok: false, status: 403, error: 'You can only delete your own comments.' };
    }

    runTransaction(db, () => {
      db.prepare('DELETE FROM blog_comments WHERE id = ?').run(commentId);
    });

    return { ok: true, status: 200 };
  }

  function toggleBookmark(userId, blogId) {
    const uid = String(userId || '').trim();
    const blog = db.prepare('SELECT id FROM blogs WHERE id = ?').get(blogId);
    if (!blog) {
      return { ok: false, status: 404, error: 'Blog post not found.' };
    }

    const bookmarked = runTransaction(db, () => {
      const existing = db.prepare('SELECT 1 AS ok FROM blog_bookmarks WHERE user_id = ? AND blog_id = ?').get(uid, blogId);
      if (existing) {
        db.prepare('DELETE FROM blog_bookmarks WHERE user_id = ? AND blog_id = ?').run(uid, blogId);
        return false;
      }
      db.prepare('INSERT INTO blog_bookmarks (user_id, blog_id, created_at) VALUES (?, ?, ?)').run(uid, blogId, Date.now());
      return true;
    });

    const rows = db.prepare('SELECT blog_id FROM blog_bookmarks WHERE user_id = ?').all(uid);
    return {
      ok: true,
      status: 200,
      bookmarked,
      bookmarkedBlogIds: rows.map((r) => r.blog_id)
    };
  }

  function addReview(user, payload) {
    const input = payload || {};
    const mediaTitle = String(input.mediaTitle || '').trim().slice(0, 120);
    const headline = String(input.headline || '').trim().slice(0, 160);
    const body = String(input.body || '').trim().slice(0, 2000);
    if (!mediaTitle || !headline || !body) {
      return { ok: false, status: 400, error: 'Title, headline, and review body are required.' };
    }

    const rawYear = Number(input.releaseYear) || new Date().getFullYear();
    const releaseYear = Math.min(2035, Math.max(1900, Math.round(rawYear)));
    const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5)));
    const pros = Array.isArray(input.pros)
      ? uniqueStrings(input.pros).slice(0, 6)
      : uniqueStrings(String(input.pros || '').split(',')).slice(0, 6);
    const cons = Array.isArray(input.cons)
      ? uniqueStrings(input.cons).slice(0, 6)
      : uniqueStrings(String(input.cons || '').split(',')).slice(0, 6);

    const row = {
      id: createId('rev'),
      media_title: mediaTitle,
      media_type: input.mediaType === 'TV Shows' ? 'TV Shows' : 'Movies',
      release_year: releaseYear,
      rating,
      headline,
      body,
      pros_json: JSON.stringify(pros),
      cons_json: JSON.stringify(cons),
      reviewer_name: getVerifiedAuthorName(user, 'Member'),
      reviewer_type: input.reviewerType === 'Critic' ? 'Critic' : 'Audience',
      author_user_id: user ? user.id : null,
      created_at: todayIso(),
      updated_at: null,
      helpful_count: 0,
      contains_spoiler: input.containsSpoiler ? 1 : 0
    };

    runTransaction(db, () => {
      db.prepare(`
        INSERT INTO reviews (
          id, media_title, media_type, release_year, rating, headline, body,
          pros_json, cons_json, reviewer_name, reviewer_type, author_user_id,
          created_at, helpful_count, contains_spoiler, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, -1)
      `).run(
        row.id, row.media_title, row.media_type, row.release_year, row.rating, row.headline, row.body,
        row.pros_json, row.cons_json, row.reviewer_name, row.reviewer_type, row.author_user_id,
        row.created_at, row.helpful_count, row.contains_spoiler
      );
    });

    return { ok: true, status: 201, review: mapReviewRow(row, user && user.id) };
  }

  function updateReview(userId, reviewId, payload) {
    const existing = db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId);
    if (!existing) {
      return { ok: false, status: 404, error: 'Review not found.' };
    }
    if (!existing.author_user_id || existing.author_user_id !== userId) {
      return { ok: false, status: 403, error: 'You can only edit reviews you published.' };
    }

    const input = payload || {};
    const mediaTitle = String(input.mediaTitle !== undefined ? input.mediaTitle : existing.media_title).trim().slice(0, 120);
    const headline = String(input.headline !== undefined ? input.headline : existing.headline).trim().slice(0, 160);
    const body = String(input.body !== undefined ? input.body : existing.body).trim().slice(0, 2000);
    if (!mediaTitle || !headline || !body) {
      return { ok: false, status: 400, error: 'Title, headline, and review body are required.' };
    }

    const mediaType = input.mediaType === 'TV Shows' ? 'TV Shows' : (input.mediaType === 'Movies' ? 'Movies' : existing.media_type);
    const rawYear = Number(input.releaseYear !== undefined ? input.releaseYear : existing.release_year) || new Date().getFullYear();
    const releaseYear = Math.min(2035, Math.max(1900, Math.round(rawYear)));
    const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating !== undefined ? input.rating : existing.rating) || 5)));
    const pros = input.pros !== undefined
      ? (Array.isArray(input.pros)
          ? uniqueStrings(input.pros).slice(0, 6)
          : uniqueStrings(String(input.pros || '').split(',')).slice(0, 6))
      : parseJson(existing.pros_json, []);
    const cons = input.cons !== undefined
      ? (Array.isArray(input.cons)
          ? uniqueStrings(input.cons).slice(0, 6)
          : uniqueStrings(String(input.cons || '').split(',')).slice(0, 6))
      : parseJson(existing.cons_json, []);
    const reviewerType = input.reviewerType !== undefined
      ? (input.reviewerType === 'Critic' ? 'Critic' : 'Audience')
      : existing.reviewer_type;
    const containsSpoiler = input.containsSpoiler !== undefined
      ? (input.containsSpoiler ? 1 : 0)
      : existing.contains_spoiler;
    const updatedAt = todayIso();

    runTransaction(db, () => {
      db.prepare(`
        UPDATE reviews
        SET media_title = ?, media_type = ?, release_year = ?, rating = ?, headline = ?, body = ?,
            pros_json = ?, cons_json = ?, reviewer_type = ?, contains_spoiler = ?, updated_at = ?
        WHERE id = ?
      `).run(
        mediaTitle,
        mediaType,
        releaseYear,
        rating,
        headline,
        body,
        JSON.stringify(pros),
        JSON.stringify(cons),
        reviewerType,
        containsSpoiler,
        updatedAt,
        reviewId
      );
    });

    const updatedRow = db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId);
    return { ok: true, status: 200, review: mapReviewRow(updatedRow, userId) };
  }

  function deleteReview(userId, reviewId) {
    const target = db.prepare('SELECT id, author_user_id FROM reviews WHERE id = ?').get(reviewId);
    if (!target) {
      return { ok: false, status: 404, error: 'Review not found.' };
    }
    if (!target.author_user_id || target.author_user_id !== userId) {
      return { ok: false, status: 403, error: 'You can only delete reviews you published.' };
    }

    runTransaction(db, () => {
      db.prepare('DELETE FROM reviews WHERE id = ?').run(reviewId);
    });
    return { ok: true, status: 200 };
  }

  function toggleHelpful(userId, reviewId) {
    const uid = String(userId || '').trim();
    const review = db.prepare('SELECT id FROM reviews WHERE id = ?').get(reviewId);
    if (!review) {
      return { ok: false, status: 404, error: 'Review not found.' };
    }

    const res = runTransaction(db, () => {
      const existing = db.prepare('SELECT 1 AS ok FROM review_helpful_votes WHERE user_id = ? AND review_id = ?').get(uid, reviewId);
      let helpful = false;
      if (existing) {
        db.prepare('DELETE FROM review_helpful_votes WHERE user_id = ? AND review_id = ?').run(uid, reviewId);
        db.prepare('UPDATE reviews SET helpful_count = MAX(0, helpful_count - 1) WHERE id = ?').run(reviewId);
      } else {
        db.prepare('INSERT INTO review_helpful_votes (user_id, review_id, created_at) VALUES (?, ?, ?)').run(uid, reviewId, Date.now());
        db.prepare('UPDATE reviews SET helpful_count = helpful_count + 1 WHERE id = ?').run(reviewId);
        helpful = true;
      }
      const nextCount = db.prepare('SELECT helpful_count FROM reviews WHERE id = ?').get(reviewId).helpful_count;
      return { helpful, helpfulCount: Number(nextCount) || 0 };
    });

    const rows = db.prepare('SELECT review_id FROM review_helpful_votes WHERE user_id = ?').all(uid);
    return {
      ok: true,
      status: 200,
      helpful: res.helpful,
      helpfulCount: res.helpfulCount,
      helpfulReviewIds: rows.map((r) => r.review_id)
    };
  }

  function resetUserDemoState(userId) {
    const uid = String(userId || '').trim();
    runTransaction(db, () => {
      const votedRows = db.prepare('SELECT review_id FROM review_helpful_votes WHERE user_id = ?').all(uid);
      votedRows.forEach((v) => {
        db.prepare('UPDATE reviews SET helpful_count = MAX(0, helpful_count - 1) WHERE id = ?').run(v.review_id);
      });
      db.prepare('DELETE FROM blog_bookmarks WHERE user_id = ?').run(uid);
      db.prepare('DELETE FROM review_helpful_votes WHERE user_id = ?').run(uid);
      db.prepare('DELETE FROM blog_comments WHERE author_user_id = ?').run(uid);
      db.prepare('DELETE FROM blogs WHERE author_user_id = ?').run(uid);
      db.prepare('DELETE FROM reviews WHERE author_user_id = ?').run(uid);
    });
    return getBlogsReviewsState(uid);
  }

  return {
    dbWrapper,
    db,
    getWatchlist,
    setWatchlist,
    getBlogsReviewsState,
    addBlog,
    updateBlog,
    deleteBlog,
    addBlogComment,
    deleteBlogComment,
    toggleBookmark,
    addReview,
    updateReview,
    deleteReview,
    toggleHelpful,
    resetUserDemoState
  };
}

module.exports = {
  createDataService
};
