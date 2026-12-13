'use strict';

/**
 * SQLite-backed fixed-window rate limiter with optional temporary lockout blocks.
 */
function createRateLimiter(db, options) {
  const opts = options || {};
  const rules = Object.assign(
    {
      login: { maxAttempts: 5, windowMs: 15 * 60 * 1000, blockMs: 15 * 60 * 1000 },
      loginIp: { maxAttempts: 20, windowMs: 15 * 60 * 1000, blockMs: 15 * 60 * 1000 },
      loginAcct: { maxAttempts: 10, windowMs: 15 * 60 * 1000, blockMs: 15 * 60 * 1000 },
      forgotPassword: { maxAttempts: 5, windowMs: 15 * 60 * 1000, blockMs: 15 * 60 * 1000 },
      resetPassword: { maxAttempts: 5, windowMs: 15 * 60 * 1000, blockMs: 15 * 60 * 1000 },
      register: { maxAttempts: 10, windowMs: 15 * 60 * 1000, blockMs: 15 * 60 * 1000 }
    },
    opts.rules || {}
  );

  const selectStmt = db.prepare(
    'SELECT count, window_start, blocked_until FROM rate_limits WHERE bucket_key = ?'
  );
  const upsertStmt = db.prepare(`
    INSERT INTO rate_limits (bucket_key, count, window_start, blocked_until)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(bucket_key) DO UPDATE SET
      count = excluded.count,
      window_start = excluded.window_start,
      blocked_until = excluded.blocked_until
  `);
  const deleteStmt = db.prepare('DELETE FROM rate_limits WHERE bucket_key = ?');

  function getRule(ruleName) {
    return rules[ruleName] || { maxAttempts: 10, windowMs: 15 * 60 * 1000, blockMs: 15 * 60 * 1000 };
  }

  function makeBucketKey(ruleName, identifier) {
    return `${String(ruleName)}:${String(identifier || 'global').toLowerCase()}`;
  }

  /**
   * Check whether a bucket is currently blocked without consuming an attempt.
   */
  function check(ruleName, identifier, nowMs) {
    const now = nowMs || Date.now();
    const rule = getRule(ruleName);
    const key = makeBucketKey(ruleName, identifier);
    const row = selectStmt.get(key);
    if (!row) {
      return { allowed: true, remaining: rule.maxAttempts, retryAfterSeconds: 0 };
    }

    if (Number(row.blocked_until) > now) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((Number(row.blocked_until) - now) / 1000))
      };
    }

    if (now - Number(row.window_start) >= rule.windowMs) {
      deleteStmt.run(key);
      return { allowed: true, remaining: rule.maxAttempts, retryAfterSeconds: 0 };
    }

    const used = Number(row.count) || 0;
    if (used >= rule.maxAttempts) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((Number(row.window_start) + rule.windowMs - now) / 1000)
      );
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    return {
      allowed: true,
      remaining: Math.max(0, rule.maxAttempts - used),
      retryAfterSeconds: 0
    };
  }

  /**
   * Record one attempt against a rate-limit bucket and return updated status.
   */
  function consume(ruleName, identifier, nowMs) {
    const now = nowMs || Date.now();
    const rule = getRule(ruleName);
    const key = makeBucketKey(ruleName, identifier);
    const row = selectStmt.get(key);

    if (row && Number(row.blocked_until) > now) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((Number(row.blocked_until) - now) / 1000))
      };
    }

    let count = 1;
    let windowStart = now;
    let blockedUntil = 0;

    if (row && now - Number(row.window_start) < rule.windowMs) {
      count = (Number(row.count) || 0) + 1;
      windowStart = Number(row.window_start);
    }

    if (count > rule.maxAttempts) {
      blockedUntil = now + rule.blockMs;
      upsertStmt.run(key, count, windowStart, blockedUntil);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(rule.blockMs / 1000))
      };
    }

    upsertStmt.run(key, count, windowStart, blockedUntil);
    return {
      allowed: true,
      remaining: Math.max(0, rule.maxAttempts - count),
      retryAfterSeconds: 0
    };
  }

  /**
   * Clear a rate-limit bucket (e.g., after successful login or reset).
   */
  function reset(ruleName, identifier) {
    deleteStmt.run(makeBucketKey(ruleName, identifier));
  }

  return {
    check,
    consume,
    reset
  };
}

module.exports = {
  createRateLimiter
};
