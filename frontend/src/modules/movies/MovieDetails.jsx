import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import PosterVisual from '../../components/PosterVisual';
import { useCatalog } from '../../context/CatalogContext';
import { useToast } from '../../context/ToastContext';
import { useWatchlist } from '../../context/WatchlistContext';
import {
  buildYoutubeSearchUrl,
  getRelatedCatalogVideos,
  getVerifiedVideos
} from '../../services/catalogService';

export default function MovieDetails() {
  const { id } = useParams();
  const { items, getById } = useCatalog();
  const { isInWatchlist, isFavourite, isWatched, toggleWatchlist, toggleFavourite, toggleWatched } = useWatchlist();
  const { showToast } = useToast();

  const item = getById(id);

  const verifiedVideos = useMemo(() => (item ? getVerifiedVideos(item) : []), [item]);
  const relatedEntries = useMemo(() => (item ? getRelatedCatalogVideos(items, item, 3) : []), [items, item]);

  if (!item) {
    return (
      <main className="hf-main" id="main-content">
        <div className="hf-empty">
          <h1>Title Not Found</h1>
          <p>The requested movie or series could not be found in the FunFusion catalog.</p>
          <Link to="/movies" className="hf-btn hf-btn--primary hf-btn--sm">
            Back to Movies Catalog
          </Link>
        </div>
      </main>
    );
  }

  const inWatchlist = isInWatchlist(item.id);
  const fav = isFavourite(item.id);
  const watched = isWatched(item.id);

  const writeReviewUrl = `/reviews?writeReview=1&title=${encodeURIComponent(item.title)}&type=${encodeURIComponent(
    item.type
  )}&year=${encodeURIComponent(item.year)}`;
  const readReviewsUrl = `/reviews?q=${encodeURIComponent(item.reviewQuery || item.title)}`;
  const essayUrl = item.blogId ? `/blog?blog=${encodeURIComponent(item.blogId)}` : '/blog';

  const searchTrailerHref = buildYoutubeSearchUrl(item, 'official trailer');
  const searchSongHref = buildYoutubeSearchUrl(item, 'soundtrack songs interview behind the scenes');

  function handleWatchlist() {
    const added = toggleWatchlist(item.id);
    showToast({
      message: `${added ? 'Added' : 'Removed'} "${item.title}" ${added ? 'to Watchlist' : 'from Watchlist'}`,
      onUndo: () => toggleWatchlist(item.id)
    });
  }

  function handleFavourite() {
    const added = toggleFavourite(item.id);
    showToast({
      message: `${added ? 'Added' : 'Removed'} "${item.title}" ${added ? 'to Favourites' : 'from Favourites'}`,
      onUndo: () => toggleFavourite(item.id)
    });
  }

  function handleWatched() {
    const marked = toggleWatched(item.id);
    showToast({
      message: `${marked ? 'Marked' : 'Unmarked'} "${item.title}" ${marked ? 'as Watched' : 'from Watched'}`,
      onUndo: () => toggleWatched(item.id)
    });
  }

  return (
    <main className="hf-main" id="main-content">
      <div style={{ marginBottom: '16px' }}>
        <Link to="/movies" className="hf-btn hf-btn--ghost hf-btn--sm">
          ← Back to Movies Catalog
        </Link>
      </div>

      <article className="hf-detail-card">
        <div className="hf-detail-hero">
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

        <div className="hf-modal-body">
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 3vw, 2.1rem)' }}>{item.title}</h1>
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
              <strong>Score:</strong> ★ {item.rating.toFixed(1)}
            </span>
          </div>

          <p style={{ margin: 0, color: '#e2e8f0', fontSize: '1rem', lineHeight: 1.65 }}>{item.synopsis}</p>

          <div className="hf-modal-meta-row">
            <span>
              <strong>Creator / Director:</strong> {item.director}
            </span>
            <span>
              <strong>Cast:</strong> {(item.cast || []).join(', ')}
            </span>
          </div>

          <div className="hf-tag-list">
            {(item.tags || []).map((tag) => (
              <span key={tag} className="hf-tag">
                {tag}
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
              {verifiedVideos.map((v) => (
                <Link
                  key={v.youtubeId}
                  to={`/player/${encodeURIComponent(item.id)}?yt=${encodeURIComponent(v.youtubeId)}`}
                  className="hf-modal-vid-card"
                >
                  <span className="hf-modal-vid-thumb">
                    <img
                      className="ff-poster-img"
                      src={`https://i.ytimg.com/vi/${encodeURIComponent(v.youtubeId)}/mqdefault.jpg`}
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
                </Link>
              ))}

              {relatedEntries.map((entry) => {
                const rel = entry.item;
                const hasVid = Boolean(entry.primaryVideo && entry.primaryVideo.youtubeId);
                const targetUrl = hasVid
                  ? `/player/${encodeURIComponent(rel.id)}?yt=${encodeURIComponent(entry.primaryVideo.youtubeId)}`
                  : `/movies/${encodeURIComponent(rel.id)}`;
                return (
                  <Link key={rel.id} to={targetUrl} className="hf-modal-vid-card">
                    <span className="hf-modal-vid-thumb">
                      <PosterVisual item={rel} />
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
                  </Link>
                );
              })}
            </div>
          </section>

          <div className="hf-card-actions">
            <Link
              to={`/player/${encodeURIComponent(item.id)}`}
              className="hf-btn hf-btn--primary hf-btn--sm hf-btn--inspect"
            >
              Play Video
            </Link>
            <button
              type="button"
              className={`hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist${inWatchlist ? ' is-active' : ''}`}
              onClick={handleWatchlist}
            >
              {inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
            </button>
            <button
              type="button"
              className={`hf-btn hf-btn--secondary hf-btn--sm is-fav hf-btn--fav${fav ? ' is-active' : ''}`}
              onClick={handleFavourite}
            >
              {fav ? 'Favourited' : 'Favourite'}
            </button>
            <button
              type="button"
              className={`hf-btn hf-btn--ghost hf-btn--sm hf-btn--watched${watched ? ' is-active' : ''}`}
              onClick={handleWatched}
            >
              {watched ? 'Watched' : 'Mark Watched'}
            </button>
            <Link to={writeReviewUrl} className="hf-btn hf-btn--secondary hf-btn--sm hf-btn--write">
              Write Review
            </Link>
            <Link to={readReviewsUrl} className="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next">
              Read Reviews
            </Link>
            {item.blogId && (
              <Link to={essayUrl} className="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next">
                Related Essay
              </Link>
            )}
          </div>
        </div>
      </article>
    </main>
  );
}
