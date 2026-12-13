import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CatalogBrowser } from '../components/CatalogBrowser.jsx';
import { MovieDetailModal } from '../components/MovieDetailModal.jsx';
import { SpotlightCarousel } from '../components/SpotlightCarousel.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useData } from '../context/DataContext.jsx';

export function HomePage() {
  const { user, displayName, logout } = useAuth();
  const { catalog, watchlistCounts, blogsReviews } = useData();
  const navigate = useNavigate();

  const [activeDetailId, setActiveDetailId] = useState(null);
  const lastTriggerRef = useRef(null);
  const mainRef = useRef(null);

  useEffect(() => {
    const root = mainRef.current;
    if (!root) return undefined;
    const nodes = root.querySelectorAll('.hf-reveal');
    if (!nodes.length) return undefined;
    if (typeof window.IntersectionObserver !== 'function') {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return undefined;
    }
    const observer = new window.IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, []);

  const stats = useMemo(() => {
    const reviews = blogsReviews.reviews || [];
    const blogs = blogsReviews.blogs || [];
    const reviewCount = reviews.length;
    const avg = reviewCount
      ? (reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / reviewCount).toFixed(1)
      : '4.6';
    return {
      totalTitles: catalog.length,
      avgScore: avg,
      totalEditorial: blogs.length + reviewCount,
      blogCount: blogs.length,
      reviewCount
    };
  }, [catalog.length, blogsReviews]);

  const topBlogs = (blogsReviews.blogs || []).slice(0, 2);
  const topReviews = (blogsReviews.reviews || []).slice(0, 2);

  function handleOpenDetail(id, triggerEl) {
    lastTriggerRef.current = triggerEl || null;
    setActiveDetailId(id);
  }

  function handleCloseDetail() {
    setActiveDetailId(null);
    if (lastTriggerRef.current && document.contains(lastTriggerRef.current)) {
      lastTriggerRef.current.focus();
      lastTriggerRef.current = null;
    }
  }

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <>
      <main className="hf-main" id="main-content" ref={mainRef}>
        {/* Hero Showcase */}
        <section className="hf-hero" aria-label="FunFusion Featured Cinema Hub">
          <div className="hf-hero-grid">
            <div>
              <span className="hf-eyebrow">Cinema · Series · Editorial Hub</span>
              {user && (
                <p className="hf-greeting">
                  Welcome back, {displayName} — your stream &amp; watchlist are synced.
                </p>
              )}
              <h1 className="hf-hero-title">Discover Stories Worth Watching.</h1>
              <p className="hf-hero-desc">
                Explore curated movies and original series, track what comes next in your personal
                watchlist, and dive into spoiler-safe critic essays and community ratings.
              </p>
              <div className="hf-hero-ctas">
                <a href="#catalog" className="hf-btn hf-btn--primary hf-btn--explore">
                  Explore Catalog
                </a>
                <Link to="/blogs-reviews" className="hf-btn hf-btn--secondary hf-btn--blogs">
                  Read Blogs &amp; Reviews
                </Link>
                <Link to="/watchlist" className="hf-btn hf-btn--ghost hf-btn--watchlist">
                  My Watchlist
                </Link>
              </div>
              <div className="hf-metrics" aria-label="FunFusion platform statistics">
                <div className="hf-metric">
                  <span className="hf-metric-val">{stats.totalTitles}</span>
                  <span className="hf-metric-label">Curated Titles</span>
                </div>
                <div className="hf-metric">
                  <span className="hf-metric-val">{stats.avgScore} ★</span>
                  <span className="hf-metric-label">Avg Critic Score</span>
                </div>
                <div className="hf-metric">
                  <span className="hf-metric-val">{stats.totalEditorial}</span>
                  <span className="hf-metric-label">Essays &amp; Reviews</span>
                </div>
                <div className="hf-metric">
                  <span className="hf-metric-val">{watchlistCounts.totalUnique}</span>
                  <span className="hf-metric-label">Saved in Watchlist</span>
                </div>
              </div>
            </div>

            <SpotlightCarousel onOpenDetail={handleOpenDetail} />
          </div>
        </section>

        {/* Module Highlights */}
        <section className="hf-section hf-reveal" aria-label="FunFusion Modules">
          <div className="hf-section-head">
            <div>
              <span className="hf-section-eyebrow">Platform Architecture</span>
              <h2 className="hf-section-title">Four Connected Modules, One Experience</h2>
              <p className="hf-section-sub">
                Jump directly into discovery, editorial reviews, personal collections, or your account.
              </p>
            </div>
          </div>

          <div className="hf-modules-grid">
            <a href="#catalog" className="hf-module-card">
              <span className="hf-module-icon ff-icon hf-module-icon--catalog" aria-hidden="true" />
              <h3>Curated Movie &amp; TV Catalog</h3>
              <p>
                Filter {stats.totalTitles} featured movies and series across Sci-Fi, Thriller, Action,
                Crime, and Drama.
              </p>
              <span className="hf-module-cta">Browse titles ↓</span>
            </a>

            <Link to="/blogs-reviews" className="hf-module-card hf-module-card--gold">
              <span className="hf-module-icon ff-icon hf-module-icon--editorial" aria-hidden="true" />
              <h3>Editorial Blogs &amp; Reviews</h3>
              <p>
                Explore {stats.blogCount} cinema essays and {stats.reviewCount} spoiler-safe critic
                &amp; audience reviews.
              </p>
              <span className="hf-module-cta">Open Blogs &amp; Reviews →</span>
            </Link>

            <Link to="/watchlist" className="hf-module-card hf-module-card--teal">
              <span className="hf-module-icon ff-icon hf-module-icon--watchlist" aria-hidden="true" />
              <h3>Watchlist &amp; Favourites</h3>
              <p>
                Manage your personal queue ({watchlistCounts.totalUnique} saved) across Watchlist,
                Favourites, and Watched lists.
              </p>
              <span className="hf-module-cta">View saved library →</span>
            </Link>

            <button
              type="button"
              className="hf-module-card hf-module-card--violet hf-module-card--btn"
              onClick={handleSignOut}
            >
              <span className="hf-module-icon ff-icon hf-module-icon--account" aria-hidden="true" />
              <h3>Member Session</h3>
              <p>
                {user
                  ? `Signed in as ${displayName} via ${user.provider || 'Email'}.`
                  : 'Authenticated FunFusion member session active.'}
              </p>
              <span className="hf-module-cta">Sign out of account →</span>
            </button>
          </div>
        </section>

        {/* Curated Catalog */}
        <section className="hf-section hf-reveal" id="catalog" aria-label="Movies and TV Catalog">
          <div className="hf-section-head">
            <div>
              <span className="hf-section-eyebrow">Now Featured</span>
              <h2 className="hf-section-title">Movies &amp; TV Catalog</h2>
              <p className="hf-section-sub">
                Filter by format or genre, bookmark to your watchlist, and inspect critic connections.
              </p>
            </div>
          </div>

          <CatalogBrowser onOpenDetail={handleOpenDetail} />
        </section>

        {/* Editorial & Community Reviews Spotlight */}
        <section className="hf-section hf-reveal" aria-label="Blogs and Reviews Spotlight">
          <div className="hf-section-head">
            <div>
              <span className="hf-section-eyebrow">From Blogs &amp; Reviews</span>
              <h2 className="hf-section-title">Editorial Deep Dives &amp; Community Verdicts</h2>
              <p className="hf-section-sub">
                Synced live with your local Blogs &amp; Reviews feed—including spoiler protection.
              </p>
            </div>
            <Link to="/blogs-reviews" className="hf-btn hf-btn--secondary hf-btn--sm hf-btn--next">
              Open Full Hub
            </Link>
          </div>

          <div className="hf-editorial-grid">
            <div className="hf-editorial-col">
              <div className="hf-editorial-col-head">
                <h3>Latest Editorial Essays</h3>
                <Link to="/blogs-reviews?tab=blogs">All essays →</Link>
              </div>
              {topBlogs.map((b) => {
                const href = `/blogs-reviews?blog=${encodeURIComponent(b.id)}`;
                return (
                  <article key={b.id} className="hf-feed-item">
                    <div className="hf-feed-meta">
                      <span>
                        {b.category} · {b.subCategory}
                      </span>
                      <span>{b.readTime}</span>
                    </div>
                    <h4 className="hf-feed-title">
                      <Link to={href}>{b.title}</Link>
                    </h4>
                    <p className="hf-feed-excerpt">{b.excerpt}</p>
                    <div className="hf-feed-meta">
                      <span>By {b.author}</span>
                      <Link to={href}>Read essay →</Link>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="hf-editorial-col">
              <div className="hf-editorial-col-head">
                <h3>Community &amp; Critic Reviews</h3>
                <Link to="/blogs-reviews?tab=reviews">Write or browse reviews →</Link>
              </div>
              {topReviews.map((r) => {
                const href = `/blogs-reviews?tab=reviews&q=${encodeURIComponent(r.mediaTitle)}`;
                return (
                  <article key={r.id} className="hf-feed-item">
                    <div className="hf-feed-meta">
                      <span>
                        {r.mediaTitle} ({r.mediaType})
                      </span>
                      <span style={{ color: 'var(--ff-gold)', fontWeight: 700 }}>
                        ★ {Number(r.rating).toFixed(1)}
                      </span>
                    </div>
                    <h4 className="hf-feed-title">
                      <Link to={href}>“{r.headline}”</Link>
                    </h4>
                    {r.containsSpoiler ? (
                      <p className="hf-spoiler-notice">
                        Spoiler Alert: Open full review inside Blogs &amp; Reviews to reveal plot
                        details safely.
                      </p>
                    ) : (
                      <p className="hf-feed-excerpt">{r.body}</p>
                    )}
                    <div className="hf-feed-meta">
                      <span>
                        {r.reviewerName} · {r.reviewerType}
                      </span>
                      <Link to={href}>View review →</Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <MovieDetailModal
        itemId={activeDetailId}
        onClose={handleCloseDetail}
        onSelectDetail={(id) => setActiveDetailId(id)}
      />
    </>
  );
}
