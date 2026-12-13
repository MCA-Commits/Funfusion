import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../context/DataContext.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock.js';
import { useFocusTrap } from '../hooks/useFocusTrap.js';
import {
  buildYoutubeSearchUrl,
  getRelatedCatalogVideos,
  getVerifiedVideos
} from '../utils/catalogUtils.js';
import { PosterArt } from './PosterArt.jsx';

export function MovieDetailModal({ itemId, onClose, onSelectDetail }) {
  const {
    catalog,
    getMovieById,
    isInWatchlist,
    isFavourite,
    isWatched,
    toggleWatchlist,
    toggleFavourite,
    toggleWatched
  } = useData();
  const { openPlayer } = usePlayer();
  const { showToast } = useToast();
  const modalRef = useRef(null);

  const item = itemId ? getMovieById(itemId) : null;
  const isOpen = Boolean(item);

  useBodyScrollLock(isOpen);
  useFocusTrap(modalRef, isOpen, onClose);

  if (!item) return null;

  const inWatchlist = isInWatchlist(item.id);
  const isFav = isFavourite(item.id);
  const watched = isWatched(item.id);

  const reviewsHref = `/blogs-reviews?q=${encodeURIComponent(item.reviewQuery || item.title)}`;
  const writeReviewHref = `/blogs-reviews?writeReview=1&title=${encodeURIComponent(item.title)}&type=${encodeURIComponent(item.type)}&year=${encodeURIComponent(item.year)}`;
  const essayHref = item.blogId ? `/blogs-reviews?blog=${encodeURIComponent(item.blogId)}` : '/blogs-reviews';

  const verifiedVideos = getVerifiedVideos(item);
  const relatedEntries = getRelatedCatalogVideos(catalog, item, 3);
  const searchTrailerHref = buildYoutubeSearchUrl(item, 'official trailer');
  const searchSongHref = buildYoutubeSearchUrl(item, 'soundtrack songs interview behind the scenes');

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

  function handleWatched() {
    const active = toggleWatched(item.id);
    showToast({
      message: `${active ? 'Marked' : 'Unmarked'} "${item.title}" ${active ? 'as Watched' : 'from Watched'}`,
      onUndo: () => toggleWatched(item.id)
    });
  }

  return (
    <div id="detailModalRoot">
      <div
        className="hf-modal-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={modalRef}
          className="hf-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hfModalTitle"
        >
          <div className="hf-modal-hero">
            <button
              type="button"
              className="hf-modal-close ff-icon"
              aria-label="Close title details"
              data-autofocus="true"
              onClick={onClose}
            />
            <PosterArt item={item} />
            <button
              type="button"
              className="ff-poster-play-trigger"
              aria-label={`Play video preview for ${item.title}`}
              onClick={() => {
                onClose();
                openPlayer(item);
              }}
            />
          </div>

          <div className="hf-modal-body">
            <h2 id="hfModalTitle" style={{ margin: 0, fontSize: '1.5rem' }}>
              {item.title}
            </h2>
            <div className="hf-modal-meta-row">
              <span>
                <strong>Type:</strong> {item.type}
              </span>
              {item.language && (
                <span>
                  <strong>Language:</strong> {item.language}
                </span>
              )}
              <span>
                <strong>Year:</strong> {item.year}
              </span>
              <span>
                <strong>Runtime:</strong> {item.duration}
              </span>
              <span>
                <strong>Score:</strong> ★ {Number(item.rating).toFixed(1)}
              </span>
            </div>

            <p style={{ margin: 0, color: '#e2e8f0' }}>{item.synopsis}</p>

            <div className="hf-modal-meta-row">
              <span>
                <strong>Creator / Director:</strong> {item.director}
              </span>
              <span>
                <strong>Cast:</strong> {(item.cast || []).join(', ')}
              </span>
            </div>

            <div className="hf-tag-list">
              {(item.tags || []).map((t) => (
                <span key={t} className="hf-tag">
                  {t}
                </span>
              ))}
            </div>

            <section className="hf-modal-videos" aria-label="Official Trailers and Related Videos">
              <div className="hf-modal-videos-head">
                <h3>Official Trailers &amp; Related Videos</h3>
                <div className="hf-modal-videos-links">
                  <a href={searchTrailerHref} target="_blank" rel="noopener noreferrer">
                    Official Trailers ↗
                  </a>
                  <a href={searchSongHref} target="_blank" rel="noopener noreferrer">
                    Songs &amp; BTS ↗
                  </a>
                </div>
              </div>

              <div className="hf-modal-videos-grid">
                {verifiedVideos.map((v) => {
                  const thumb = `https://i.ytimg.com/vi/${encodeURIComponent(v.youtubeId)}/mqdefault.jpg`;
                  return (
                    <button
                      key={v.youtubeId}
                      type="button"
                      className="hf-modal-vid-card"
                      onClick={() => {
                        onClose();
                        openPlayer(item, v.youtubeId);
                      }}
                    >
                      <span className="hf-modal-vid-thumb">
                        <img
                          className="ff-poster-img"
                          src={thumb}
                          alt={v.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                        <span className="hf-modal-vid-badge">{v.category}</span>
                      </span>
                      <span className="hf-modal-vid-info">
                        <strong>{v.title}</strong>
                        <small>{v.channel}</small>
                      </span>
                    </button>
                  );
                })}

                {relatedEntries.map((entry) => {
                  const rel = entry.item;
                  const hasVid = Boolean(entry.primaryVideo && entry.primaryVideo.youtubeId);
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      className="hf-modal-vid-card"
                      onClick={() => {
                        if (hasVid) {
                          onClose();
                          openPlayer(rel, entry.primaryVideo.youtubeId);
                        } else if (typeof onSelectDetail === 'function') {
                          onSelectDetail(rel.id);
                        }
                      }}
                    >
                      <span className="hf-modal-vid-thumb">
                        <PosterArt item={rel} />
                        <span className="hf-modal-vid-badge">
                          {hasVid ? entry.primaryVideo.category : 'Related Pick'}
                        </span>
                      </span>
                      <span className="hf-modal-vid-info">
                        <strong>
                          {rel.title} ({rel.year})
                        </strong>
                        <small>
                          {rel.genre} · {rel.language}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="hf-card-actions">
              <button
                type="button"
                className="hf-btn hf-btn--primary hf-btn--sm hf-btn--inspect"
                onClick={() => {
                  onClose();
                  openPlayer(item);
                }}
              >
                Play Video
              </button>
              <button
                type="button"
                className={`hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist${inWatchlist ? ' is-active' : ''}`}
                onClick={handleWatchlist}
              >
                {inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
              </button>
              <button
                type="button"
                className={`hf-btn hf-btn--secondary hf-btn--sm is-fav hf-btn--fav${isFav ? ' is-active' : ''}`}
                onClick={handleFavourite}
              >
                {isFav ? 'Favourited' : 'Favourite'}
              </button>
              <button
                type="button"
                className={`hf-btn hf-btn--ghost hf-btn--sm hf-btn--watched${watched ? ' is-active' : ''}`}
                onClick={handleWatched}
              >
                {watched ? 'Watched' : 'Mark Watched'}
              </button>
              <Link to={writeReviewHref} className="hf-btn hf-btn--secondary hf-btn--sm hf-btn--write" onClick={onClose}>
                Write Review
              </Link>
              <Link to={reviewsHref} className="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next" onClick={onClose}>
                Read Reviews
              </Link>
              {item.blogId && (
                <Link to={essayHref} className="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next" onClick={onClose}>
                  Related Essay
                </Link>
              )}
              <Link
                to={`/movies/${encodeURIComponent(item.id)}`}
                className="hf-btn hf-btn--ghost hf-btn--sm"
                onClick={onClose}
              >
                Full Details
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
