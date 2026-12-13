import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PosterVisual from '../../components/PosterVisual';
import { useCatalog } from '../../context/CatalogContext';
import { useToast } from '../../context/ToastContext';
import { useWatchlist } from '../../context/WatchlistContext';

export default function Favourites() {
  const { items: catalogItems, languages, getById } = useCatalog();
  const {
    state: savedState,
    isInWatchlist,
    isFavourite,
    isWatched,
    toggleWatchlist,
    toggleFavourite,
    toggleWatched
  } = useWatchlist();
  const { showToast } = useToast();

  const [typeFilter, setTypeFilter] = useState('All');
  const [languageFilter, setLanguageFilter] = useState('All');
  const [sortBy, setSortBy] = useState('default');
  const [search, setSearch] = useState('');

  const favouriteItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = savedState.favouriteIds
      .map((id) => getById(id))
      .filter(Boolean)
      .filter((item) => {
        if (typeFilter !== 'All' && item.type !== typeFilter) return false;
        if (languageFilter !== 'All' && item.language !== languageFilter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.genre.toLowerCase().includes(q) ||
          (item.language || '').toLowerCase().includes(q) ||
          item.director.toLowerCase().includes(q)
        );
      });

    if (sortBy === 'rated') return list.slice().sort((a, b) => b.rating - a.rating || b.year - a.year);
    if (sortBy === 'newest') return list.slice().sort((a, b) => b.year - a.year || b.rating - a.rating);
    if (sortBy === 'title') return list.slice().sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [savedState.favouriteIds, getById, typeFilter, languageFilter, search, sortBy]);

  function handleFavourite(item) {
    const added = toggleFavourite(item.id);
    showToast({
      message: `${added ? 'Added' : 'Removed'} "${item.title}" ${added ? 'to Favourites' : 'from Favourites'}`,
      onUndo: () => toggleFavourite(item.id)
    });
  }

  function handleWatchlist(item) {
    const added = toggleWatchlist(item.id);
    showToast({
      message: `${added ? 'Added' : 'Removed'} "${item.title}" ${added ? 'to Watchlist' : 'from Watchlist'}`,
      onUndo: () => toggleWatchlist(item.id)
    });
  }

  function handleWatched(item) {
    const marked = toggleWatched(item.id);
    showToast({
      message: `${marked ? 'Marked' : 'Unmarked'} "${item.title}" ${marked ? 'as Watched' : 'from Watched'}`,
      onUndo: () => toggleWatched(item.id)
    });
  }

  function renderCard(item) {
    const inWl = isInWatchlist(item.id);
    const fav = isFavourite(item.id);
    const watched = isWatched(item.id);
    const writeReviewUrl = `/reviews?writeReview=1&title=${encodeURIComponent(item.title)}&type=${encodeURIComponent(
      item.type
    )}&year=${encodeURIComponent(item.year)}`;

    return (
      <article key={item.id} className="wl-card">
        <div className="wl-poster-wrap">
          <div className="wl-poster-badges">
            <span className="wl-badge">{item.type}</span>
            <span className="wl-badge wl-badge--rating">★ {item.rating.toFixed(1)}</span>
          </div>
          <PosterVisual item={item} />
          <Link
            to={`/player/${encodeURIComponent(item.id)}`}
            className="ff-poster-play-trigger"
            aria-label={`Play video preview for ${item.title}`}
          />
        </div>
        <div className="wl-card-body">
          <div className="wl-card-meta">
            {item.duration}
            {item.language ? ` · ${item.language}` : ''} · Directed by {item.director}
          </div>
          <p className="wl-card-synopsis">{item.synopsis}</p>
          <div className="wl-card-actions">
            <Link to={`/player/${encodeURIComponent(item.id)}`} className="wl-action-btn wl-action-btn--play">
              Play
            </Link>
            <button
              type="button"
              className={`wl-action-btn is-fav wl-action-btn--fav${fav ? ' is-active' : ''}`}
              aria-pressed={fav ? 'true' : 'false'}
              onClick={() => handleFavourite(item)}
            >
              {fav ? 'Favourited' : 'Favourite'}
            </button>
            <button
              type="button"
              className={`wl-action-btn wl-action-btn--watchlist${inWl ? ' is-active' : ''}`}
              aria-pressed={inWl ? 'true' : 'false'}
              onClick={() => handleWatchlist(item)}
            >
              Watchlist
            </button>
            <button
              type="button"
              className={`wl-action-btn is-watched wl-action-btn--watched${watched ? ' is-active' : ''}`}
              aria-pressed={watched ? 'true' : 'false'}
              onClick={() => handleWatched(item)}
            >
              {watched ? 'Watched' : 'Mark Watched'}
            </button>
            <Link to={`/movies/${encodeURIComponent(item.id)}`} className="wl-action-btn">
              Details
            </Link>
            <Link to={writeReviewUrl} className="wl-action-btn wl-action-btn--write">
              Write Review
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <main className="wl-page" id="main-content">
      <section className="wl-header is-animated">
        <div className="wl-header-top">
          <div>
            <span className="wl-eyebrow">Starred All-Time Picks</span>
            <h1 className="wl-title">Favourites</h1>
            <p className="wl-subtitle">
              Your top-rated movies and series starred across FunFusion—synced with your account.
            </p>
          </div>
          <div className="wl-stats-strip">
            <span className="wl-stat-pill wl-stat-pill--fav">
              Favourites <strong>{savedState.favouriteIds.length}</strong>
            </span>
            <span className="wl-stat-pill wl-stat-pill--watchlist">
              Watchlist <strong>{savedState.watchlistIds.length}</strong>
            </span>
          </div>
        </div>

        <div className="wl-toolbar">
          <div className="wl-pills">
            {['All', 'Movies', 'TV Shows'].map((typeName) => (
              <button
                key={typeName}
                type="button"
                className={`wl-pill${typeFilter === typeName ? ' is-active' : ''}`}
                onClick={() => setTypeFilter(typeName)}
              >
                {typeName}
              </button>
            ))}
          </div>

          <div className="wl-controls">
            <input
              type="search"
              className="wl-search"
              placeholder="Search favourites..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search favourites"
            />
            <select
              className="wl-select"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              aria-label="Filter favourites by language"
            >
              <option value="All">Language: All</option>
              {languages.map((lang) => (
                <option key={lang} value={lang}>
                  Language: {lang}
                </option>
              ))}
            </select>
            <select
              className="wl-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort favourites"
            >
              <option value="default">Sort: Default Order</option>
              <option value="rated">Sort: Highest Rated</option>
              <option value="newest">Sort: Newest</option>
              <option value="title">Sort: Title A–Z</option>
            </select>
          </div>
        </div>
      </section>

      {favouriteItems.length ? (
        <div className="wl-grid is-animated">{favouriteItems.map((item) => renderCard(item))}</div>
      ) : (
        <>
          <div className="wl-empty">
            <h2>
              {savedState.favouriteIds.length > 0
                ? 'No favourites match these filters'
                : 'You have not starred any Favourites yet'}
            </h2>
            <p>
              {savedState.favouriteIds.length > 0
                ? 'Try resetting your search or filters to view your starred titles.'
                : 'Star any movie or series in the catalog or watchlist to highlight your all-time favourites here.'}
            </p>
            <div className="wl-empty-actions">
              {savedState.favouriteIds.length > 0 && (
                <button
                  type="button"
                  className="ff-nav-btn ff-nav-btn--ghost"
                  onClick={() => {
                    setTypeFilter('All');
                    setLanguageFilter('All');
                    setSortBy('default');
                    setSearch('');
                  }}
                >
                  Reset Filters
                </button>
              )}
              <Link to="/movies" className="ff-nav-btn ff-nav-btn--primary">
                Explore Movies Catalog
              </Link>
              <Link to="/watchlist" className="ff-nav-btn ff-nav-btn--ghost">
                View Full Watchlist
              </Link>
            </div>
          </div>

          {savedState.favouriteIds.length === 0 && (
            <section className="wl-suggestions" aria-label="Popular Picks">
              <h3>Recommended Picks to Star</h3>
              <div className="wl-grid">{catalogItems.slice(0, 3).map((item) => renderCard(item))}</div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
