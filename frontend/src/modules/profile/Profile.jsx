import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useWatchlist } from '../../context/WatchlistContext';
import { fetchBlogsReviews, readLocalBlogsReviews } from '../../services/blogReviewService';

export default function Profile() {
  const { user, displayName, logout } = useAuth();
  const { state: wlState, counts } = useWatchlist();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [brData, setBrData] = useState(() => readLocalBlogsReviews(user));

  useEffect(() => {
    fetchBlogsReviews(user)
      .then((data) => {
        if (data) setBrData(data);
      })
      .catch(() => {});
  }, [user]);

  const userBlogsCount = (brData.blogs || []).filter((b) => b.isUserCreated).length;
  const userReviewsCount = (brData.reviews || []).filter((r) => r.isUserCreated).length;
  const bookmarksCount = (brData.bookmarkedBlogIds || []).length;

  function handleExportWatchlist() {
    const payload = {
      app: 'FunFusion',
      exportedAt: new Date().toISOString(),
      ...wlState
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'funfusion-watchlist.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast({ message: 'Exported watchlist to funfusion-watchlist.json', variant: 'success' });
  }

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <main className="hf-main" id="main-content">
      <section className="ff-profile-card" aria-label="Member Profile">
        <div className="ff-profile-header">
          <div className="ff-profile-identity">
            <span className="ff-profile-avatar" aria-hidden="true">
              {displayName.charAt(0).toUpperCase()}
            </span>
            <div>
              <span className="hf-eyebrow" style={{ marginBottom: '6px' }}>
                Authenticated Member
              </span>
              <h1 className="hf-section-title" style={{ margin: 0 }}>
                {displayName}
              </h1>
              <p className="hf-section-sub" style={{ marginTop: '4px' }}>
                {user?.email} · Signed in via {user?.provider || 'Email'}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" className="hf-btn hf-btn--secondary hf-btn--sm" onClick={handleExportWatchlist}>
              Export Watchlist JSON
            </button>
            <button type="button" className="hf-btn hf-btn--primary hf-btn--sm" onClick={handleSignOut}>
              Sign Out
            </button>
          </div>
        </div>

        <div className="hf-metrics" style={{ marginTop: '22px' }}>
          <div className="hf-metric">
            <span className="hf-metric-val">{counts.watchlist}</span>
            <span className="hf-metric-label">Watchlist Queue</span>
          </div>
          <div className="hf-metric">
            <span className="hf-metric-val">{counts.favourites}</span>
            <span className="hf-metric-label">Favourites</span>
          </div>
          <div className="hf-metric">
            <span className="hf-metric-val">{counts.watched}</span>
            <span className="hf-metric-label">Watched Titles</span>
          </div>
          <div className="hf-metric">
            <span className="hf-metric-val">{bookmarksCount + userBlogsCount + userReviewsCount}</span>
            <span className="hf-metric-label">Editorial Contributions &amp; Saves</span>
          </div>
        </div>
      </section>

      <section className="hf-section" style={{ marginTop: '28px' }}>
        <div className="hf-section-head">
          <div>
            <span className="hf-section-eyebrow">Quick Access</span>
            <h2 className="hf-section-title">Your Connected FunFusion Modules</h2>
          </div>
        </div>
        <div className="hf-modules-grid">
          <Link to="/watchlist" className="hf-module-card hf-module-card--teal">
            <span className="hf-module-icon ff-icon hf-module-icon--watchlist" aria-hidden="true" />
            <h3>Watchlist ({counts.watchlist})</h3>
            <p>Manage your saved screening queue and import/export backups.</p>
            <span className="hf-module-cta">Open Watchlist →</span>
          </Link>
          <Link to="/favourites" className="hf-module-card hf-module-card--gold">
            <span className="hf-module-icon ff-icon hf-module-icon--editorial" aria-hidden="true" />
            <h3>Favourites ({counts.favourites})</h3>
            <p>Jump straight to the films and series you starred as all-time favourites.</p>
            <span className="hf-module-cta">Open Favourites →</span>
          </Link>
          <Link to="/blog" className="hf-module-card">
            <span className="hf-module-icon ff-icon hf-module-icon--catalog" aria-hidden="true" />
            <h3>Blogs ({userBlogsCount} authored · {bookmarksCount} saved)</h3>
            <p>Read cinema deep dives, manage your published essays, and join discussions.</p>
            <span className="hf-module-cta">Open Blog →</span>
          </Link>
          <Link to="/reviews" className="hf-module-card hf-module-card--violet">
            <span className="hf-module-icon ff-icon hf-module-icon--account" aria-hidden="true" />
            <h3>Reviews ({userReviewsCount} published)</h3>
            <p>Share spoiler-safe ratings, pros/cons, and browse critic verdicts.</p>
            <span className="hf-module-cta">Open Reviews →</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
