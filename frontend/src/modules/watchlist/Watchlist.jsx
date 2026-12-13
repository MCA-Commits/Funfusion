import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PosterVisual from '../../components/PosterVisual';
import { useCatalog } from '../../context/CatalogContext';
import { useToast } from '../../context/ToastContext';
import { useWatchlist } from '../../context/WatchlistContext';
import { uniqueStrings } from '../../services/watchlistService';

function copyText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard.writeText(text).catch(() => false);
  }
  return Promise.resolve(false);
}

export default function Watchlist() {
  const { items: catalogItems, languages, getById } = useCatalog();
  const {
    state: savedState,
    counts,
    isInWatchlist,
    isFavourite,
    isWatched,
    toggleWatchlist,
    toggleFavourite,
    toggleWatched,
    removeFromAll,
    replaceState,
    clearAll
  } = useWatchlist();
  const { showToast } = useToast();

  const [tab, setTab] = useState('all'); // 'all' | 'watchlist' | 'favourites' | 'watched'
  const [typeFilter, setTypeFilter] = useState('All');
  const [languageFilter, setLanguageFilter] = useState('All');
  const [sortBy, setSortBy] = useState('default');
  const [search, setSearch] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [pickedId, setPickedId] = useState(null);
  const fileInputRef = useRef(null);

  const idsForTab = useMemo(() => {
    if (tab === 'watchlist') return savedState.watchlistIds;
    if (tab === 'favourites') return savedState.favouriteIds;
    if (tab === 'watched') return savedState.watchedIds;
    return uniqueStrings(
      savedState.watchlistIds.concat(savedState.favouriteIds).concat(savedState.watchedIds)
    );
  }, [tab, savedState]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = idsForTab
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
  }, [idsForTab, getById, typeFilter, languageFilter, search, sortBy]);

  const hasUnwatchedVisible = useMemo(
    () => visibleItems.some((item) => !isWatched(item.id)),
    [visibleItems, isWatched]
  );

  const watchedPct = counts.totalUnique ? Math.round((counts.watched / counts.totalUnique) * 100) : 0;

  function handleToggleWatchlist(item) {
    const added = toggleWatchlist(item.id);
    showToast({
      message: `${added ? 'Added' : 'Removed'} "${item.title}" ${added ? 'to Watchlist' : 'from Watchlist'}`,
      onUndo: () => toggleWatchlist(item.id)
    });
  }

  function handleToggleFavourite(item) {
    const added = toggleFavourite(item.id);
    showToast({
      message: `${added ? 'Added' : 'Removed'} "${item.title}" ${added ? 'to Favourites' : 'from Favourites'}`,
      onUndo: () => toggleFavourite(item.id)
    });
  }

  function handleToggleWatched(item) {
    const marked = toggleWatched(item.id);
    showToast({
      message: `${marked ? 'Marked' : 'Unmarked'} "${item.title}" ${marked ? 'as Watched' : 'from Watched'}`,
      onUndo: () => toggleWatched(item.id)
    });
  }

  function handleRemove(item) {
    const snapshot = { ...savedState };
    removeFromAll(item.id);
    showToast({
      message: `Removed "${item.title}" from all lists`,
      onUndo: () => replaceState(snapshot)
    });
  }

  function handlePickRandom() {
    if (visibleItems.length) {
      const candidates =
        visibleItems.length > 1 ? visibleItems.filter((i) => i.id !== pickedId) : visibleItems;
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      setPickedId(chosen.id);
      showToast(`Tonight’s Pick: "${chosen.title}" (${chosen.rating.toFixed(1)}★)`);
      return;
    }
    if (!catalogItems.length) return;
    const pick = catalogItems[Math.floor(Math.random() * catalogItems.length)];
    const prev = { ...savedState };
    toggleWatchlist(pick.id);
    setPickedId(pick.id);
    showToast({
      message: `Added random pick "${pick.title}" to Watchlist`,
      onUndo: () => {
        setPickedId(null);
        replaceState(prev);
      }
    });
  }

  function handleMarkAllWatched() {
    if (!visibleItems.length) return;
    const prev = { ...savedState };
    const nextWatched = uniqueStrings(prev.watchedIds.concat(visibleItems.map((i) => i.id)));
    if (nextWatched.length === prev.watchedIds.length) return;
    replaceState({
      watchlistIds: prev.watchlistIds,
      favouriteIds: prev.favouriteIds,
      watchedIds: nextWatched
    });
    showToast({
      message: `Marked ${visibleItems.length} visible title${visibleItems.length === 1 ? '' : 's'} as Watched`,
      onUndo: () => replaceState(prev)
    });
  }

  function handleExportJson() {
    const payload = {
      app: 'FunFusion',
      exportedAt: new Date().toISOString(),
      ...savedState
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
    showToast('Exported watchlist library to funfusion-watchlist.json');
  }

  function handleImportFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
        const filterValid = (arr) =>
          Array.isArray(arr) ? arr.filter((id) => Boolean(getById(String(id || '').trim()))) : [];
        const inWl = filterValid(parsed.watchlistIds);
        const inFav = filterValid(parsed.favouriteIds);
        const inWatched = filterValid(parsed.watchedIds);
        if (!inWl.length && !inFav.length && !inWatched.length) {
          showToast('No valid FunFusion catalog titles found in that JSON file.');
          return;
        }
        const prev = { ...savedState };
        replaceState({
          watchlistIds: uniqueStrings(prev.watchlistIds.concat(inWl)),
          favouriteIds: uniqueStrings(prev.favouriteIds.concat(inFav)),
          watchedIds: uniqueStrings(prev.watchedIds.concat(inWatched))
        });
        showToast({
          message: 'Imported watchlist JSON successfully.',
          onUndo: () => replaceState(prev)
        });
      } catch {
        showToast('Could not import file: please select a valid FunFusion JSON export.');
      }
    };
    reader.readAsText(file);
  }

  function handleConfirmClear() {
    const prev = { ...savedState };
    setConfirmClear(false);
    clearAll();
    showToast({
      message: 'Cleared all saved titles',
      onUndo: () => replaceState(prev)
    });
  }

  function renderCard(item) {
    const inWl = isInWatchlist(item.id);
    const fav = isFavourite(item.id);
    const watched = isWatched(item.id);
    const isPicked = pickedId === item.id;
    const writeReviewUrl = `/reviews?writeReview=1&title=${encodeURIComponent(item.title)}&type=${encodeURIComponent(
      item.type
    )}&year=${encodeURIComponent(item.year)}`;
    const reviewUrl = `/reviews?q=${encodeURIComponent(item.reviewQuery || item.title)}`;

    return (
      <article key={item.id} className={`wl-card${isPicked ? ' is-picked' : ''}`}>
        <div className="wl-poster-wrap">
          <div className="wl-poster-badges">
            <span className="wl-badge">{item.type}</span>
            <span className="wl-badge wl-badge--rating">★ {item.rating.toFixed(1)}</span>
            {isPicked && <span className="wl-badge wl-badge--picked">Tonight’s Pick</span>}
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
              className={`wl-action-btn wl-action-btn--watchlist${inWl ? ' is-active' : ''}`}
              aria-pressed={inWl ? 'true' : 'false'}
              onClick={() => handleToggleWatchlist(item)}
            >
              Watchlist
            </button>
            <button
              type="button"
              className={`wl-action-btn is-fav wl-action-btn--fav${fav ? ' is-active' : ''}`}
              aria-pressed={fav ? 'true' : 'false'}
              onClick={() => handleToggleFavourite(item)}
            >
              Favourite
            </button>
            <button
              type="button"
              className={`wl-action-btn is-watched wl-action-btn--watched${watched ? ' is-active' : ''}`}
              aria-pressed={watched ? 'true' : 'false'}
              onClick={() => handleToggleWatched(item)}
            >
              {watched ? 'Watched' : 'Mark Watched'}
            </button>
            <Link to={`/movies/${encodeURIComponent(item.id)}`} className="wl-action-btn">
              Details
            </Link>
            <Link to={writeReviewUrl} className="wl-action-btn wl-action-btn--write">
              Write Review
            </Link>
            <Link to={reviewUrl} className="wl-action-btn wl-action-btn--reviews">
              Reviews
            </Link>
            <button
              type="button"
              className="wl-action-btn wl-action-btn--share"
              onClick={() => {
                copyText(`"${item.title}" (${item.year}) — ★ ${item.rating.toFixed(1)}/5 on FunFusion`).then(() => {
                  showToast(`Copied recommendation for "${item.title}"`);
                });
              }}
            >
              Share
            </button>
            <button type="button" className="wl-action-btn wl-action-btn--remove" onClick={() => handleRemove(item)}>
              Remove
            </button>
          </div>
        </div>
      </article>
    );
  }

  const tabs = [
    { id: 'all', label: 'All Saved', count: counts.totalUnique, cls: 'wl-tab--all' },
    { id: 'watchlist', label: 'Watchlist', count: counts.watchlist, cls: 'wl-tab--watchlist' },
    { id: 'favourites', label: 'Favourites', count: counts.favourites, cls: 'wl-tab--fav' },
    { id: 'watched', label: 'Watched', count: counts.watched, cls: 'wl-tab--watched' }
  ];

  const suggestions = catalogItems.slice(0, 3);

  return (
    <main className="wl-page" id="main-content">
      <section className="wl-header is-animated">
        <div className="wl-header-top">
          <div>
            <span className="wl-eyebrow">Private Cinema Vault · Unique Collection</span>
            <h1 className="wl-title">Watchlist &amp; Favourites</h1>
            <p className="wl-subtitle">
              Curate your personal screening queue, spotlight all-time favourites, and track every completed watch.
            </p>
          </div>
          <div className="wl-stats-strip">
            <span className="wl-stat-pill wl-stat-pill--watchlist">
              Watchlist <strong>{counts.watchlist}</strong>
            </span>
            <span className="wl-stat-pill wl-stat-pill--fav">
              Favourites <strong>{counts.favourites}</strong>
            </span>
            <span className="wl-stat-pill wl-stat-pill--watched">
              Watched <strong>{counts.watched}</strong>
            </span>
          </div>
        </div>

        <div className="wl-progress-wrap" aria-label="Library watch completion">
          <div className="wl-progress-meta">
            <span>Screening Progress</span>
            <strong>
              {counts.watched} / {counts.totalUnique} watched ({watchedPct}%)
            </strong>
          </div>
          <div className="wl-progress-track">
            <span className="wl-progress-fill" style={{ transform: `scaleX(${watchedPct / 100})` }} />
          </div>
        </div>

        <div className="wl-toolbar">
          <div className="wl-tabs" role="tablist" aria-label="Collection tabs">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`wl-tab ${t.cls}${tab === t.id ? ' is-active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <span>{t.label}</span>
                <span className="wl-tab-count">{t.count}</span>
              </button>
            ))}
          </div>

          <div className="wl-controls">
            <input
              type="search"
              className="wl-search"
              placeholder="Search saved titles, languages..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search saved titles"
            />
            <select
              className="wl-select"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              aria-label="Filter saved titles by language"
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
              aria-label="Sort saved titles"
            >
              <option value="default">Sort: Default Order</option>
              <option value="rated">Sort: Highest Rated</option>
              <option value="newest">Sort: Newest</option>
              <option value="title">Sort: Title A–Z</option>
            </select>
          </div>
        </div>

        <div className="wl-filter-row">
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

          <div className="wl-utility-actions">
            <Link to="/movies" className="wl-util-btn wl-util-btn--catalog">
              Browse Catalog
            </Link>
            <button type="button" className="wl-util-btn wl-util-btn--random" onClick={handlePickRandom}>
              Pick Random
            </button>
            {hasUnwatchedVisible && (
              <button type="button" className="wl-util-btn wl-util-btn--mark-all" onClick={handleMarkAllWatched}>
                Mark All Watched
              </button>
            )}
            <button type="button" className="wl-util-btn wl-util-btn--export" onClick={handleExportJson}>
              Export JSON
            </button>
            <button
              type="button"
              className="wl-util-btn wl-util-btn--import"
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
            >
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="Import watchlist JSON file"
              onChange={handleImportFile}
            />
            {counts.totalUnique > 0 &&
              (confirmClear ? (
                <span>
                  Clear all saved items?{' '}
                  <button type="button" className="wl-clear-btn" onClick={handleConfirmClear}>
                    Yes, clear all
                  </button>{' '}
                  ·{' '}
                  <button type="button" className="wl-clear-btn" onClick={() => setConfirmClear(false)}>
                    Cancel
                  </button>
                </span>
              ) : (
                <button type="button" className="wl-clear-btn" onClick={() => setConfirmClear(true)}>
                  Clear All Saved
                </button>
              ))}
          </div>
        </div>
      </section>

      {visibleItems.length ? (
        <div className="wl-grid is-animated">{visibleItems.map((item) => renderCard(item))}</div>
      ) : (
        <>
          <div className="wl-empty">
            <h2>{counts.totalUnique > 0 ? 'No saved titles match these filters' : 'Your Watchlist & Favourites is empty'}</h2>
            <p>
              {counts.totalUnique > 0
                ? 'Try clearing your search or switching tabs to view your other saved movies and series.'
                : 'Explore the FunFusion catalog to bookmark movies and series you want to watch next or star as favourites.'}
            </p>
            <div className="wl-empty-actions">
              {counts.totalUnique > 0 && (
                <button
                  type="button"
                  className="ff-nav-btn ff-nav-btn--ghost"
                  onClick={() => {
                    setTab('all');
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
                Browse FunFusion Catalog
              </Link>
            </div>
          </div>

          {counts.totalUnique === 0 && (
            <section className="wl-suggestions" aria-label="Quick Add Suggestions">
              <h3>Popular Picks You Can Add Right Now</h3>
              <div className="wl-grid">{suggestions.map((item) => renderCard(item))}</div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
