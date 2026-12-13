import { useEffect, useRef, useState } from 'react';
import { useData } from '../context/DataContext.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PosterArt } from './PosterArt.jsx';

const SPOTLIGHT_IDS = ['dune-part-two', 'shadow-protocol', 'severance-s2', 'celestial-voyage'];

export function SpotlightCarousel({ onOpenDetail }) {
  const { getMovieById, isInWatchlist, isFavourite, toggleWatchlist, toggleFavourite } = useData();
  const { openPlayer } = usePlayer();
  const { showToast } = useToast();

  const spotlightItems = SPOTLIGHT_IDS.map((id) => getMovieById(id)).filter(Boolean);
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [paused, setPaused] = useState(prefersReducedMotion);
  const [hoverOrFocus, setHoverOrFocus] = useState(false);
  const [docHidden, setDocHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );
  const touchRef = useRef({ x: null, y: null });

  useEffect(() => {
    function handleVisibility() {
      setDocHidden(document.hidden);
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    if (paused || hoverOrFocus || docHidden || spotlightItems.length < 2) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % spotlightItems.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused, hoverOrFocus, docHidden, spotlightItems.length]);

  if (!spotlightItems.length) {
    return (
      <aside className="hf-spotlight" aria-label="Featured title spotlight">
        <div className="hf-spotlight-body">
          <div className="hf-spotlight-meta">Loading featured spotlight…</div>
        </div>
      </aside>
    );
  }

  const item = spotlightItems[spotlightIndex % spotlightItems.length];
  const inWatchlist = isInWatchlist(item.id);
  const isFav = isFavourite(item.id);

  function handleToggleWatchlist() {
    const active = toggleWatchlist(item.id);
    showToast({
      message: `${active ? 'Added' : 'Removed'} "${item.title}" ${active ? 'to Watchlist' : 'from Watchlist'}`,
      onUndo: () => toggleWatchlist(item.id)
    });
  }

  function handleToggleFavourite() {
    const active = toggleFavourite(item.id);
    showToast({
      message: `${active ? 'Added' : 'Removed'} "${item.title}" ${active ? 'to Favourites' : 'from Favourites'}`,
      onUndo: () => toggleFavourite(item.id)
    });
  }

  return (
    <aside
      className="hf-spotlight"
      id="heroSpotlight"
      aria-label="Featured title spotlight"
      onMouseEnter={() => setHoverOrFocus(true)}
      onMouseLeave={() => setHoverOrFocus(false)}
      onFocus={() => setHoverOrFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setHoverOrFocus(false);
        }
      }}
      onTouchStart={(e) => {
        if (e.touches && e.touches.length === 1) {
          touchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
      }}
      onTouchEnd={(e) => {
        if (touchRef.current.x === null || !e.changedTouches?.length) return;
        const dx = e.changedTouches[0].clientX - touchRef.current.x;
        const dy = e.changedTouches[0].clientY - touchRef.current.y;
        touchRef.current = { x: null, y: null };
        if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          setSpotlightIndex((prev) =>
            dx < 0
              ? (prev + 1) % spotlightItems.length
              : (prev - 1 + spotlightItems.length) % spotlightItems.length
          );
        }
      }}
    >
      <div className="hf-spotlight-visual">
        <div className="hf-spotlight-top-meta">
          <span className="hf-pill-badge">
            {item.badge} · {item.type}
          </span>
          <span className="hf-pill-badge hf-pill-badge--gold">★ {Number(item.rating).toFixed(1)}</span>
        </div>
        <PosterArt item={item} />
        <button
          type="button"
          className="ff-poster-play-trigger"
          aria-label={`Play video preview for ${item.title}`}
          onClick={() => openPlayer(item)}
        />
        <button
          type="button"
          className="hf-spotlight-collage"
          title={`Inspect details & official trailers for ${item.title}`}
          aria-label={`View details and official trailers for ${item.title}`}
          onClick={(e) => onOpenDetail(item.id, e.currentTarget)}
        >
          <img src="/assets/poster-collage.jpg" alt="FunFusion Originals movie poster collage" />
        </button>
      </div>

      <div className="hf-spotlight-body">
        <div className="hf-spotlight-meta">
          {item.duration} · Directed by {item.director}
        </div>
        <p className="hf-spotlight-synopsis">{item.synopsis}</p>
        <div className="hf-spotlight-actions">
          <button
            type="button"
            className="hf-btn hf-btn--primary hf-btn--sm hf-btn--inspect"
            onClick={() => openPlayer(item)}
          >
            Play Video
          </button>
          <button
            type="button"
            className="hf-btn hf-btn--secondary hf-btn--sm"
            onClick={(e) => onOpenDetail(item.id, e.currentTarget)}
          >
            Details
          </button>
          <button
            type="button"
            className={`hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist${inWatchlist ? ' is-active' : ''}`}
            onClick={handleToggleWatchlist}
          >
            {inWatchlist ? 'In Watchlist' : 'Watchlist'}
          </button>
          <button
            type="button"
            className={`hf-btn hf-btn--ghost hf-btn--sm is-fav hf-btn--fav${isFav ? ' is-active' : ''}`}
            aria-label="Toggle favourite"
            onClick={handleToggleFavourite}
          >
            {isFav ? 'Favourited' : 'Favourite'}
          </button>
        </div>

        <div className="hf-spotlight-dots">
          <div className="hf-dots-group" role="tablist" aria-label="Featured spotlight switcher">
            {spotlightItems.map((entry, idx) => {
              const active = idx === spotlightIndex % spotlightItems.length;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className={`hf-dot${active ? ' is-active' : ''}`}
                  aria-label={`Spotlight ${entry.title}`}
                  onClick={() => setSpotlightIndex(idx)}
                />
              );
            })}
          </div>
          <div className="hf-spotlight-controls">
            <button
              type="button"
              className="hf-btn hf-btn--ghost hf-btn--sm"
              aria-pressed={paused ? 'true' : 'false'}
              title={paused ? 'Resume auto-rotation' : 'Pause auto-rotation'}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? '▶ Play' : '⏸ Pause'}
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
  );
}
