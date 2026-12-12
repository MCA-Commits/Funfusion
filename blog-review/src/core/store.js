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

  function getStorage() {
    try {
      if (global && global.localStorage) return global.localStorage;
      if (global && global.window && global.window.localStorage) return global.window.localStorage;
      if (typeof globalThis !== 'undefined' && globalThis.window && globalThis.window.localStorage) {
        return globalThis.window.localStorage;
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  function safeReadStorage(key) {
    try {
      var storage = getStorage();
      if (!storage) return null;
      var raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      var storage = getStorage();
      if (!storage) return;
      storage.setItem(key, JSON.stringify(value));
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
        helpfulReviewIds: [],
        likedBlogIds: []
      };
    }

    var saved = safeReadStorage(storageKey);
    var defaults = buildDefaultPersisted();
    var persisted =
      saved && Array.isArray(saved.blogs) && Array.isArray(saved.reviews)
        ? {
            blogs: saved.blogs,
            reviews: saved.reviews,
            bookmarkedBlogIds: Array.isArray(saved.bookmarkedBlogIds) ? saved.bookmarkedBlogIds : [],
            helpfulReviewIds: Array.isArray(saved.helpfulReviewIds) ? saved.helpfulReviewIds : [],
            likedBlogIds: Array.isArray(saved.likedBlogIds) ? saved.likedBlogIds : []
          }
        : defaults;

    var ui = {
      activeTab: opts.defaultTab || 'all', // 'all' | 'blogs' | 'reviews' | 'saved'
      categoryFilter: 'All', // 'All' | 'Movies' | 'TV Shows'
      subCategoryFilter: 'All', // 'All' | 'Deep Dive' | 'Analysis' | 'Feature' | 'News & Features'
      tagFilter: 'All', // 'All' | <tag>
      ratingFilter: 'All', // 'All' | '5' | '4' | '3' | '2' | '1'
      reviewerTypeFilter: 'All', // 'All' | 'Critic' | 'Audience'
      spoilerFreeOnly: false,
      sortBy: 'latest', // 'latest' | 'highest' | 'helpful' | 'discussed' | 'popular'
      searchQuery: typeof opts.initialSearch === 'string' ? opts.initialSearch : '',
      revealedSpoilerIds: {},
      activeBlogId: opts.initialBlogId || null,
      editingBlogId: null,
      editingReviewId: null,
      activeModal: opts.initialBlogId ? 'read-blog' : null // null | 'write-review' | 'write-blog' | 'read-blog'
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
      var activeTag = String(ui.tagFilter || 'All').toLowerCase();
      var list = persisted.blogs.filter(function (blog) {
        if (ui.activeTab === 'saved' && persisted.bookmarkedBlogIds.indexOf(blog.id) === -1) {
          return false;
        }
        if (ui.categoryFilter !== 'All' && blog.category !== ui.categoryFilter) {
          return false;
        }
        if (ui.subCategoryFilter !== 'All' && blog.subCategory !== ui.subCategoryFilter) {
          return false;
        }
        if (activeTag !== 'all') {
          var hasTag = (blog.tags || []).some(function (t) {
            return String(t || '').toLowerCase() === activeTag;
          });
          if (!hasTag) return false;
        }
        return matchesSearch(
          [
            blog.title,
            blog.excerpt,
            (blog.content || []).join(' '),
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
          var diff = (b.comments ? b.comments.length : 0) - (a.comments ? a.comments.length : 0);
          if (diff !== 0) return diff;
        }
        if (ui.sortBy === 'popular') {
          var likeDiff = Number(b.likeCount || 0) - Number(a.likeCount || 0);
          if (likeDiff !== 0) return likeDiff;
          var commentDiff = (b.comments ? b.comments.length : 0) - (a.comments ? a.comments.length : 0);
          if (commentDiff !== 0) return commentDiff;
        }
        return String(b.publishedAt).localeCompare(String(a.publishedAt));
      });
    }

    function getScopedReviewsForStats() {
      return persisted.reviews.filter(function (rev) {
        if (ui.categoryFilter !== 'All' && rev.mediaType !== ui.categoryFilter) {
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
    }

    function getFilteredReviews() {
      var list = getScopedReviewsForStats().filter(function (rev) {
        if (ui.ratingFilter !== 'All' && Number(rev.rating) !== Number(ui.ratingFilter)) {
          return false;
        }
        if (ui.reviewerTypeFilter !== 'All' && rev.reviewerType !== ui.reviewerTypeFilter) {
          return false;
        }
        if (ui.spoilerFreeOnly && rev.containsSpoiler) {
          return false;
        }
        return true;
      });

      return list.slice().sort(function (a, b) {
        if (ui.sortBy === 'highest') {
          return (
            Number(b.rating) - Number(a.rating) ||
            Number(b.helpfulCount) - Number(a.helpfulCount) ||
            String(b.createdAt).localeCompare(String(a.createdAt))
          );
        }
        if (ui.sortBy === 'helpful' || ui.sortBy === 'popular') {
          return (
            Number(b.helpfulCount) - Number(a.helpfulCount) ||
            String(b.createdAt).localeCompare(String(a.createdAt))
          );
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
      var criticSum = 0;
      var audienceSum = 0;
      var spoilerCount = 0;

      target.forEach(function (r) {
        var ratingNum = Number(r.rating) || 0;
        var val = Math.min(5, Math.max(1, Math.round(ratingNum)));
        sum += ratingNum;
        distribution[val] += 1;
        if (r.containsSpoiler) spoilerCount += 1;
        if (r.reviewerType === 'Critic') {
          criticCount += 1;
          criticSum += ratingNum;
        } else {
          audienceCount += 1;
          audienceSum += ratingNum;
        }
      });

      return {
        total: total,
        average: total ? (sum / total).toFixed(1) : '0.0',
        distribution: distribution,
        criticCount: criticCount,
        audienceCount: audienceCount,
        criticAverage: criticCount ? (criticSum / criticCount).toFixed(1) : null,
        audienceAverage: audienceCount ? (audienceSum / audienceCount).toFixed(1) : null,
        spoilerCount: spoilerCount
      };
    }

    function getAllTags() {
      var seen = {};
      var tags = [];
      persisted.blogs.forEach(function (blog) {
        (blog.tags || []).forEach(function (tag) {
          var clean = String(tag || '').trim();
          if (!clean) return;
          var key = clean.toLowerCase();
          if (!seen[key]) {
            seen[key] = true;
            tags.push(clean);
          }
        });
      });
      return tags;
    }

    function getRelatedForBlog(blogId) {
      var target = persisted.blogs.find(function (b) {
        return b.id === blogId;
      });
      if (!target) return { blogs: [], reviews: [] };

      var subject = String((target.mediaMeta && target.mediaMeta.subject) || '').toLowerCase();
      var targetTags = (target.tags || []).map(function (t) {
        return String(t || '').toLowerCase();
      });

      var relatedBlogs = persisted.blogs
        .filter(function (b) {
          return b.id !== blogId;
        })
        .map(function (b) {
          var score = 0;
          if (b.category === target.category) score += 2;
          (b.tags || []).forEach(function (t) {
            if (targetTags.indexOf(String(t || '').toLowerCase()) !== -1) score += 3;
          });
          return { blog: b, score: score };
        })
        .filter(function (entry) {
          return entry.score > 0;
        })
        .sort(function (a, b) {
          return b.score - a.score;
        })
        .slice(0, 2)
        .map(function (entry) {
          return entry.blog;
        });

      var relatedReviews = persisted.reviews
        .map(function (r) {
          var score = 0;
          var mediaLower = String(r.mediaTitle || '').toLowerCase();
          if (subject && mediaLower && (subject.indexOf(mediaLower) !== -1 || mediaLower.indexOf(subject) !== -1)) {
            score += 5;
          }
          if (r.mediaType === target.category) score += 1;
          return { review: r, score: score };
        })
        .filter(function (entry) {
          return entry.score > 1;
        })
        .sort(function (a, b) {
          return b.score - a.score || Number(b.review.rating) - Number(a.review.rating);
        })
        .slice(0, 2)
        .map(function (entry) {
          return entry.review;
        });

      return { blogs: relatedBlogs, reviews: relatedReviews };
    }

    return {
      getState: function () {
        return {
          persisted: persisted,
          ui: ui
        };
      },
      getFilteredBlogs: getFilteredBlogs,
      getScopedReviewsForStats: getScopedReviewsForStats,
      getFilteredReviews: getFilteredReviews,
      getReviewStats: getReviewStats,
      getAllTags: getAllTags,
      getRelatedForBlog: getRelatedForBlog,
      getBlogById: function (id) {
        return persisted.blogs.find(function (b) {
          return b.id === id;
        }) || null;
      },
      getReviewById: function (id) {
        return persisted.reviews.find(function (r) {
          return r.id === id;
        }) || null;
      },
      isBookmarked: function (blogId) {
        return persisted.bookmarkedBlogIds.indexOf(blogId) !== -1;
      },
      isBlogLiked: function (blogId) {
        return persisted.likedBlogIds.indexOf(blogId) !== -1;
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
      toggleBlogLike: function (blogId) {
        var blog = persisted.blogs.find(function (b) {
          return b.id === blogId;
        });
        if (!blog) return;
        var idx = persisted.likedBlogIds.indexOf(blogId);
        if (idx === -1) {
          persisted.likedBlogIds.push(blogId);
          blog.likeCount = Number(blog.likeCount || 0) + 1;
        } else {
          persisted.likedBlogIds.splice(idx, 1);
          blog.likeCount = Math.max(0, Number(blog.likeCount || 0) - 1);
        }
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
        var data = payload || {};
        var mediaTitle = String(data.mediaTitle || '').trim();
        var headline = String(data.headline || '').trim();
        var body = String(data.body || '').trim();
        if (!mediaTitle || !headline || !body) return null;

        var rawYear = Number(data.releaseYear) || new Date().getFullYear();
        var releaseYear = Math.min(2035, Math.max(1900, Math.round(rawYear)));

        var newReview = {
          id: createId('rev'),
          mediaTitle: mediaTitle,
          mediaType: data.mediaType === 'TV Shows' ? 'TV Shows' : 'Movies',
          releaseYear: releaseYear,
          rating: Math.min(5, Math.max(1, Number(data.rating) || 5)),
          headline: headline,
          body: body,
          pros: Array.isArray(data.pros) ? data.pros : [],
          cons: Array.isArray(data.cons) ? data.cons : [],
          reviewerName: String(data.reviewerName || 'Guest Viewer').trim() || 'Guest Viewer',
          reviewerType: data.reviewerType === 'Critic' ? 'Critic' : 'Audience',
          createdAt: todayIso(),
          helpfulCount: 0,
          containsSpoiler: Boolean(data.containsSpoiler),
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
        if (ui.editingReviewId === reviewId) {
          ui.editingReviewId = null;
          ui.activeModal = null;
        }
        persist();
      },
      updateReview: function (reviewId, payload) {
        var existing = persisted.reviews.find(function (r) {
          return r.id === reviewId;
        });
        if (!existing) return null;
        var data = payload || {};
        var mediaTitle = String(data.mediaTitle || '').trim();
        var headline = String(data.headline || '').trim();
        var body = String(data.body || '').trim();
        if (!mediaTitle || !headline || !body) return null;

        var rawYear = Number(data.releaseYear) || existing.releaseYear || new Date().getFullYear();
        var releaseYear = Math.min(2035, Math.max(1900, Math.round(rawYear)));

        existing.mediaTitle = mediaTitle;
        existing.mediaType = data.mediaType === 'TV Shows' ? 'TV Shows' : 'Movies';
        existing.releaseYear = releaseYear;
        existing.rating = Math.min(5, Math.max(1, Number(data.rating) || 5));
        existing.headline = headline;
        existing.body = body;
        existing.pros = Array.isArray(data.pros) ? data.pros : [];
        existing.cons = Array.isArray(data.cons) ? data.cons : [];
        existing.reviewerName = String(data.reviewerName || existing.reviewerName || 'Guest Viewer').trim() || 'Guest Viewer';
        existing.reviewerType = data.reviewerType === 'Critic' ? 'Critic' : 'Audience';
        existing.containsSpoiler = Boolean(data.containsSpoiler);
        existing.updatedAt = todayIso();
        persist();
        return existing;
      },
      addBlog: function (payload) {
        var data = payload || {};
        var title = String(data.title || '').trim();
        var excerpt = String(data.excerpt || '').trim();
        var rawContent = String(data.content || '').trim();
        if (!title || (!excerpt && !rawContent)) return null;

        var paragraphs = rawContent
          .split(/\n\s*\n/)
          .map(function (p) {
            return p.trim();
          })
          .filter(Boolean);

        var rawYear = Number(data.releaseYear) || new Date().getFullYear();
        var releaseYear = Math.min(2035, Math.max(1900, Math.round(rawYear)));

        var accents = ['crimson', 'amber', 'teal', 'violet'];
        var newBlog = {
          id: createId('blog'),
          title: title,
          excerpt: excerpt || paragraphs[0],
          content: paragraphs.length ? paragraphs : [excerpt],
          category: data.category === 'TV Shows' ? 'TV Shows' : 'Movies',
          subCategory: String(data.subCategory || 'Feature').trim(),
          tags: Array.isArray(data.tags) && data.tags.length ? data.tags : ['Cinema'],
          author: String(data.author || 'Guest Writer').trim() || 'Guest Writer',
          authorRole: 'Contributor',
          publishedAt: todayIso(),
          readTime: String(data.readTime || '4 min read').trim(),
          featured: false,
          accent: accents[persisted.blogs.length % accents.length],
          mediaMeta: {
            subject: String(data.subject || title).trim(),
            releaseYear: releaseYear,
            genre: data.category === 'TV Shows' ? 'Series Feature' : 'Film Essay'
          },
          likeCount: 0,
          comments: [],
          isUserCreated: true
        };
        persisted.blogs.unshift(newBlog);
        persist();
        return newBlog;
      },
      updateBlog: function (blogId, payload) {
        var existing = persisted.blogs.find(function (b) {
          return b.id === blogId;
        });
        if (!existing) return null;
        var data = payload || {};
        var title = String(data.title || '').trim();
        var excerpt = String(data.excerpt || '').trim();
        var rawContent = String(data.content || '').trim();
        if (!title || (!excerpt && !rawContent)) return null;

        var paragraphs = rawContent
          .split(/\n\s*\n/)
          .map(function (p) {
            return p.trim();
          })
          .filter(Boolean);

        var rawYear = Number(data.releaseYear) || (existing.mediaMeta && existing.mediaMeta.releaseYear) || new Date().getFullYear();
        var releaseYear = Math.min(2035, Math.max(1900, Math.round(rawYear)));

        existing.title = title;
        existing.excerpt = excerpt || paragraphs[0];
        existing.content = paragraphs.length ? paragraphs : [excerpt];
        existing.category = data.category === 'TV Shows' ? 'TV Shows' : 'Movies';
        existing.subCategory = String(data.subCategory || existing.subCategory || 'Feature').trim();
        existing.tags = Array.isArray(data.tags) && data.tags.length ? data.tags : ['Cinema'];
        existing.author = String(data.author || existing.author || 'Guest Writer').trim() || 'Guest Writer';
        existing.readTime = String(data.readTime || existing.readTime || '4 min read').trim();
        existing.mediaMeta = {
          subject: String(data.subject || title).trim(),
          releaseYear: releaseYear,
          genre: existing.category === 'TV Shows' ? 'Series Feature' : 'Film Essay'
        };
        existing.updatedAt = todayIso();
        persist();
        return existing;
      },
      deleteBlog: function (blogId) {
        persisted.blogs = persisted.blogs.filter(function (b) {
          return b.id !== blogId;
        });
        persisted.bookmarkedBlogIds = persisted.bookmarkedBlogIds.filter(function (id) {
          return id !== blogId;
        });
        persisted.likedBlogIds = persisted.likedBlogIds.filter(function (id) {
          return id !== blogId;
        });
        if (ui.activeBlogId === blogId) {
          ui.activeBlogId = null;
          ui.activeModal = null;
        }
        if (ui.editingBlogId === blogId) {
          ui.editingBlogId = null;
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
          createdAt: todayIso(),
          isUserCreated: true
        };
        if (!comment.text) return null;
        blog.comments = blog.comments || [];
        blog.comments.push(comment);
        persist();
        return comment;
      },
      deleteBlogComment: function (blogId, commentId) {
        var blog = persisted.blogs.find(function (b) {
          return b.id === blogId;
        });
        if (!blog || !Array.isArray(blog.comments)) return;
        blog.comments = blog.comments.filter(function (c) {
          return c.id !== commentId;
        });
        persist();
      },
      resetAll: function () {
        persisted = buildDefaultPersisted();
        ui.revealedSpoilerIds = {};
        ui.activeBlogId = null;
        ui.editingBlogId = null;
        ui.editingReviewId = null;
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
