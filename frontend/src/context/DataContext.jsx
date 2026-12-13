import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { blogsReviewsApi, catalogApi, watchlistApi } from '../services/api.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';

const DataContext = createContext(null);

const EMPTY_WATCHLIST = { watchlistIds: [], favouriteIds: [], watchedIds: [] };
const EMPTY_BLOGS_REVIEWS = {
  blogs: [],
  reviews: [],
  bookmarkedBlogIds: [],
  helpfulReviewIds: []
};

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

function normalizeWatchlist(entry) {
  const item = entry && typeof entry === 'object' ? entry : {};
  return {
    watchlistIds: uniqueStrings(item.watchlistIds),
    favouriteIds: uniqueStrings(item.favouriteIds),
    watchedIds: uniqueStrings(item.watchedIds)
  };
}

export function DataProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();

  const [catalog, setCatalog] = useState([]);
  const [watchlist, setWatchlist] = useState(EMPTY_WATCHLIST);
  const [blogsReviews, setBlogsReviews] = useState(EMPTY_BLOGS_REVIEWS);
  const [loading, setLoading] = useState(false);

  const loadAll = useCallback(async () => {
    if (!isAuthenticated) {
      setCatalog([]);
      setWatchlist(EMPTY_WATCHLIST);
      setBlogsReviews(EMPTY_BLOGS_REVIEWS);
      return;
    }
    setLoading(true);
    try {
      const [catRes, wlRes, brRes] = await Promise.all([
        catalogApi.list(),
        watchlistApi.get(),
        blogsReviewsApi.getState()
      ]);
      if (catRes && Array.isArray(catRes.items)) setCatalog(catRes.items);
      if (wlRes && wlRes.watchlist) setWatchlist(normalizeWatchlist(wlRes.watchlist));
      if (brRes && brRes.data) {
        setBlogsReviews({
          blogs: Array.isArray(brRes.data.blogs) ? brRes.data.blogs : [],
          reviews: Array.isArray(brRes.data.reviews) ? brRes.data.reviews : [],
          bookmarkedBlogIds: Array.isArray(brRes.data.bookmarkedBlogIds) ? brRes.data.bookmarkedBlogIds : [],
          helpfulReviewIds: Array.isArray(brRes.data.helpfulReviewIds) ? brRes.data.helpfulReviewIds : []
        });
      }
    } catch (err) {
      if (err && err.status !== 401) {
        showToast({ message: err.message || 'Failed to sync FunFusion library.', variant: 'error' });
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll, user?.id]);

  const getMovieById = useCallback(
    (id) => catalog.find((item) => item.id === id) || null,
    [catalog]
  );

  const watchlistCounts = useMemo(() => {
    const combined = uniqueStrings([
      ...watchlist.watchlistIds,
      ...watchlist.favouriteIds,
      ...watchlist.watchedIds
    ]);
    return {
      watchlist: watchlist.watchlistIds.length,
      favourites: watchlist.favouriteIds.length,
      watched: watchlist.watchedIds.length,
      totalUnique: combined.length
    };
  }, [watchlist]);

  const saveWatchlist = useCallback(
    async (nextRaw, prevSnapshot) => {
      const normalized = normalizeWatchlist(nextRaw);
      const previous = prevSnapshot || watchlist;
      setWatchlist(normalized);
      try {
        const res = await watchlistApi.save(normalized);
        if (res && res.watchlist) {
          setWatchlist(normalizeWatchlist(res.watchlist));
        }
        return true;
      } catch (err) {
        setWatchlist(previous);
        showToast({ message: err.message || 'Could not sync watchlist changes.', variant: 'error' });
        return false;
      }
    },
    [watchlist, showToast]
  );

  const toggleWatchlistKey = useCallback(
    (key, movieId) => {
      const id = String(movieId || '').trim();
      if (!id) return false;
      const previous = watchlist;
      const list = previous[key].slice();
      const idx = list.indexOf(id);
      let active = false;
      if (idx === -1) {
        list.push(id);
        active = true;
      } else {
        list.splice(idx, 1);
        active = false;
      }
      const next = { ...previous, [key]: list };
      saveWatchlist(next, previous);
      return active;
    },
    [watchlist, saveWatchlist]
  );

  const toggleWatchlist = useCallback((id) => toggleWatchlistKey('watchlistIds', id), [toggleWatchlistKey]);
  const toggleFavourite = useCallback((id) => toggleWatchlistKey('favouriteIds', id), [toggleWatchlistKey]);
  const toggleWatched = useCallback((id) => toggleWatchlistKey('watchedIds', id), [toggleWatchlistKey]);

  const removeFromAllLists = useCallback(
    (id) => {
      const target = String(id || '').trim();
      const previous = watchlist;
      const next = {
        watchlistIds: previous.watchlistIds.filter((x) => x !== target),
        favouriteIds: previous.favouriteIds.filter((x) => x !== target),
        watchedIds: previous.watchedIds.filter((x) => x !== target)
      };
      saveWatchlist(next, previous);
    },
    [watchlist, saveWatchlist]
  );

  const replaceWatchlist = useCallback(
    (nextState) => saveWatchlist(nextState, watchlist),
    [saveWatchlist, watchlist]
  );

  const clearWatchlist = useCallback(
    () => saveWatchlist(EMPTY_WATCHLIST, watchlist),
    [saveWatchlist, watchlist]
  );

  const refreshBlogsReviews = useCallback(async () => {
    const res = await blogsReviewsApi.getState();
    if (res && res.data) {
      setBlogsReviews({
        blogs: Array.isArray(res.data.blogs) ? res.data.blogs : [],
        reviews: Array.isArray(res.data.reviews) ? res.data.reviews : [],
        bookmarkedBlogIds: Array.isArray(res.data.bookmarkedBlogIds) ? res.data.bookmarkedBlogIds : [],
        helpfulReviewIds: Array.isArray(res.data.helpfulReviewIds) ? res.data.helpfulReviewIds : []
      });
    }
  }, []);

  const toggleBookmark = useCallback(
    async (blogId) => {
      const prev = blogsReviews;
      const exists = prev.bookmarkedBlogIds.includes(blogId);
      const optimistic = exists
        ? prev.bookmarkedBlogIds.filter((id) => id !== blogId)
        : [...prev.bookmarkedBlogIds, blogId];
      setBlogsReviews((curr) => ({ ...curr, bookmarkedBlogIds: optimistic }));
      try {
        const res = await blogsReviewsApi.toggleBookmark(blogId);
        if (res && Array.isArray(res.bookmarkedBlogIds)) {
          setBlogsReviews((curr) => ({ ...curr, bookmarkedBlogIds: res.bookmarkedBlogIds }));
        }
      } catch (err) {
        setBlogsReviews(prev);
        showToast({ message: err.message || 'Could not update bookmark.', variant: 'error' });
      }
    },
    [blogsReviews, showToast]
  );

  const toggleHelpful = useCallback(
    async (reviewId) => {
      const prev = blogsReviews;
      const exists = prev.helpfulReviewIds.includes(reviewId);
      const nextIds = exists
        ? prev.helpfulReviewIds.filter((id) => id !== reviewId)
        : [...prev.helpfulReviewIds, reviewId];
      const delta = exists ? -1 : 1;
      setBlogsReviews((curr) => ({
        ...curr,
        helpfulReviewIds: nextIds,
        reviews: curr.reviews.map((r) =>
          r.id === reviewId ? { ...r, helpfulCount: Math.max(0, (Number(r.helpfulCount) || 0) + delta) } : r
        )
      }));
      try {
        await blogsReviewsApi.toggleHelpful(reviewId);
        await refreshBlogsReviews();
      } catch (err) {
        setBlogsReviews(prev);
        showToast({ message: err.message || 'Could not update helpful vote.', variant: 'error' });
      }
    },
    [blogsReviews, refreshBlogsReviews, showToast]
  );

  const createBlog = useCallback(
    async (payload) => {
      const res = await blogsReviewsApi.createBlog(payload);
      await refreshBlogsReviews();
      showToast({ message: 'Blog article published.', variant: 'success' });
      return res.blog;
    },
    [refreshBlogsReviews, showToast]
  );

  const updateBlog = useCallback(
    async (id, payload) => {
      const res = await blogsReviewsApi.updateBlog(id, payload);
      await refreshBlogsReviews();
      showToast({ message: 'Blog article updated.', variant: 'success' });
      return res.blog;
    },
    [refreshBlogsReviews, showToast]
  );

  const deleteBlog = useCallback(
    async (id) => {
      await blogsReviewsApi.deleteBlog(id);
      await refreshBlogsReviews();
      showToast({ message: 'Blog article deleted.', variant: 'success' });
    },
    [refreshBlogsReviews, showToast]
  );

  const addBlogComment = useCallback(
    async (blogId, payload) => {
      const res = await blogsReviewsApi.addComment(blogId, payload);
      await refreshBlogsReviews();
      return res.comment;
    },
    [refreshBlogsReviews]
  );

  const deleteBlogComment = useCallback(
    async (blogId, commentId) => {
      await blogsReviewsApi.deleteComment(blogId, commentId);
      await refreshBlogsReviews();
      showToast({ message: 'Comment deleted.', variant: 'success' });
    },
    [refreshBlogsReviews, showToast]
  );

  const createReview = useCallback(
    async (payload) => {
      const res = await blogsReviewsApi.createReview(payload);
      await refreshBlogsReviews();
      showToast({ message: 'Review published.', variant: 'success' });
      return res.review;
    },
    [refreshBlogsReviews, showToast]
  );

  const updateReview = useCallback(
    async (id, payload) => {
      const res = await blogsReviewsApi.updateReview(id, payload);
      await refreshBlogsReviews();
      showToast({ message: 'Review updated.', variant: 'success' });
      return res.review;
    },
    [refreshBlogsReviews, showToast]
  );

  const deleteReview = useCallback(
    async (id) => {
      await blogsReviewsApi.deleteReview(id);
      await refreshBlogsReviews();
      showToast({ message: 'Review deleted.', variant: 'success' });
    },
    [refreshBlogsReviews, showToast]
  );

  const resetBlogsReviewsDemo = useCallback(async () => {
    const res = await blogsReviewsApi.resetDemo();
    if (res && res.data) {
      setBlogsReviews({
        blogs: Array.isArray(res.data.blogs) ? res.data.blogs : [],
        reviews: Array.isArray(res.data.reviews) ? res.data.reviews : [],
        bookmarkedBlogIds: Array.isArray(res.data.bookmarkedBlogIds) ? res.data.bookmarkedBlogIds : [],
        helpfulReviewIds: Array.isArray(res.data.helpfulReviewIds) ? res.data.helpfulReviewIds : []
      });
    }
    showToast({ message: 'Demo data restored.', variant: 'success' });
  }, [showToast]);

  const value = useMemo(
    () => ({
      catalog,
      watchlist,
      watchlistCounts,
      blogsReviews,
      loading,
      reloadAll: loadAll,
      getMovieById,
      isInWatchlist: (id) => watchlist.watchlistIds.includes(id),
      isFavourite: (id) => watchlist.favouriteIds.includes(id),
      isWatched: (id) => watchlist.watchedIds.includes(id),
      toggleWatchlist,
      toggleFavourite,
      toggleWatched,
      removeFromAllLists,
      replaceWatchlist,
      clearWatchlist,
      isBookmarked: (blogId) => blogsReviews.bookmarkedBlogIds.includes(blogId),
      isHelpfulVoted: (reviewId) => blogsReviews.helpfulReviewIds.includes(reviewId),
      toggleBookmark,
      toggleHelpful,
      createBlog,
      updateBlog,
      deleteBlog,
      addBlogComment,
      deleteBlogComment,
      createReview,
      updateReview,
      deleteReview,
      resetBlogsReviewsDemo
    }),
    [
      catalog,
      watchlist,
      watchlistCounts,
      blogsReviews,
      loading,
      loadAll,
      getMovieById,
      toggleWatchlist,
      toggleFavourite,
      toggleWatched,
      removeFromAllLists,
      replaceWatchlist,
      clearWatchlist,
      toggleBookmark,
      toggleHelpful,
      createBlog,
      updateBlog,
      deleteBlog,
      addBlogComment,
      deleteBlogComment,
      createReview,
      updateReview,
      deleteReview,
      resetBlogsReviewsDemo
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
