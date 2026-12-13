import { useData } from '../context/DataContext.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PosterArt } from './PosterArt.jsx';

export function MovieCard({ item, onOpenDetail }) {
  const { isInWatchlist, isFavourite, toggleWatchlist, toggleFavourite } = useData();
  const { openPlayer } = usePlayer();
  const { showToast } = useToast();

  const inWatchlist = isInWatchlist(item.id);
  const isFav = isFavourite(item.id);

  function handleWatchlist() {
    const active = toggleWatchlist(item.id);
    showToast({
      message: `${active ? 'Added' : 'Removed'} "${item.title}" ${active ? 'to Watchlist' : 'from Watchlist'}`,
      onUndo: () => toggleWatchlist(item.id)
    });
  }

  function handleFavourite() {
    const active = toggleFavourite(item.id);
    showToast({
      message: `${active ? 'Added' : 'Removed'} "${item.title}" ${active ? 'to Favourites' : 'from Favourites'}`,
      onUndo: () => toggleFavourite(item.id)
    });
  }

  return (
    <article className="hf-card">
      <div className="hf-card-poster">
        <div className="hf-card-badges">
          <span className="hf-pill-badge">{item.badge}</span>
          <span className="hf-pill-badge hf-pill-badge--gold">★ {Number(item.rating).toFixed(1)}</span>
        </div>
        <PosterArt item={item} />
        <button
          type="button"
          className="ff-poster-play-trigger"
          aria-label={`Play video preview for ${item.title}`}
          onClick={() => openPlayer(item)}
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
          <button
            type="button"
            className="hf-btn hf-btn--primary hf-btn--sm hf-btn--inspect"
            onClick={() => openPlayer(item)}
          >
            Play
          </button>
          <button
            type="button"
            className={`hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist${inWatchlist ? ' is-active' : ''}`}
            aria-pressed={inWatchlist ? 'true' : 'false'}
            onClick={handleWatchlist}
          >
            Watchlist
          </button>
          <button
            type="button"
            className={`hf-btn hf-btn--ghost hf-btn--sm is-fav ff-icon hf-btn--fav-only${isFav ? ' is-active' : ''}`}
            aria-pressed={isFav ? 'true' : 'false'}
            aria-label={`Toggle favourite for ${item.title}`}
            onClick={handleFavourite}
          />
          <button
            type="button"
            className="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next"
            style={{ marginLeft: 'auto' }}
            onClick={(e) => onOpenDetail(item.id, e.currentTarget)}
          >
            Details
          </button>
        </div>
      </div>
    </article>
  );
}
