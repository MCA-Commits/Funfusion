import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWatchlist } from '../context/WatchlistContext';

export function BrandMarkSvg({ prefix, includeRing = true }) {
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
          <rect x="4" y="4" width="56" height="56" rx="15" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.5" />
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

export default function Navbar() {
  const { user, displayName, logout } = useAuth();
  const { counts } = useWatchlist();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef(null);

  useEffect(() => {
    function handleDocClick(event) {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    document.addEventListener('click', handleDocClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleDocClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  async function handleSignOut() {
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div id="ff-navbar-root" ref={headerRef}>
      <a href="#main-content" className="ff-skip-link">
        Skip to main content
      </a>
      <header className="ff-navbar">
        <div className="ff-nav-inner">
          <Link to="/home" className="ff-brand" aria-label="FunFusion Home" onClick={() => setMenuOpen(false)}>
            <span className="ff-brand-mark" aria-hidden="true">
              <BrandMarkSvg prefix="ff-nav" includeRing />
            </span>
            <span>
              Fun<span className="ff-brand-accent">Fusion</span>
            </span>
          </Link>

          <button
            type="button"
            className="ff-nav-toggle ff-icon"
            aria-expanded={menuOpen ? 'true' : 'false'}
            aria-controls="ff-primary-menu"
            aria-label="Toggle navigation"
            onClick={() => setMenuOpen((prev) => !prev)}
          />

          <div className={`ff-nav-menu${menuOpen ? ' is-open' : ''}`} id="ff-primary-menu">
            <nav aria-label="Primary navigation">
              <ul className="ff-nav-links">
                <li>
                  <NavLink
                    to="/home"
                    className={({ isActive }) => `ff-nav-link ff-nav-link--home${isActive ? ' is-active' : ''}`}
                    onClick={() => setMenuOpen(false)}
                  >
                    Home
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/movies"
                    className={({ isActive }) => `ff-nav-link ff-nav-link--catalog${isActive ? ' is-active' : ''}`}
                    onClick={() => setMenuOpen(false)}
                  >
                    Movies
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/blog"
                    className={({ isActive }) => `ff-nav-link ff-nav-link--blogs${isActive ? ' is-active' : ''}`}
                    onClick={() => setMenuOpen(false)}
                  >
                    Blog
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/reviews"
                    className={({ isActive }) => `ff-nav-link ff-nav-link--reviews${isActive ? ' is-active' : ''}`}
                    onClick={() => setMenuOpen(false)}
                  >
                    Reviews
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/watchlist"
                    className={({ isActive }) => `ff-nav-link ff-nav-link--watchlist${isActive ? ' is-active' : ''}`}
                    onClick={() => setMenuOpen(false)}
                  >
                    <span>Watchlist</span>
                    <span className={`ff-nav-badge${counts.totalUnique > 0 ? ' has-items' : ''}`}>
                      {counts.totalUnique}
                    </span>
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/favourites"
                    className={({ isActive }) => `ff-nav-link ff-nav-link--favourites${isActive ? ' is-active' : ''}`}
                    onClick={() => setMenuOpen(false)}
                  >
                    <span>Favourites</span>
                    {counts.favourites > 0 && <span className="ff-nav-badge has-items">{counts.favourites}</span>}
                  </NavLink>
                </li>
              </ul>
            </nav>

            <div className="ff-nav-actions">
              {user ? (
                <>
                  <Link
                    to="/profile"
                    className="ff-user-chip"
                    title={`Profile (${user.provider || 'Email'})`}
                    onClick={() => setMenuOpen(false)}
                  >
                    <span className="ff-user-avatar" aria-hidden="true">
                      {displayName.charAt(0).toUpperCase()}
                    </span>
                    <span className="ff-user-name">{displayName}</span>
                  </Link>
                  <button
                    type="button"
                    className="ff-nav-btn ff-nav-btn--ghost ff-nav-btn--signout"
                    onClick={handleSignOut}
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <Link to="/login" className="ff-nav-btn ff-nav-btn--primary" onClick={() => setMenuOpen(false)}>
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>
    </div>
  );
}
