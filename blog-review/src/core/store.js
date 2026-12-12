(function (global) {
  'use strict';

  var NS = (global.BlogsReviewsNS = global.BlogsReviewsNS || {});

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function todayIso() {
    var d = new Date();
    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return yyyy + '-' + mm + '-' + dd;
  }

  function createId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function safeReadStorage(key) {
    try {
      if (typeof global.window === 'undefined' || !global.window.localStorage) return null;
      var raw = global.window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      if (typeof global.window === 'undefined' || !global.window.localStorage) return;
      global.window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota or private mode failures gracefully.
    }
  }

  function createStore(options) {
    var opts = options || {};
    var storageKey = opts.storageKey || 'entertainment_blogs_reviews_v1';
    var seed = opts.initialData || NS.seedData;

    function buildDefaultPersisted() {
      return {
        blogs: deepClone(seed.blogs || []),
        reviews: deepClone(seed.reviews || []),
        bookmarkedBlogIds: [],
        helpfulReviewIds: []
      };
    }

    var saved = safeReadStorage(storageKey);
    var persisted =
      saved && Array.isArray(saved.blogs) && Array.isArray(saved.reviews)
        ? saved
        : buildDefaultPersisted();

    var ui = {
      activeTab: opts.defaultTab || 'all', // 'all' | 'blogs' | 'reviews' | 'saved'
      categoryFilter: 'All', // 'All' | 'Movies' | 'TV Shows'
      ratingFilter: 'All', // 'All' | '5' | '4' | '3' | '2' | '1'
      reviewerTypeFilter: 'All', // 'All' | 'Critic' | 'Audience'
      sortBy: 'latest', // 'latest' | 'highest' | 'helpful' | 'discussed'
      searchQuery: '',
      revealedSpoilerIds: {},
      activeBlogId: null,
      activeModal: null // null | 'write-review' | 'write-blog' | 'read-blog'
    };

    function persist() {
      safeWriteStorage(storageKey, persisted);
    }

    function matchesSearch(fields, query) {
      if (!query) return true;
      var q = query.toLowerCase().trim();
      if (!q) return true;
      return fields.some(function (f) {
        return String(f || '').toLowerCase().indexOf(q) !== -1;
      });
    }

    function getFilteredBlogs() {
      var list = persisted.blogs.filter(function (blog) {
        if (ui.activeTab === 'saved' && persisted.bookmarkedBlogIds.indexOf(blog.id) === -1) {
          return false;
        }
        if (ui.categoryFilter !== 'All' && blog.category !== ui.categoryFilter) {
          return false;
        }
        return matchesSearch(
          [
            blog.title,
            blog.excerpt,
            blog.author,
            blog.category,
            blog.subCategory,
            (blog.tags || []).join(' '),
            blog.mediaMeta && blog.mediaMeta.subject
          ],
          ui.searchQuery
        );
      });

      return list.slice().sort(function (a, b) {
        if (ui.sortBy === 'discussed') {
          return (b.comments ? b.comments.length : 0) - (a.comments ? a.comments.length : 0);
        }
        return String(b.publishedAt).localeCompare(String(a.publishedAt));
      });
    }

    function getFilteredReviews() {
      var list = persisted.reviews.filter(function (rev) {
        if (ui.categoryFilter !== 'All' && rev.mediaType !== ui.categoryFilter) {
          return false;
        }
        if (ui.ratingFilter !== 'All' && Number(rev.rating) !== Number(ui.ratingFilter)) {
          return false;
        }
        if (ui.reviewerTypeFilter !== 'All' && rev.reviewerType !== ui.reviewerTypeFilter) {
          return false;
        }
        return matchesSearch(
          [
            rev.mediaTitle,
            rev.headline,
            rev.body,
            rev.reviewerName,
            rev.mediaType,
            (rev.pros || []).join(' '),
            (rev.cons || []).join(' ')
          ],
          ui.searchQuery
        );
      });

      return list.slice().sort(function (a, b) {
        if (ui.sortBy === 'highest') {
          return Number(b.rating) - Number(a.rating) || Number(b.helpfulCount) - Number(a.helpfulCount);
        }
        if (ui.sortBy === 'helpful') {
          return Number(b.helpfulCount) - Number(a.helpfulCount);
        }
        return String(b.createdAt).localeCompare(String(a.createdAt));
      });
    }

    function getReviewStats(reviewsList) {
      var target = reviewsList || persisted.reviews;
      var total = target.length;
      var sum = 0;
      var distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      var criticCount = 0;
      var audienceCount = 0;

      target.forEach(function (r) {
        var val = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
        sum += Number(r.rating) || 0;
        distribution[val] += 1;
        if (r.reviewerType === 'Critic') criticCount += 1;
        else audienceCount += 1;
      });

      return {
        total: total,
        average: total ? (sum / total).toFixed(1) : '0.0',
        distribution: distribution,
        criticCount: criticCount,
        audienceCount: audienceCount
      };
    }

    return {
      getState: function () {
        return {
          persisted: persisted,
          ui: ui
        };
      },
      getFilteredBlogs: getFilteredBlogs,
      getFilteredReviews: getFilteredReviews,
      getReviewStats: getReviewStats,
      getBlogById: function (id) {
        return persisted.blogs.find(function (b) {
          return b.id === id;
        }) || null;
      },
      isBookmarked: function (blogId) {
        return persisted.bookmarkedBlogIds.indexOf(blogId) !== -1;
      },
      isHelpfulVoted: function (reviewId) {
        return persisted.helpfulReviewIds.indexOf(reviewId) !== -1;
      },
      isSpoilerRevealed: function (reviewId) {
        return Boolean(ui.revealedSpoilerIds[reviewId]);
      },
      setUi: function (patch) {
        Object.keys(patch).forEach(function (k) {
          ui[k] = patch[k];
        });
      },
      toggleBookmark: function (blogId) {
        var idx = persisted.bookmarkedBlogIds.indexOf(blogId);
        if (idx === -1) persisted.bookmarkedBlogIds.push(blogId);
        else persisted.bookmarkedBlogIds.splice(idx, 1);
        persist();
      },
      toggleHelpful: function (reviewId) {
        var review = persisted.reviews.find(function (r) {
          return r.id === reviewId;
        });
        if (!review) return;
        var idx = persisted.helpfulReviewIds.indexOf(reviewId);
        if (idx === -1) {
          persisted.helpfulReviewIds.push(reviewId);
          review.helpfulCount = Number(review.helpfulCount || 0) + 1;
        } else {
          persisted.helpfulReviewIds.splice(idx, 1);
          review.helpfulCount = Math.max(0, Number(review.helpfulCount || 0) - 1);
        }
        persist();
      },
      revealSpoiler: function (reviewId) {
        ui.revealedSpoilerIds[reviewId] = true;
      },
      addReview: function (payload) {
        var newReview = {
          id: createId('rev'),
          mediaTitle: String(payload.mediaTitle || '').trim(),
          mediaType: payload.mediaType === 'TV Shows' ? 'TV Shows' : 'Movies',
          releaseYear: Number(payload.releaseYear) || new Date().getFullYear(),
          rating: Math.min(5, Math.max(1, Number(payload.rating) || 5)),
          headline: String(payload.headline || '').trim(),
          body: String(payload.body || '').trim(),
          pros: payload.pros || [],
          cons: payload.cons || [],
          reviewerName: String(payload.reviewerName || 'Guest Viewer').trim() || 'Guest Viewer',
          reviewerType: payload.reviewerType === 'Critic' ? 'Critic' : 'Audience',
          createdAt: todayIso(),
          helpfulCount: 0,
          containsSpoiler: Boolean(payload.containsSpoiler),
          isUserCreated: true
        };
        persisted.reviews.unshift(newReview);
        persist();
        return newReview;
      },
      deleteReview: function (reviewId) {
        persisted.reviews = persisted.reviews.filter(function (r) {
          return r.id !== reviewId;
        });
        persisted.helpfulReviewIds = persisted.helpfulReviewIds.filter(function (id) {
          return id !== reviewId;
        });
        persist();
      },
      addBlog: function (payload) {
        var paragraphs = String(payload.content || '')
          .split(/\n\s*\n/)
          .map(function (p) {
            return p.trim();
          })
          .filter(Boolean);

        var accents = ['crimson', 'amber', 'teal', 'violet'];
        var newBlog = {
          id: createId('blog'),
          title: String(payload.title || '').trim(),
          excerpt: String(payload.excerpt || '').trim(),
          content: paragraphs.length ? paragraphs : [String(payload.excerpt || '').trim()],
          category: payload.category === 'TV Shows' ? 'TV Shows' : 'Movies',
          subCategory: String(payload.subCategory || 'Feature').trim(),
          tags: payload.tags && payload.tags.length ? payload.tags : ['Cinema'],
          author: String(payload.author || 'Guest Writer').trim() || 'Guest Writer',
          authorRole: 'Contributor',
          publishedAt: todayIso(),
          readTime: String(payload.readTime || '4 min read').trim(),
          featured: false,
          accent: accents[persisted.blogs.length % accents.length],
          mediaMeta: {
            subject: String(payload.subject || payload.title || '').trim(),
            releaseYear: Number(payload.releaseYear) || new Date().getFullYear(),
            genre: payload.category === 'TV Shows' ? 'Series Feature' : 'Film Essay'
          },
          comments: [],
          isUserCreated: true
        };
        persisted.blogs.unshift(newBlog);
        persist();
        return newBlog;
      },
      deleteBlog: function (blogId) {
        persisted.blogs = persisted.blogs.filter(function (b) {
          return b.id !== blogId;
        });
        persisted.bookmarkedBlogIds = persisted.bookmarkedBlogIds.filter(function (id) {
          return id !== blogId;
        });
        if (ui.activeBlogId === blogId) {
          ui.activeBlogId = null;
          ui.activeModal = null;
        }
        persist();
      },
      addBlogComment: function (blogId, author, text) {
        var blog = persisted.blogs.find(function (b) {
          return b.id === blogId;
        });
        if (!blog) return null;
        var comment = {
          id: createId('c'),
          author: String(author || 'Reader').trim() || 'Reader',
          text: String(text || '').trim(),
          createdAt: todayIso()
        };
        if (!comment.text) return null;
        blog.comments = blog.comments || [];
        blog.comments.push(comment);
        persist();
        return comment;
      },
      resetAll: function () {
        persisted = buildDefaultPersisted();
        ui.revealedSpoilerIds = {};
        ui.activeBlogId = null;
        ui.activeModal = null;
        persist();
      }
    };
  }

  NS.createStore = createStore;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createStore: createStore };
  }
})(typeof window !== 'undefined' ? window : globalThis);
