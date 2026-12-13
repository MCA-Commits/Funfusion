import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PosterArt } from '../components/PosterArt.jsx';
import { useData } from '../context/DataContext.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { catalogApi } from '../services/api.js';
import {
  buildYoutubeSearchUrl,
  getRelatedCatalogVideos,
  getVerifiedVideos
} from '../utils/catalogUtils.js';

export function MovieDetailsPage() {
  const { id } = useParams();
  const {
    catalog,
    getMovieById,
    isInWatchlist,
    isFavourite,
    isWatched,
    toggleWatchlist,
    toggleFavourite,
    toggleWatched,
    loading
  } = useData();
  const { openPlayer } = usePlayer();
  const { showToast } = useToast();

  const [fetchedItem, setFetchedItem] = useState(null);
  const [notFound, setNotFound] = useState(false);

  const catalogMatch = getMovieById(id);
  const item = catalogMatch || fetchedItem;

  useEffect(() => {
    if (catalogMatch || !id) {
      setNotFound(false);
      return;
    }
    let cancelled = false;
    catalogApi
      .getById(id)
      .then((res) => {
        if (cancelled) return;
        if (res && res.item) {
          setFetchedItem(res.item);
          setNotFound(false);
        } else {
          setNotFound(true);
        }
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id, catalogMatch]);

  if (!item) {
    return (
      <main className="hf-main" id="main-content">
        <div className="hf-empty">
          <p>{loading && !notFound ? 'Loading title details…' : 'Title not found in FunFusion catalog.'}</p>
          <Link to="/movies" className="hf-btn hf-btn--secondary hf-btn--sm">
            Back to Catalog
          </Link>
        </div>
      </main>
    );
  }

  const inWatchlist = isInWatchlist(item.id);
  const isFav = isFavourite(item.id);
  const watched = isWatched(item.id);

  const reviewsHref = `/blogs-reviews?q=${encodeURIComponent(item.reviewQuery || item.title)}`;
  const writeReviewHref = `/blogs-reviews?writeReview=1&title=${encodeURIComponent(item.title)}&type=${encodeURIComponent(item.type)}&year=${encodeURIComponent(item.year)}`;
  const essayHref = item.blogId ? `/blogs-reviews?blog=${encodeURIComponent(item.blogId)}` : '/blogs-reviews';

  const verifiedVideos = getVerifiedVideos(item);
  const relatedEntries = getRelatedCatalogVideos(catalog, item, 4);
  const searchTrailerHref = buildYoutubeSearchUrl(item, 'official trailer');
  const searchSongHref = buildYoutubeSearchUrl(item, 'soundtrack songs interview behind the scenes');

  return (
    <main className="hf-main" id="main-content">
      <div style={{ marginBottom: '16px' }}>
        <Link to="/movies" className="hf-btn hf-btn--ghost hf-btn--sm">
          ← Back to Catalog
        </Link>
      </div>

      <section className="hf-modal" style={{ maxWidth: '100%', maxHeight: 'none' }} aria-label={item.title}>
        <div className="hf-modal-hero" style={{ height: '280px' }}>
          <PosterArt item={item} />
          <button
            type="button"
            className="ff-poster-play-trigger"
            aria-label={`Play video preview for ${item.title}`}
            onClick={() => openPlayer(item)}
          />
        </div>

        <div className="hf-modal-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <h1 style={{ margin: 0, fontSize: 'clamp(1.45rem, 3vw, 2rem)' }}>{item.title}</h1>
            <span className="hf-pill-badge hf-pill-badge--gold">
              {item.badge} · ★ {Number(item.rating).toFixed(1)}
            </span>
          </div>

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
              <strong>Genre:</strong> {item.genre}
            </span>
            <span>
              <strong>Year:</strong> {item.year}
            </span>
            <span>
              <strong>Runtime:</strong> {item.duration}
            </span>
          </div>

          <p style={{ margin: 0, color: '#e2e8f0', fontSize: '1rem' }}>{item.synopsis}</p>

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

          <div className="hf-card-actions">
            <button
              type="button"
              className="hf-btn hf-btn--primary hf-btn--sm hf-btn--inspect"
              onClick={() => openPlayer(item)}
            >
              Play Video
            </button>
            <button
              type="button"
              className={`hf-btn hf-btn--secondary hf-btn--sm hf-btn--watchlist${inWatchlist ? ' is-active' : ''}`}
              onClick={() => {
                const active = toggleWatchlist(item.id);
                showToast({
                  message: `${active ? 'Added' : 'Removed'} "${item.title}" ${active ? 'to Watchlist' : 'from Watchlist'}`,
                  onUndo: () => toggleWatchlist(item.id)
                });
              }}
            >
              {inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
            </button>
            <button
              type="button"
              className={`hf-btn hf-btn--secondary hf-btn--sm is-fav hf-btn--fav${isFav ? ' is-active' : ''}`}
              onClick={() => {
                const active = toggleFavourite(item.id);
                showToast({
                  message: `${active ? 'Added' : 'Removed'} "${item.title}" ${active ? 'to Favourites' : 'from Favourites'}`,
                  onUndo: () => toggleFavourite(item.id)
                });
              }}
            >
              {isFav ? 'Favourited' : 'Favourite'}
            </button>
            <button
              type="button"
              className={`hf-btn hf-btn--ghost hf-btn--sm hf-btn--watched${watched ? ' is-active' : ''}`}
              onClick={() => {
                const active = toggleWatched(item.id);
                showToast({
                  message: `${active ? 'Marked' : 'Unmarked'} "${item.title}" ${active ? 'as Watched' : 'from Watched'}`,
                  onUndo: () => toggleWatched(item.id)
                });
              }}
            >
              {watched ? 'Watched' : 'Mark Watched'}
            </button>
            <Link to={writeReviewHref} className="hf-btn hf-btn--secondary hf-btn--sm hf-btn--write">
              Write Review
            </Link>
            <Link to={reviewsHref} className="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next">
              Read Reviews
            </Link>
            {item.blogId && (
              <Link to={essayHref} className="hf-btn hf-btn--ghost hf-btn--sm hf-btn--next">
                Related Essay
              </Link>
            )}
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
                    onClick={() => openPlayer(item, v.youtubeId)}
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
                  <Link
                    key={rel.id}
                    to={`/movies/${encodeURIComponent(rel.id)}`}
                    className="hf-modal-vid-card"
                    style={{ textDecoration: 'none' }}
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
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
