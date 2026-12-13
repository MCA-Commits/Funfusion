import { BLOGS_REVIEWS_SEED } from '../data/blogsReviewsSeed';
import { apiRequest } from './apiClient';
import { getScopedStorageKey } from './authService';

const BASE_BLOGS_KEY = 'entertainment_blogs_reviews_v1';

function cloneSeed() {
  return JSON.parse(JSON.stringify(BLOGS_REVIEWS_SEED));
}

export function readLocalBlogsReviews(session) {
  const fallback = {
    ...cloneSeed(),
    bookmarkedBlogIds: [],
    helpfulReviewIds: []
  };
  try {
    const raw = window.localStorage.getItem(getScopedStorageKey(BASE_BLOGS_KEY, session));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.blogs) && Array.isArray(parsed.reviews)) {
      return {
        blogs: parsed.blogs,
        reviews: parsed.reviews,
        bookmarkedBlogIds: Array.isArray(parsed.bookmarkedBlogIds) ? parsed.bookmarkedBlogIds : [],
        helpfulReviewIds: Array.isArray(parsed.helpfulReviewIds) ? parsed.helpfulReviewIds : []
      };
    }
  } catch {
    // Ignore corrupt JSON.
  }
  return fallback;
}

export function writeLocalBlogsReviews(data, session) {
  try {
    window.localStorage.setItem(getScopedStorageKey(BASE_BLOGS_KEY, session), JSON.stringify(data));
  } catch {
    // Ignore quota errors.
  }
}

export async function fetchBlogsReviews(session) {
  const res = await apiRequest('/api/blogs-reviews', { method: 'GET' });
  if (res && res.ok && res.data) {
    writeLocalBlogsReviews(res.data, session);
    return res.data;
  }
  return readLocalBlogsReviews(session);
}

export async function createBlog(payload) {
  return apiRequest('/api/blogs-reviews/blogs', { method: 'POST', body: payload });
}

export async function updateBlog(blogId, payload) {
  return apiRequest(`/api/blogs-reviews/blogs/${encodeURIComponent(blogId)}`, {
    method: 'PATCH',
    body: payload
  });
}

export async function deleteBlog(blogId) {
  return apiRequest(`/api/blogs-reviews/blogs/${encodeURIComponent(blogId)}`, { method: 'DELETE' });
}

export async function toggleBlogBookmark(blogId) {
  return apiRequest(`/api/blogs-reviews/blogs/${encodeURIComponent(blogId)}/bookmark`, {
    method: 'POST',
    body: {}
  });
}

export async function addBlogComment(blogId, payload) {
  return apiRequest(`/api/blogs-reviews/blogs/${encodeURIComponent(blogId)}/comments`, {
    method: 'POST',
    body: payload
  });
}

export async function deleteBlogComment(blogId, commentId) {
  return apiRequest(
    `/api/blogs-reviews/blogs/${encodeURIComponent(blogId)}/comments/${encodeURIComponent(commentId)}`,
    { method: 'DELETE' }
  );
}

export async function createReview(payload) {
  return apiRequest('/api/blogs-reviews/reviews', { method: 'POST', body: payload });
}

export async function updateReview(reviewId, payload) {
  return apiRequest(`/api/blogs-reviews/reviews/${encodeURIComponent(reviewId)}`, {
    method: 'PATCH',
    body: payload
  });
}

export async function deleteReview(reviewId) {
  return apiRequest(`/api/blogs-reviews/reviews/${encodeURIComponent(reviewId)}`, { method: 'DELETE' });
}

export async function toggleReviewHelpful(reviewId) {
  return apiRequest(`/api/blogs-reviews/reviews/${encodeURIComponent(reviewId)}/helpful`, {
    method: 'POST',
    body: {}
  });
}

export async function resetBlogsReviewsDemo() {
  return apiRequest('/api/blogs-reviews/reset', { method: 'POST', body: {} });
}
