const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

let onUnauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorizedHandler = typeof handler === 'function' ? handler : null;
}

async function request(path, options = {}) {
  const { method = 'GET', body, headers = {}, skipUnauthorizedHook = false } = options;
  const fetchOptions = {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { ...headers }
  };

  if (body !== undefined && method !== 'GET' && method !== 'HEAD') {
    fetchOptions.headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, fetchOptions);
  } catch {
    const err = new Error('Network error communicating with FunFusion server.');
    err.status = 0;
    throw err;
  }

  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && !skipUnauthorizedHook && onUnauthorizedHandler) {
    onUnauthorizedHandler({ expired: Boolean(data.expired) });
  }

  if (!res.ok || data.ok === false) {
    const retryNote =
      res.status === 429 &&
      data.retryAfterSeconds &&
      (!data.error || !String(data.error).includes(String(data.retryAfterSeconds)))
        ? ` (Wait ${data.retryAfterSeconds}s)`
        : '';
    const err = new Error((data.error || `Request failed (${res.status})`) + retryNote);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const authApi = {
  getSession: () => request('/api/auth/session', { skipUnauthorizedHook: true }),
  getProviders: () => request('/api/auth/providers', { skipUnauthorizedHook: true }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload, skipUnauthorizedHook: true }),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload, skipUnauthorizedHook: true }),
  logout: () => request('/api/auth/logout', { method: 'POST', body: {}, skipUnauthorizedHook: true }),
  forgotPassword: (payload) =>
    request('/api/auth/forgot-password', { method: 'POST', body: payload, skipUnauthorizedHook: true }),
  resetPassword: (payload) =>
    request('/api/auth/reset-password', { method: 'POST', body: payload, skipUnauthorizedHook: true })
};

export const catalogApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/catalog${suffix}`);
  },
  getById: (id) => request(`/api/catalog/${encodeURIComponent(id)}`),
  getVideos: (id) => request(`/api/catalog/${encodeURIComponent(id)}/videos`),
  sync: (id) => request(`/api/catalog/${encodeURIComponent(id)}/sync`, { method: 'POST', body: {} })
};

export const watchlistApi = {
  get: () => request('/api/watchlist'),
  save: (payload) => request('/api/watchlist', { method: 'PUT', body: payload })
};

export const blogsReviewsApi = {
  getState: () => request('/api/blogs-reviews'),
  resetDemo: () => request('/api/blogs-reviews/reset', { method: 'POST', body: {} }),
  createBlog: (payload) => request('/api/blogs-reviews/blogs', { method: 'POST', body: payload }),
  updateBlog: (id, payload) =>
    request(`/api/blogs-reviews/blogs/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteBlog: (id) =>
    request(`/api/blogs-reviews/blogs/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  toggleBookmark: (id) =>
    request(`/api/blogs-reviews/blogs/${encodeURIComponent(id)}/bookmark`, { method: 'POST', body: {} }),
  addComment: (blogId, payload) =>
    request(`/api/blogs-reviews/blogs/${encodeURIComponent(blogId)}/comments`, { method: 'POST', body: payload }),
  deleteComment: (blogId, commentId) =>
    request(
      `/api/blogs-reviews/blogs/${encodeURIComponent(blogId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'DELETE' }
    ),
  createReview: (payload) => request('/api/blogs-reviews/reviews', { method: 'POST', body: payload }),
  updateReview: (id, payload) =>
    request(`/api/blogs-reviews/reviews/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteReview: (id) =>
    request(`/api/blogs-reviews/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  toggleHelpful: (id) =>
    request(`/api/blogs-reviews/reviews/${encodeURIComponent(id)}/helpful`, { method: 'POST', body: {} })
};
