import React from 'react';
import { Link } from 'react-router-dom';
import { BrandMarkSvg } from './Navbar';

export default function Footer() {
  return (
    <div id="ff-footer-root">
      <footer className="ff-footer">
        <div className="ff-footer-inner">
          <div className="ff-footer-brand">
            <span className="ff-footer-title">
              <span className="ff-footer-mark" aria-hidden="true">
                <BrandMarkSvg prefix="ff-foot" includeRing={false} />
              </span>
              Fun<span className="ff-brand-accent">Fusion</span>
            </span>
            <span className="ff-footer-copy">
              Curated Movies, TV Series, Editorial Essays &amp; Personal Watchlists.
            </span>
          </div>
          <nav className="ff-footer-links" aria-label="Footer navigation">
            <Link to="/home">Home</Link>
            <Link to="/movies">Movies</Link>
            <Link to="/watchlist">Watchlist</Link>
            <Link to="/favourites">Favourites</Link>
            <Link to="/blog">Blog</Link>
            <Link to="/reviews">Reviews</Link>
            <Link to="/profile">Profile</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
