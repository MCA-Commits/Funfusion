import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useData } from '../context/DataContext.jsx';
import { BrandSvg } from './BrandLogo.jsx';

export function Navbar() {
  const { user, displayName, logout } = useAuth();
  const { watchlistCounts } = useData();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (navRef.current && !navRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    function handleEsc(event) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('click', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  async function handleSignOut() {
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div id="ff-navbar-root" ref={navRef}>
      <a href="#main-content" className="ff-skip-link">
        Skip to main content
      </a>
      <header className="ff-navbar">
        <div className="ff-nav-inner">
          <Link to="/home" className="ff-brand" aria-label="FunFusion Home" onClick={() => setMenuOpen(false)}>
            <span className="ff-brand-mark" aria-hidden="true">
              <BrandSvg prefix="ff-nav" includeRing={true} />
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
                    className={({ isActive }) =>
                      `ff-nav-link ff-nav-link--home${isActive ? ' is-active' : ''}`
                    }
                    onClick={() => setMenuOpen(false)}
                  >
                    Home
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/movies"
                    className={({ isActive }) =>
                      `ff-nav-link ff-nav-link--catalog${isActive ? ' is-active' : ''}`
                    }
                    onClick={() => setMenuOpen(false)}
                  >
                    Explore Catalog
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/blogs-reviews"
                    className={({ isActive }) =>
                      `ff-nav-link ff-nav-link--blogs${isActive ? ' is-active' : ''}`
                    }
                    onClick={() => setMenuOpen(false)}
                  >
                    Blogs &amp; Reviews
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/watchlist"
                    className={({ isActive }) =>
                      `ff-nav-link ff-nav-link--watchlist${isActive ? ' is-active' : ''}`
                    }
                    onClick={() => setMenuOpen(false)}
                  >
                    <span>Watchlist</span>
                    <span className={`ff-nav-badge${watchlistCounts.totalUnique > 0 ? ' has-items' : ''}`}>
                      {watchlistCounts.totalUnique}
                    </span>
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
                    style={{ textDecoration: 'none' }}
                    title={`Signed in via ${user.provider || 'Email'} — View Profile`}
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
