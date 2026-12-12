'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const defaultSeedData = require('../blog-review/src/data/seedData.js');

const DEFAULT_DATA_PATH = path.resolve(__dirname, '..', 'data', 'app-data.json');

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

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

function createDataService(options) {
  const opts = options || {};
  const storePath = opts.storePath || DEFAULT_DATA_PATH;
  const seed = opts.seedData || defaultSeedData || { blogs: [], reviews: [] };

  function buildInitialStore() {
    return {
      watchlistsByUser: {},
      blogs: deepClone(seed.blogs || []),
      reviews: deepClone(seed.reviews || []),
      bookmarksByUser: {},
      helpfulByUser: {}
    };
  }

  function readStore() {
    const fallback = buildInitialStore();
    try {
      if (!fs.existsSync(storePath)) return fallback;
      const raw = fs.readFileSync(storePath, 'utf8');
      if (!raw.trim()) return fallback;
      const parsed = JSON.parse(raw);
      return {
        watchlistsByUser:
          parsed.watchlistsByUser && typeof parsed.watchlistsByUser === 'object'
            ? parsed.watchlistsByUser
            : {},
        blogs: Array.isArray(parsed.blogs) ? parsed.blogs : fallback.blogs,
        reviews: Array.isArray(parsed.reviews) ? parsed.reviews : fallback.reviews,
        bookmarksByUser:
          parsed.bookmarksByUser && typeof parsed.bookmarksByUser === 'object'
            ? parsed.bookmarksByUser
            : {},
        helpfulByUser:
          parsed.helpfulByUser && typeof parsed.helpfulByUser === 'object'
            ? parsed.helpfulByUser
            : {}
      };
    } catch {
      return fallback;
    }
  }

  function writeStore(data) {
    const dir = path.dirname(storePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf8');
  }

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
    const data = readStore();
    return normalizeWatchlist(data.watchlistsByUser[uid]);
  }

  function setWatchlist(userId, payload) {
    const uid = String(userId || '').trim();
    if (!uid) return null;
    const data = readStore();
    const normalized = normalizeWatchlist(payload);
    data.watchlistsByUser[uid] = normalized;
    writeStore(data);
    return normalized;
  }

  function mapBlogForUser(blog, userId) {
    const copy = deepClone(blog);
    copy.isUserCreated = Boolean(userId && blog.authorUserId && blog.authorUserId === userId);
    return copy;
  }

  function mapReviewForUser(review, userId) {
    const copy = deepClone(review);
    copy.isUserCreated = Boolean(userId && review.authorUserId && review.authorUserId === userId);
    return copy;
  }

  function getBlogsReviewsState(userId) {
    const uid = String(userId || '').trim();
    const data = readStore();
    return {
      blogs: data.blogs.map((b) => mapBlogForUser(b, uid)),
      reviews: data.reviews.map((r) => mapReviewForUser(r, uid)),
      bookmarkedBlogIds: uniqueStrings(data.bookmarksByUser[uid]),
      helpfulReviewIds: uniqueStrings(data.helpfulByUser[uid])
    };
  }

  function addBlog(user, payload) {
    const input = payload || {};
    const title = String(input.title || '').trim();
    const excerpt = String(input.excerpt || '').trim();
    const rawContent = String(input.content || '').trim();
    if (!title || (!excerpt && !rawContent)) {
      return { ok: false, status: 400, error: 'Title and article content are required.' };
    }

    const paragraphs = Array.isArray(input.content)
      ? input.content.map((p) => String(p || '').trim()).filter(Boolean)
      : rawContent
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter(Boolean);

    const rawYear = Number(input.releaseYear) || new Date().getFullYear();
    const releaseYear = Math.min(2035, Math.max(1900, Math.round(rawYear)));
    const data = readStore();
    const accents = ['crimson', 'amber', 'teal', 'violet'];
    const tags = Array.isArray(input.tags)
      ? uniqueStrings(input.tags).slice(0, 6)
      : uniqueStrings(String(input.tags || '').split(',')).slice(0, 6);

    const blog = {
      id: createId('blog'),
      title,
      excerpt: excerpt || paragraphs[0] || '',
      content: paragraphs.length ? paragraphs : [excerpt],
      category: input.category === 'TV Shows' ? 'TV Shows' : 'Movies',
      subCategory: String(input.subCategory || 'Feature').trim() || 'Feature',
      tags: tags.length ? tags : ['Cinema'],
      author: String(input.author || (user && user.fullName) || 'Member').trim() || 'Member',
      authorRole: 'Member Contributor',
      authorUserId: user ? user.id : null,
      publishedAt: todayIso(),
      readTime: String(input.readTime || '4 min read').trim(),
      featured: false,
      accent: accents[data.blogs.length % accents.length],
      mediaMeta: {
        subject: String(input.subject || title).trim(),
        releaseYear,
        genre: input.category === 'TV Shows' ? 'Series Feature' : 'Film Essay'
      },
      comments: []
    };

    data.blogs.unshift(blog);
    writeStore(data);
    return { ok: true, status: 201, blog: mapBlogForUser(blog, user && user.id) };
  }

  function deleteBlog(userId, blogId) {
    const data = readStore();
    const target = data.blogs.find((b) => b.id === blogId);
    if (!target) {
      return { ok: false, status: 404, error: 'Blog post not found.' };
    }
    if (!target.authorUserId || target.authorUserId !== userId) {
      return { ok: false, status: 403, error: 'You can only delete blog posts you published.' };
    }

    data.blogs = data.blogs.filter((b) => b.id !== blogId);
    Object.keys(data.bookmarksByUser).forEach((uid) => {
      data.bookmarksByUser[uid] = uniqueStrings(data.bookmarksByUser[uid]).filter((id) => id !== blogId);
    });
    writeStore(data);
    return { ok: true, status: 200 };
  }

  function addBlogComment(user, blogId, payload) {
    const input = payload || {};
    const text = String(input.text || '').trim();
    if (!text) {
      return { ok: false, status: 400, error: 'Comment text is required.' };
    }

    const data = readStore();
    const blog = data.blogs.find((b) => b.id === blogId);
    if (!blog) {
      return { ok: false, status: 404, error: 'Blog post not found.' };
    }

    const comment = {
      id: createId('c'),
      author: String(input.author || (user && user.fullName) || 'Reader').trim() || 'Reader',
      authorUserId: user ? user.id : null,
      text: text.slice(0, 500),
      createdAt: todayIso()
    };

    blog.comments = Array.isArray(blog.comments) ? blog.comments : [];
    blog.comments.push(comment);
    writeStore(data);
    return { ok: true, status: 201, comment };
  }

  function toggleBookmark(userId, blogId) {
    const uid = String(userId || '').trim();
    const data = readStore();
    const blog = data.blogs.find((b) => b.id === blogId);
    if (!blog) {
      return { ok: false, status: 404, error: 'Blog post not found.' };
    }

    const list = uniqueStrings(data.bookmarksByUser[uid]);
    const idx = list.indexOf(blogId);
    let bookmarked = false;
    if (idx === -1) {
      list.push(blogId);
      bookmarked = true;
    } else {
      list.splice(idx, 1);
    }
    data.bookmarksByUser[uid] = list;
    writeStore(data);
    return { ok: true, status: 200, bookmarked, bookmarkedBlogIds: list };
  }

  function addReview(user, payload) {
    const input = payload || {};
    const mediaTitle = String(input.mediaTitle || '').trim();
    const headline = String(input.headline || '').trim();
    const body = String(input.body || '').trim();
    if (!mediaTitle || !headline || !body) {
      return { ok: false, status: 400, error: 'Title, headline, and review body are required.' };
    }

    const rawYear = Number(input.releaseYear) || new Date().getFullYear();
    const releaseYear = Math.min(2035, Math.max(1900, Math.round(rawYear)));
    const pros = Array.isArray(input.pros)
      ? uniqueStrings(input.pros).slice(0, 6)
      : uniqueStrings(String(input.pros || '').split(',')).slice(0, 6);
    const cons = Array.isArray(input.cons)
      ? uniqueStrings(input.cons).slice(0, 6)
      : uniqueStrings(String(input.cons || '').split(',')).slice(0, 6);

    const review = {
      id: createId('rev'),
      mediaTitle,
      mediaType: input.mediaType === 'TV Shows' ? 'TV Shows' : 'Movies',
      releaseYear,
      rating: Math.min(5, Math.max(1, Number(input.rating) || 5)),
      headline,
      body,
      pros,
      cons,
      reviewerName: String(input.reviewerName || (user && user.fullName) || 'Member').trim() || 'Member',
      reviewerType: input.reviewerType === 'Critic' ? 'Critic' : 'Audience',
      authorUserId: user ? user.id : null,
      createdAt: todayIso(),
      helpfulCount: 0,
      containsSpoiler: Boolean(input.containsSpoiler)
    };

    const data = readStore();
    data.reviews.unshift(review);
    writeStore(data);
    return { ok: true, status: 201, review: mapReviewForUser(review, user && user.id) };
  }

  function deleteReview(userId, reviewId) {
    const data = readStore();
    const target = data.reviews.find((r) => r.id === reviewId);
    if (!target) {
      return { ok: false, status: 404, error: 'Review not found.' };
    }
    if (!target.authorUserId || target.authorUserId !== userId) {
      return { ok: false, status: 403, error: 'You can only delete reviews you published.' };
    }

    data.reviews = data.reviews.filter((r) => r.id !== reviewId);
    Object.keys(data.helpfulByUser).forEach((uid) => {
      data.helpfulByUser[uid] = uniqueStrings(data.helpfulByUser[uid]).filter((id) => id !== reviewId);
    });
    writeStore(data);
    return { ok: true, status: 200 };
  }

  function toggleHelpful(userId, reviewId) {
    const uid = String(userId || '').trim();
    const data = readStore();
    const review = data.reviews.find((r) => r.id === reviewId);
    if (!review) {
      return { ok: false, status: 404, error: 'Review not found.' };
    }

    const list = uniqueStrings(data.helpfulByUser[uid]);
    const idx = list.indexOf(reviewId);
    let helpful = false;
    if (idx === -1) {
      list.push(reviewId);
      review.helpfulCount = Number(review.helpfulCount || 0) + 1;
      helpful = true;
    } else {
      list.splice(idx, 1);
      review.helpfulCount = Math.max(0, Number(review.helpfulCount || 0) - 1);
    }
    data.helpfulByUser[uid] = list;
    writeStore(data);
    return {
      ok: true,
      status: 200,
      helpful,
      helpfulCount: review.helpfulCount,
      helpfulReviewIds: list
    };
  }

  function resetUserDemoState(userId) {
    const uid = String(userId || '').trim();
    const data = readStore();
    const userVotes = uniqueStrings(data.helpfulByUser[uid]);

    userVotes.forEach((revId) => {
      const rev = data.reviews.find((r) => r.id === revId);
      if (rev) {
        rev.helpfulCount = Math.max(0, Number(rev.helpfulCount || 0) - 1);
      }
    });

    data.bookmarksByUser[uid] = [];
    data.helpfulByUser[uid] = [];
    data.blogs = data.blogs.filter((b) => b.authorUserId !== uid);
    data.reviews = data.reviews.filter((r) => r.authorUserId !== uid);

    writeStore(data);
    return getBlogsReviewsState(uid);
  }

  return {
    storePath,
    getWatchlist,
    setWatchlist,
    getBlogsReviewsState,
    addBlog,
    deleteBlog,
    addBlogComment,
    toggleBookmark,
    addReview,
    deleteReview,
    toggleHelpful,
    resetUserDemoState
  };
}

module.exports = {
  createDataService
};
