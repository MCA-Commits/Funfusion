import React, { useState } from 'react';
import { sanitizeImageUrl } from '../services/catalogService';

function MotifSvg({ motif, accent }) {
  const c = accent || '#f20c18';

  switch (motif) {
    case 'saturn':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <circle cx="60" cy="56" r="24" fill={c} fillOpacity="0.24" stroke={c} strokeWidth="2" />
          <ellipse
            cx="60"
            cy="56"
            rx="48"
            ry="13"
            transform="rotate(-18 60 56)"
            fill="none"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="2"
          />
          <circle cx="94" cy="24" r="2" fill="#fff" />
          <circle cx="24" cy="30" r="1.5" fill="#fff" />
        </svg>
      );
    case 'crosshair':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <circle cx="60" cy="60" r="32" fill="none" stroke={c} strokeWidth="2" strokeOpacity="0.7" />
          <circle cx="60" cy="60" r="16" fill={c} fillOpacity="0.18" stroke="#fff" strokeWidth="1.5" />
          <path d="M60 16v18M60 86v18M16 60h18M86 60h18" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />
        </svg>
      );
    case 'horizon':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <circle cx="60" cy="52" r="26" fill={c} fillOpacity="0.35" />
          <path d="M12 68h96M20 78h80M28 88h64M38 98h44" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
        </svg>
      );
    case 'corridor':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <rect x="24" y="20" width="72" height="80" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
          <rect x="38" y="32" width="44" height="56" fill="none" stroke={c} strokeWidth="2" />
          <rect x="49" y="44" width="22" height="32" fill={c} fillOpacity="0.26" />
        </svg>
      );
    case 'matrix':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <path d="M30 22v76M48 16v88M66 28v64M84 18v84" stroke={c} strokeWidth="2.5" strokeDasharray="6 5" strokeOpacity="0.7" />
          <rect x="36" y="42" width="48" height="36" rx="6" fill="rgba(11,14,20,0.6)" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <path d="M24 80 32 42l28 18 28-18 8 38H24Z" fill={c} fillOpacity="0.26" stroke={c} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="60" cy="30" r="4" fill="#fff" />
          <path d="M26 88h68" stroke="rgba(255,255,255,0.6)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'flame':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <path
            d="M62 20c14 18 26 30 26 48a28 28 0 1 1-56 0c0-14 8-24 16-32 2 10 8 14 12 14-2-10 0-20 2-30Z"
            fill={c}
            fillOpacity="0.28"
            stroke={c}
            strokeWidth="2"
          />
        </svg>
      );
    case 'noir':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <path d="M22 26h76M22 42h76M22 58h76M22 74h76M22 90h76" stroke="rgba(255,255,255,0.28)" strokeWidth="2.5" />
          <circle cx="76" cy="48" r="18" fill={c} fillOpacity="0.28" />
        </svg>
      );
    case 'spotlight':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <polygon points="60,18 24,96 96,96" fill={c} fillOpacity="0.22" />
          <circle cx="60" cy="76" r="18" fill="none" stroke={c} strokeWidth="2" />
        </svg>
      );
    case 'pillar':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <rect x="28" y="28" width="14" height="64" rx="2" fill={c} fillOpacity="0.28" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          <rect x="53" y="20" width="14" height="72" rx="2" fill={c} fillOpacity="0.4" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          <rect x="78" y="34" width="14" height="58" rx="2" fill={c} fillOpacity="0.28" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
        </svg>
      );
    case 'chevron':
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <path d="M26 78 60 32l34 46M36 90l24-32 24 32" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" className="ff-poster-svg" aria-hidden="true">
          <circle cx="60" cy="58" r="30" fill={c} fillOpacity="0.22" />
          <polygon points="50,42 80,58 50,74" fill="rgba(255,255,255,0.85)" />
        </svg>
      );
  }
}

export default function PosterVisual({ item }) {
  const [imgFailed, setImgFailed] = useState(false);
  const p = (item && item.palette) || { from: '#121723', via: '#1e293b', accent: '#f20c18' };
  const posterUrl = sanitizeImageUrl(item && item.posterUrl);
  const bgStyle = {
    background: `radial-gradient(circle at 80% 18%, ${p.accent}40 0%, transparent 55%), linear-gradient(155deg, ${p.from} 0%, ${p.via} 100%)`
  };

  return (
    <div className="ff-poster-art" style={bgStyle}>
      <MotifSvg motif={item && item.motif} accent={p.accent} />
      {posterUrl && !imgFailed && (
        <>
          <img
            className="ff-poster-img"
            src={posterUrl}
            alt={`${item.title} official poster`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
          <span className="ff-poster-scrim" aria-hidden="true" />
        </>
      )}
      <div className="ff-poster-title-overlay">
        <span className="ff-poster-year">
          {item.year} · {item.genre}
          {item.language ? ` · ${item.language}` : ''}
        </span>
        <span className="ff-poster-wordmark">{item.title}</span>
      </div>
    </div>
  );
}
