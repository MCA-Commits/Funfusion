export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function evaluatePasswordRules(pw) {
  const val = String(pw || '');
  return {
    length: val.length >= 8 && val.length <= 128,
    upper: /[A-Z]/.test(val),
    lower: /[a-z]/.test(val),
    number: /[0-9]/.test(val),
    special: /[^A-Za-z0-9\s]/.test(val)
  };
}

export function isPasswordValid(pw) {
  const rules = evaluatePasswordRules(pw);
  return rules.length && rules.upper && rules.lower && rules.number && rules.special;
}

export function sanitizeNextUrl(rawNext, fallbackUrl = '/home') {
  if (!rawNext) return fallbackUrl;
  const trimmed = String(rawNext).trim();
  if (!trimmed) return fallbackUrl;
  if (
    /^https?:/i.test(trimmed) ||
    /^javascript:/i.test(trimmed) ||
    /^data:/i.test(trimmed) ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\')
  ) {
    return fallbackUrl;
  }
  if (trimmed === '/login' || trimmed.startsWith('/login/') || trimmed.startsWith('/login?')) {
    return fallbackUrl;
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}
