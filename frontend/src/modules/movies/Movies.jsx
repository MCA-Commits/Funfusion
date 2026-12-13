import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PosterVisual from '../../components/PosterVisual';
import { useCatalog } from '../../context/CatalogContext';
import { useToast } from '../../context/ToastContext';
import { useWatchlist } from '../../context/WatchlistContext';

export default function Movies() {
  const { items, genres, languages, loading } = useCatalog();
  const { isInWatchlist, isFavourite, toggleWatchlist, toggleFavourite } = useWatchlist();
  const { showToast } = useToast();

  const [typeFilter, setTypeFilter] = useState('All');
  const [genreFilter, setGenreFilter] = useState('All');
  const [languageFilter, setLanguageFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  const filteredItems = useMemo(() => {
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

  function handleWatchlist(item) {
    const added = toggleWatchlist(item.id);
    showToast({
      message: `${added ? 'Added' : 'Removed'} "${item.title}" ${added ? 'to Watchlist' : 'from Watchlist'}`,
      onUndo: () => toggleWatchlist(item.id)
    });
  }

  function handleFavourite(item) {
    const added = toggleFavourite(item.id);
    showToast({
      message: `${added ? 'Added' : 'Removed'} "${item.title}" ${added ? 'to Favourites' : 'from Favourites'}`,
      onUndo: () => toggleFavourite(item.id)
    });
  }

  return (
    <main className="hf-main" id="main-content">
      <section className="hf-section" aria-label="Movies and TV Catalog">
        <div className="hf-section-head">
          <div>
            <span className="hf-section-eyebrow">FunFusion Library</span>
            <h1 className="hf-section-title">Movies &amp; TV Series Catalog</h1>
            <p className="hf-section-sub">
              Showing {filteredItems.length} of {items.length} curated titles across {languages.length} languages
              {loading ? ' (syncing...)' : ''}.
            </p>
          </div>
          <Link to="/watchlist" className="hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist">
            Open Watchlist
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
          {!filteredItems.length ? (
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
            filteredItems.map((item) => {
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
                        onClick={() => handleWatchlist(item)}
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
                        onClick={() => handleFavourite(item)}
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
    </main>
  );
}
