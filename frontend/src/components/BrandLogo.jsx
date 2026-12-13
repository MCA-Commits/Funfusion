export function BrandSvg({ prefix = 'ff-nav', includeRing = true }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${prefix}-bg`} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff2e3a" />
          <stop offset="52%" stopColor="#f20c18" />
          <stop offset="100%" stopColor="#9e0712" />
        </linearGradient>
        <linearGradient id={`${prefix}-gold`} x1="34" y1="12" x2="52" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="58" height="58" rx="16" fill={`url(#${prefix}-bg)`} />
      {includeRing && (
        <>
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="15"
            stroke="#ffffff"
            strokeOpacity="0.22"
            strokeWidth="1.5"
          />
          <path
            d="M17 21.5A17.5 17.5 0 0 1 39.5 16.2M47 42.5A17.5 17.5 0 0 1 24.5 47.8"
            stroke="#ffffff"
            strokeOpacity="0.38"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      )}
      <path
        d="M23.5 19.8c0-1.9 2.08-3.07 3.7-2.08l19.9 12.2a2.44 2.44 0 0 1 0 4.16l-19.9 12.2c-1.62.99-3.7-.18-3.7-2.08V19.8Z"
        fill="#ffffff"
      />
      <path
        d="M47.5 12.5 49.2 16.8 53.5 18.5 49.2 20.2 47.5 24.5 45.8 20.2 41.5 18.5 45.8 16.8 47.5 12.5Z"
        fill={`url(#${prefix}-gold)`}
      />
    </svg>
  );
}
