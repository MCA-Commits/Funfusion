export async function apiRequest(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = { ...(options.headers || {}) };
  let body = options.body;

  if (method !== 'GET' && method !== 'HEAD' && method !== 'DELETE') {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body !== undefined ? body : {});
  } else if (method === 'DELETE' && body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers,
    body
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const retryNote =
      res.status === 429 &&
      data.retryAfterSeconds &&
      (!data.error || !String(data.error).includes(String(data.retryAfterSeconds)))
        ? ` (Wait ${data.retryAfterSeconds}s)`
        : '';
    const err = new Error((data.error || `Request failed (${res.status}).`) + retryNote);
    err.status = res.status;
    err.code = data.code;
    err.retryAfterSeconds = data.retryAfterSeconds;
    throw err;
  }

  return data;
}
