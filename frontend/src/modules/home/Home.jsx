import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PosterVisual from '../../components/PosterVisual';
import { useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { useToast } from '../../context/ToastContext';
import { useWatchlist } from '../../context/WatchlistContext';
import { SPOTLIGHT_IDS } from '../../data/catalogData';
import { fetchBlogsReviews, readLocalBlogsReviews } from '../../services/blogReviewService';

export default function Home() {
  const { user, displayName } = useAuth();
  const { items, genres, languages } = useCatalog();
  const { counts, isInWatchlist, isFavourite, toggleWatchlist, toggleFavourite } = useWatchlist();
  const { showToast } = useToast();

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightPaused, setSpotlightPaused] = useState(prefersReducedMotion);
  const [spotlightHoverOrFocus, setSpotlightHoverOrFocus] = useState(false);

  const [typeFilter, setTypeFilter] = useState('All');
  const [genreFilter, setGenreFilter] = useState('All');
  const [languageFilter, setLanguageFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  const [brData, setBrData] = useState(() => readLocalBlogsReviews(user));
  const touchStartRef = useRef({ x: null, y: null });

  useEffect(() => {
    let active = true;
    fetchBlogsReviews(user)
      .then((data) => {
        if (active && data) setBrData(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const spotlightItems = useMemo(() => {
    const picks = SPOTLIGHT_IDS.map((id) => items.find((i) => i.id === id)).filter(Boolean);
    return picks.length ? picks : items.slice(0, 4);
  }, [items]);

  useEffect(() => {
    if (spotlightPaused || spotlightHoverOrFocus || spotlightItems.length < 2) return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setSpotlightIndex((prev) => (prev + 1) % spotlightItems.length);
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [spotlightPaused, spotlightHoverOrFocus, spotlightItems.length]);

  const activeSpotlight = spotlightItems[spotlightIndex % Math.max(1, spotlightItems.length)] || null;

  const avgReviewScore = useMemo(() => {
    const reviews = brData.reviews || [];
    if (!reviews.length) return '4.6';
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [brData.reviews]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (typeFilter !== 'All' && item.type !== typeFilter) return false;
      if (genreFilter !== 'All' && item.genre !== genreFilter) return false;
      if (languageFilter !== 'All' && item.language !== languageFilter) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.genre,
        item.language || '',
        item.director,
        item.synopsis,
        (item.cast || []).join(' '),
        (item.tags || []).join(' ')
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    if (sortBy === 'rated') {
      return list.slice().sort((a, b) => b.rating - a.rating || b.year - a.year);
    }
    if (sortBy === 'newest') {
      return list.slice().sort((a, b) => b.year - a.year || b.rating - a.rating);
    }
    return list;
  }, [items, typeFilter, genreFilter, languageFilter, searchQuery, sortBy]);

  const handleToggleWatchlist = useCallback(
    (item) => {
      const added = toggleWatchlist(item.id);
      showToast({
        message: `${added ? 'Added' : 'Removed'} "${item.title}" ${added ? 'to Watchlist' : 'from Watchlist'}`,
        onUndo: () => toggleWatchlist(item.id)
      });
    },
    [toggleWatchlist, showToast]
  );

  const handleToggleFavourite = useCallback(
    (item) => {
      const added = toggleFavourite(item.id);
      showToast({
        message: `${added ? 'Added' : 'Removed'} "${item.title}" ${added ? 'to Favourites' : 'from Favourites'}`,
        onUndo: () => toggleFavourite(item.id)
      });
    },
    [toggleFavourite, showToast]
  );

  const topBlogs = (brData.blogs || []).slice(0, 2);
  const topReviews = (brData.reviews || []).slice(0, 2);

  return (
    <main className="hf-main" id="main-content">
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
              <Link to="/movies" className="hf-btn hf-btn--primary hf-btn--explore">
                Explore Catalog
              </Link>
              <Link to="/blog" className="hf-btn hf-btn--secondary hf-btn--blogs">
                Read Blogs &amp; Reviews
              </Link>
              <Link to="/watchlist" className="hf-btn hf-btn--ghost hf-btn--watchlist">
                My Watchlist
              </Link>
            </div>
            <div className="hf-metrics" aria-label="FunFusion platform statistics">
              <div className="hf-metric">
                <span className="hf-metric-val">{items.length}</span>
                <span className="hf-metric-label">Curated Titles</span>
              </div>
              <div className="hf-metric">
                <span className="hf-metric-val">{avgReviewScore} ★</span>
                <span className="hf-metric-label">Avg Critic Score</span>
              </div>
              <div className="hf-metric">
                <span className="hf-metric-val">{(brData.blogs?.length || 0) + (brData.reviews?.length || 0)}</span>
                <span className="hf-metric-label">Essays &amp; Reviews</span>
              </div>
              <div className="hf-metric">
                <span className="hf-metric-val">{counts.totalUnique}</span>
                <span className="hf-metric-label">Saved in Watchlist</span>
              </div>
            </div>
          </div>

          {activeSpotlight && (
            <aside
              className="hf-spotlight"
              aria-label="Featured title spotlight"
              onMouseEnter={() => setSpotlightHoverOrFocus(true)}
              onMouseLeave={() => setSpotlightHoverOrFocus(false)}
              onFocus={() => setSpotlightHoverOrFocus(true)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  setSpotlightHoverOrFocus(false);
                }
              }}
              onTouchStart={(e) => {
                if (e.touches && e.touches.length === 1) {
                  touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
                }
              }}
              onTouchEnd={(e) => {
                const { x, y } = touchStartRef.current;
                if (x === null || !e.changedTouches || !e.changedTouches.length) return;
                const dx = e.changedTouches[0].clientX - x;
                const dy = e.changedTouches[0].clientY - y;
                touchStartRef.current = { x: null, y: null };
                if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                  if (dx < 0) {
                    setSpotlightIndex((prev) => (prev + 1) % spotlightItems.length);
                  } else {
                    setSpotlightIndex((prev) => (prev - 1 + spotlightItems.length) % spotlightItems.length);
                  }
                }
              }}
            >
              <div className="hf-spotlight-visual">
                <div className="hf-spotlight-top-meta">
                  <span className="hf-pill-badge">
                    {activeSpotlight.badge} · {activeSpotlight.type}
                  </span>
                  <span className="hf-pill-badge hf-pill-badge--gold">★ {activeSpotlight.rating.toFixed(1)}</span>
                </div>
                <PosterVisual item={activeSpotlight} />
                <Link
                  to={`/player/${encodeURIComponent(activeSpotlight.id)}`}
                  className="ff-poster-play-trigger"
                  aria-label={`Play video preview for ${activeSpotlight.title}`}
                />
                <Link
                  to={`/movies/${encodeURIComponent(activeSpotlight.id)}`}
                  className="hf-spotlight-collage"
                  title={`Inspect details & official trailers for ${activeSpotlight.title}`}
                  aria-label={`View details and official trailers for ${activeSpotlight.title}`}
                >
                  <img src="/assets/poster-collage.jpg" alt="FunFusion Originals movie poster collage" />
                </Link>
              </div>
              <div className="hf-spotlight-body">
                <div className="hf-spotlight-meta">
                  {activeSpotlight.duration} · Directed by {activeSpotlight.director}
                </div>
                <p className="hf-spotlight-synopsis">{activeSpotlight.synopsis}</p>
                <div className="hf-spotlight-actions">
                  <Link
                    to={`/player/${encodeURIComponent(activeSpotlight.id)}`}
                    className="hf-btn hf-btn--primary hf-btn--sm hf-btn--inspect"
                  >
                    Play Video
                  </Link>
                  <Link
                    to={`/movies/${encodeURIComponent(activeSpotlight.id)}`}
                    className="hf-btn hf-btn--secondary hf-btn--sm"
                  >
                    Details
                  </Link>
                  <button
                    type="button"
                    className={`hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist${
                      isInWatchlist(activeSpotlight.id) ? ' is-active' : ''
                    }`}
                    onClick={() => handleToggleWatchlist(activeSpotlight)}
                  >
                    {isInWatchlist(activeSpotlight.id) ? 'In Watchlist' : 'Watchlist'}
                  </button>
                  <button
                    type="button"
                    className={`hf-btn hf-btn--ghost hf-btn--sm is-fav hf-btn--fav${
                      isFavourite(activeSpotlight.id) ? ' is-active' : ''
                    }`}
                    aria-label="Toggle favourite"
                    onClick={() => handleToggleFavourite(activeSpotlight)}
                  >
                    {isFavourite(activeSpotlight.id) ? 'Favourited' : 'Favourite'}
                  </button>
                </div>
                <div className="hf-spotlight-dots">
                  <div className="hf-dots-group" role="tablist" aria-label="Featured spotlight switcher">
                    {spotlightItems.map((entry, idx) => (
                      <button
                        key={entry.id}
                        type="button"
                        className={`hf-dot${idx === spotlightIndex ? ' is-active' : ''}`}
                        aria-label={`Spotlight ${entry.title}`}
                        onClick={() => setSpotlightIndex(idx)}
                      />
                    ))}
                  </div>
                  <div className="hf-spotlight-controls">
                    <button
                      type="button"
                      className="hf-btn hf-btn--ghost hf-btn--sm"
                      aria-pressed={spotlightPaused ? 'true' : 'false'}
                      onClick={() => setSpotlightPaused((p) => !p)}
                    >
                      {spotlightPaused ? '▶ Play' : '⏸ Pause'}
                    </button>
                    <button
                      type="button"
                      className="hf-btn hf-btn--ghost hf-btn--sm"
                      aria-label="Previous spotlight pick"
                      onClick={() =>
                        setSpotlightIndex((prev) => (prev - 1 + spotlightItems.length) % spotlightItems.length)
                      }
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      className="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next"
                      aria-label="Next spotlight pick"
                      onClick={() => setSpotlightIndex((prev) => (prev + 1) % spotlightItems.length)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </aside>
          )}
        </div>
      </section>

      {/* Module Highlights */}
      <section className="hf-section" aria-label="FunFusion Modules">
        <div className="hf-section-head">
          <div>
            <span className="hf-section-eyebrow">Platform Architecture</span>
            <h2 className="hf-section-title">Connected Modules, One Experience</h2>
            <p className="hf-section-sub">
              Jump directly into movies discovery, editorial blogs, community reviews, personal collections, or your profile.
            </p>
          </div>
        </div>
        <div className="hf-modules-grid">
          <Link to="/movies" className="hf-module-card">
            <span className="hf-module-icon ff-icon hf-module-icon--catalog" aria-hidden="true" />
            <h3>Curated Movie &amp; TV Catalog</h3>
            <p>
              Filter {items.length} featured movies and series across Sci-Fi, Thriller, Action, Crime, and Drama.
            </p>
            <span className="hf-module-cta">Browse Movies →</span>
          </Link>

          <Link to="/blog" className="hf-module-card hf-module-card--gold">
            <span className="hf-module-icon ff-icon hf-module-icon--editorial" aria-hidden="true" />
            <h3>Editorial Blogs &amp; Reviews</h3>
            <p>
              Explore {brData.blogs?.length || 0} cinema essays and {brData.reviews?.length || 0} spoiler-safe critic
              &amp; audience reviews.
            </p>
            <span className="hf-module-cta">Open Editorial Blog →</span>
          </Link>

          <Link to="/watchlist" className="hf-module-card hf-module-card--teal">
            <span className="hf-module-icon ff-icon hf-module-icon--watchlist" aria-hidden="true" />
            <h3>Watchlist &amp; Favourites</h3>
            <p>
              Manage your personal queue ({counts.totalUnique} saved) across Watchlist, Favourites, and Watched lists.
            </p>
            <span className="hf-module-cta">View saved library →</span>
          </Link>

          <Link to="/profile" className="hf-module-card hf-module-card--violet">
            <span className="hf-module-icon ff-icon hf-module-icon--account" aria-hidden="true" />
            <h3>Member Session &amp; Profile</h3>
            <p>
              {user
                ? `Signed in as ${displayName} via ${user.provider || 'Email'}.`
                : 'Authenticated FunFusion member session active.'}
            </p>
            <span className="hf-module-cta">Open Profile →</span>
          </Link>
        </div>
      </section>

      {/* Curated Catalog */}
      <section className="hf-section" id="catalog" aria-label="Movies and TV Catalog">
        <div className="hf-section-head">
          <div>
            <span className="hf-section-eyebrow">Now Featured</span>
            <h2 className="hf-section-title">Movies &amp; TV Catalog</h2>
            <p className="hf-section-sub">
              Filter by format, genre, or language, bookmark to your watchlist, and launch trailers or details.
            </p>
          </div>
          <Link to="/movies" className="hf-btn hf-btn--secondary hf-btn--sm hf-btn--next">
            Open Full Catalog
          </Link>
        </div>

        <div className="hf-catalog-toolbar">
          <div className="hf-toolbar-row">
            <div className="hf-pills" role="group" aria-label="Media type filter">
              {['All', 'Movies', 'TV Shows'].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`hf-pill${typeFilter === t ? ' is-active' : ''}`}
                  onClick={() => setTypeFilter(t)}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="hf-controls-right">
              <input
                type="search"
                className="hf-input"
                placeholder="Search titles, languages, directors..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search catalog"
              />
              <select
                className="hf-select"
                value={languageFilter}
                onChange={(e) => setLanguageFilter(e.target.value)}
                aria-label="Filter by language"
              >
                <option value="All">Language: All</option>
                {languages.map((lang) => (
                  <option key={lang} value={lang}>
                    Language: {lang}
                  </option>
                ))}
              </select>
              <select
                className="hf-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort catalog"
              >
                <option value="featured">Sort: Featured</option>
                <option value="rated">Sort: Top Rated</option>
                <option value="newest">Sort: Newest</option>
              </select>
            </div>
          </div>

          <div className="hf-pills" role="group" aria-label="Genre filter">
            {['All', ...genres].map((g) => (
              <button
                key={g}
                type="button"
                className={`hf-pill hf-pill--genre${genreFilter === g ? ' is-active' : ''}`}
                onClick={() => setGenreFilter(g)}
              >
                {g === 'All' ? 'All Genres' : g}
              </button>
            ))}
          </div>

          <div className="hf-pills" role="group" aria-label="Language filter">
            {['All', ...languages].map((lang) => (
              <button
                key={lang}
                type="button"
                className={`hf-pill hf-pill--language${languageFilter === lang ? ' is-active' : ''}`}
                onClick={() => setLanguageFilter(lang)}
              >
                {lang === 'All' ? 'All Languages' : lang}
              </button>
            ))}
          </div>
        </div>

        <div className="hf-catalog-grid">
          {!filteredCatalog.length ? (
            <div className="hf-empty" style={{ gridColumn: '1 / -1' }}>
              <p>No movies or series match your current filters.</p>
              <button
                type="button"
                className="hf-btn hf-btn--secondary hf-btn--sm"
                onClick={() => {
                  setTypeFilter('All');
                  setGenreFilter('All');
                  setLanguageFilter('All');
                  setSearchQuery('');
                }}
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            filteredCatalog.map((item) => {
              const inWl = isInWatchlist(item.id);
              const fav = isFavourite(item.id);
              return (
                <article key={item.id} className="hf-card">
                  <div className="hf-card-poster">
                    <div className="hf-card-badges">
                      <span className="hf-pill-badge">{item.badge}</span>
                      <span className="hf-pill-badge hf-pill-badge--gold">★ {item.rating.toFixed(1)}</span>
                    </div>
                    <PosterVisual item={item} />
                    <Link
                      to={`/player/${encodeURIComponent(item.id)}`}
                      className="ff-poster-play-trigger"
                      aria-label={`Play video preview for ${item.title}`}
                    />
                  </div>
                  <div className="hf-card-body">
                    <div className="hf-card-meta">
                      <span>
                        {item.type}
                        {item.language ? ` · ${item.language}` : ''}
                      </span>
                      <span>{item.duration}</span>
                    </div>
                    <p className="hf-card-synopsis">{item.synopsis}</p>
                    <div className="hf-card-actions">
                      <Link
                        to={`/player/${encodeURIComponent(item.id)}`}
                        className="hf-btn hf-btn--primary hf-btn--sm hf-btn--inspect"
                      >
                        Play
                      </Link>
                      <button
                        type="button"
                        className={`hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist${inWl ? ' is-active' : ''}`}
                        aria-pressed={inWl ? 'true' : 'false'}
                        onClick={() => handleToggleWatchlist(item)}
                      >
                        Watchlist
                      </button>
                      <button
                        type="button"
                        className={`hf-btn hf-btn--ghost hf-btn--sm is-fav ff-icon hf-btn--fav-only${
                          fav ? ' is-active' : ''
                        }`}
                        aria-pressed={fav ? 'true' : 'false'}
                        aria-label={`Toggle favourite for ${item.title}`}
                        onClick={() => handleToggleFavourite(item)}
                      />
                      <Link
                        to={`/movies/${encodeURIComponent(item.id)}`}
                        className="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next"
                        style={{ marginLeft: 'auto' }}
                      >
                        Details
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* Editorial & Community Reviews Spotlight */}
      <section className="hf-section" aria-label="Blogs and Reviews Spotlight">
        <div className="hf-section-head">
          <div>
            <span className="hf-section-eyebrow">From Blogs &amp; Reviews</span>
            <h2 className="hf-section-title">Editorial Deep Dives &amp; Community Verdicts</h2>
            <p className="hf-section-sub">
              Synced live with your FunFusion Blogs &amp; Reviews feed—including spoiler protection.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Link to="/blog" className="hf-btn hf-btn--secondary hf-btn--sm hf-btn--next">
              Open Blogs
            </Link>
            <Link to="/reviews" className="hf-btn hf-btn--secondary hf-btn--sm hf-btn--next">
              Open Reviews
            </Link>
          </div>
        </div>

        <div className="hf-editorial-grid">
          <div className="hf-editorial-col">
            <div className="hf-editorial-col-head">
              <h3>Latest Editorial Essays</h3>
              <Link to="/blog">All essays →</Link>
            </div>
            {topBlogs.map((b) => (
              <article key={b.id} className="hf-feed-item">
                <div className="hf-feed-meta">
                  <span>
                    {b.category} · {b.subCategory}
                  </span>
                  <span>{b.readTime}</span>
                </div>
                <h4 className="hf-feed-title">
                  <Link to={`/blog?blog=${encodeURIComponent(b.id)}`}>{b.title}</Link>
                </h4>
                <p className="hf-feed-excerpt">{b.excerpt}</p>
                <div className="hf-feed-meta">
                  <span>By {b.author}</span>
                  <Link to={`/blog?blog=${encodeURIComponent(b.id)}`}>Read essay →</Link>
                </div>
              </article>
            ))}
          </div>

          <div className="hf-editorial-col">
            <div className="hf-editorial-col-head">
              <h3>Community &amp; Critic Reviews</h3>
              <Link to="/reviews">Write or browse reviews →</Link>
            </div>
            {topReviews.map((r) => (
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
                  <Link to={`/reviews?q=${encodeURIComponent(r.mediaTitle)}`}>“{r.headline}”</Link>
                </h4>
                {r.containsSpoiler ? (
                  <p className="hf-spoiler-notice">
                    Spoiler Alert: Open full review inside Reviews to reveal plot details safely.
                  </p>
                ) : (
                  <p className="hf-feed-excerpt">{r.body}</p>
                )}
                <div className="hf-feed-meta">
                  <span>
                    {r.reviewerName} · {r.reviewerType}
                  </span>
                  <Link to={`/reviews?q=${encodeURIComponent(r.mediaTitle)}`}>View review →</Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
