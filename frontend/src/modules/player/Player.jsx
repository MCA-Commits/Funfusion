import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import PosterVisual from '../../components/PosterVisual';
import { useCatalog } from '../../context/CatalogContext';
import {
  buildYoutubeSearchUrl,
  fetchVideosForTitle,
  getRelatedCatalogVideos,
  getVerifiedVideos,
  sanitizeYoutubeId
} from '../../services/catalogService';
import {
  CHAPTERS,
  DURATION_SEC,
  LANG_DATA,
  PROMO_SEARCH_TOPICS,
  createAudioEngine,
  drawScene,
  getCaptionForTime,
  getLangProfile,
  speakText,
  stopSpeech
} from '../../utils/playerCanvas';

function formatTime(s) {
  const sec = Math.floor(Math.max(0, s));
  return `00:${sec < 10 ? '0' : ''}${sec}`;
}

function getChapterIndex(sec) {
  let idx = 0;
  for (let i = 0; i < CHAPTERS.length; i++) {
    if (sec >= CHAPTERS[i].start) idx = i;
  }
  return idx;
}

export default function Player() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { items, languages, getById } = useCatalog();

  const item = getById(id);
  const requestedYt = sanitizeYoutubeId(searchParams.get('yt'));

  const [serverVideos, setServerVideos] = useState([]);
  const verifiedVideos = useMemo(() => {
    if (!item) return [];
    return serverVideos.length ? serverVideos : getVerifiedVideos(item);
  }, [item, serverVideos]);

  const initialVideo = useMemo(() => {
    if (!item) return null;
    if (requestedYt) {
      return (
        verifiedVideos.find((v) => v.youtubeId === requestedYt) || {
          youtubeId: requestedYt,
          title: `${item.title} — Official Video`,
          category: 'Official Trailer',
          channel: 'YouTube'
        }
      );
    }
    return verifiedVideos[0] || null;
  }, [item, requestedYt, verifiedVideos]);

  const [mode, setMode] = useState(() => (initialVideo ? 'youtube' : 'preview'));
  const [activeVideo, setActiveVideo] = useState(initialVideo);
  const [ytLoading, setYtLoading] = useState(Boolean(initialVideo));
  const [ytStatusText, setYtStatusText] = useState('Loading official video from YouTube…');
  const [relatedFilter, setRelatedFilter] = useState('All');

  const allLangs = languages.length ? languages : Object.keys(LANG_DATA);
  const defaultLang = item && item.language && LANG_DATA[item.language] ? item.language : 'English';
  const [language, setLanguage] = useState(defaultLang);
  const [isPlaying, setIsPlaying] = useState(!initialVideo);
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const elapsedRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const langRef = useRef(language);
  const lastSpokenChapterRef = useRef(-1);

  isPlayingRef.current = isPlaying;
  langRef.current = language;

  useEffect(() => {
    if (!item) return undefined;
    let active = true;
    setServerVideos([]);
    const nextDefaultLang = item.language && LANG_DATA[item.language] ? item.language : 'English';
    setLanguage(nextDefaultLang);

    const vids = getVerifiedVideos(item);
    const chosen = requestedYt
      ? vids.find((v) => v.youtubeId === requestedYt) || {
          youtubeId: requestedYt,
          title: `${item.title} — Official Video`,
          category: 'Official Trailer',
          channel: 'YouTube'
        }
      : vids[0] || null;
    setActiveVideo(chosen);
    setMode(chosen ? 'youtube' : 'preview');
    setYtLoading(Boolean(chosen));
    setIsPlaying(!chosen);
    elapsedRef.current = 0;
    setElapsedSec(0);
    lastSpokenChapterRef.current = -1;

    fetchVideosForTitle(item.id).then((fetched) => {
      if (active && fetched.length) {
        setServerVideos(fetched);
      }
    });

    return () => {
      active = false;
      stopSpeech();
    };
  }, [item, requestedYt]);

  useEffect(() => {
    if (!item || mode !== 'preview') {
      if (audioRef.current) {
        audioRef.current.setPlaying(false, true);
      }
      return undefined;
    }

    if (!audioRef.current) {
      audioRef.current = createAudioEngine(false, item.genre);
    }
    if (audioRef.current) {
      audioRef.current.setPlaying(isPlaying, isMuted);
    }

    let rafId = 0;
    let lastTs = performance.now();

    function tick(now) {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      if (isPlayingRef.current) {
        elapsedRef.current += dt;
        if (elapsedRef.current >= DURATION_SEC) {
          elapsedRef.current = DURATION_SEC;
          isPlayingRef.current = false;
          setIsPlaying(false);
        }
        setElapsedSec(elapsedRef.current);
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          drawScene(ctx, canvas.width, canvas.height, item, elapsedRef.current, isPlayingRef.current, langRef.current);
        }
      }
      const activeIdx = getChapterIndex(elapsedRef.current);
      if (voiceEnabled && isPlayingRef.current && activeIdx !== lastSpokenChapterRef.current) {
        lastSpokenChapterRef.current = activeIdx;
        speakText(getCaptionForTime(item, elapsedRef.current, langRef.current), langRef.current);
      }
      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [item, mode, isPlaying, isMuted, voiceEnabled, language]);

  useEffect(() => {
    return () => {
      stopSpeech();
      if (audioRef.current) {
        audioRef.current.dispose();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (mode !== 'youtube' || !ytLoading) return undefined;
    const t = window.setTimeout(() => {
      setYtStatusText('YouTube embed taking longer than usual. Use Watch on YouTube ↗ or Offline Preview below.');
    }, 6500);
    return () => window.clearTimeout(t);
  }, [mode, ytLoading, activeVideo]);

  const relatedCatalog = useMemo(() => getRelatedCatalogVideos(items, item, 6), [items, item]);

  if (!item) {
    return (
      <main className="hf-main" id="main-content">
        <div className="hf-empty">
          <h1>Video Player — Title Not Found</h1>
          <p>We could not find that movie or series in the catalog.</p>
          <Link to="/movies" className="hf-btn hf-btn--primary hf-btn--sm">
            Browse Movies Catalog
          </Link>
        </div>
      </main>
    );
  }

  const trailerWatchUrl =
    activeVideo && sanitizeYoutubeId(activeVideo.youtubeId)
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(activeVideo.youtubeId)}`
      : buildYoutubeSearchUrl(item, 'official trailer');

  const embedUrl =
    mode === 'youtube' && activeVideo && sanitizeYoutubeId(activeVideo.youtubeId)
      ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(activeVideo.youtubeId)}?rel=0&modestbranding=1&playsinline=1`
      : '';

  const filteredVideos = verifiedVideos.filter((v) => {
    if (relatedFilter === 'All') return true;
    if (relatedFilter === 'Trailers & Teasers') return /trailer|teaser/i.test(v.category);
    if (relatedFilter === 'Songs & OST') return /song|ost|music/i.test(v.category);
    if (relatedFilter === 'Behind the Scenes') return /behind|featurette|promo/i.test(v.category);
    if (relatedFilter === 'Interviews') return /interview/i.test(v.category);
    return false;
  });

  const matchingTopics = PROMO_SEARCH_TOPICS.filter((t) => {
    if (relatedFilter === 'All') return true;
    if (relatedFilter === 'Trailers & Teasers') return t.filterCat === 'Trailers';
    if (relatedFilter === 'Songs & OST') return t.filterCat === 'Songs';
    if (relatedFilter === 'Behind the Scenes') return t.filterCat === 'BTS';
    if (relatedFilter === 'Interviews') return t.filterCat === 'Interviews';
    return false;
  });

  const langProfile = getLangProfile(language);
  const activeChapterIdx = getChapterIndex(elapsedSec);

  return (
    <main className="hf-main" id="main-content">
      <div style={{ marginBottom: '14px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <Link to={`/movies/${encodeURIComponent(item.id)}`} className="hf-btn hf-btn--ghost hf-btn--sm">
          ← Back to {item.title} Details
        </Link>
        <Link to="/movies" className="hf-btn hf-btn--ghost hf-btn--sm">
          Browse Catalog
        </Link>
      </div>

      <section className="ff-player-page-shell" aria-label={`Video Player for ${item.title}`}>
        <header className="ff-player-head">
          <div className="ff-player-heading">
            <span className="ff-player-eyebrow">
              {item.type} · {item.genre} · {language} · {item.year}
            </span>
            <h1 className="ff-player-title">{item.title}</h1>
          </div>
          <div className="ff-player-head-actions">
            {activeVideo && (
              <button
                type="button"
                className="ff-player-btn ff-player-mode-btn"
                onClick={() => {
                  if (mode === 'youtube') {
                    stopSpeech();
                    setMode('preview');
                    setIsPlaying(true);
                  } else {
                    setMode('youtube');
                    setIsPlaying(false);
                    setYtLoading(true);
                    setYtStatusText('Loading official video from YouTube…');
                  }
                }}
              >
                {mode === 'youtube' ? 'Switch to Offline Preview' : 'Watch Official Video'}
              </button>
            )}
            <a
              href={trailerWatchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ff-player-btn ff-player-trailer-link"
            >
              {activeVideo ? 'Watch on YouTube ↗' : 'Find Official Trailer ↗'}
            </a>
          </div>
        </header>

        <div className="ff-player-stage">
          {mode === 'youtube' && embedUrl ? (
            <div className="ff-yt-wrap">
              {ytLoading && (
                <div className="ff-yt-status" aria-live="polite">
                  <span className="ff-yt-spinner" aria-hidden="true" />
                  <span>{ytStatusText}</span>
                </div>
              )}
              <iframe
                className="ff-yt-iframe"
                src={embedUrl}
                title={activeVideo?.title || item.title}
                loading="eager"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                onLoad={() => setYtLoading(false)}
                onError={() => {
                  setYtLoading(true);
                  setYtStatusText('Embedded video failed to load. Switching to offline preview or use Watch on YouTube ↗.');
                }}
              />
            </div>
          ) : (
            <>
              <canvas ref={canvasRef} className="ff-player-canvas" width={960} height={540} aria-hidden="true" />
              {showCaptions && (
                <p className="ff-player-captions" aria-live="off">
                  {getCaptionForTime(item, elapsedSec, language)}
                </p>
              )}
            </>
          )}
        </div>

        {mode === 'youtube' && activeVideo && (
          <div className="ff-player-yt-bar">
            <span className="ff-player-yt-meta">
              <strong>{activeVideo.category}:</strong> {activeVideo.title} · {activeVideo.channel}
            </span>
            <div className="ff-player-yt-bar-actions">
              <button
                type="button"
                className="ff-player-btn"
                onClick={() => {
                  setMode('preview');
                  setIsPlaying(true);
                }}
              >
                Offline Canvas Preview
              </button>
            </div>
          </div>
        )}

        {mode === 'preview' && (
          <div className="ff-player-controls">
            <div className="ff-player-scrub-row">
              <label htmlFor="ffPlayerScrub" className="sr-only">
                Seek preview timeline
              </label>
              <input
                id="ffPlayerScrub"
                className="ff-player-scrub"
                type="range"
                min={0}
                max={DURATION_SEC}
                step={0.5}
                value={elapsedSec}
                onChange={(e) => {
                  const val = Math.min(DURATION_SEC, Math.max(0, Number(e.target.value) || 0));
                  elapsedRef.current = val;
                  setElapsedSec(val);
                  lastSpokenChapterRef.current = -1;
                }}
              />
              <span className="ff-player-time">
                {formatTime(elapsedSec)} / 00:{DURATION_SEC}
              </span>
            </div>

            <div className="ff-player-controls-row">
              <div className="ff-player-transport">
                <button
                  type="button"
                  className="ff-player-btn ff-player-btn--primary"
                  aria-pressed={isPlaying ? 'true' : 'false'}
                  onClick={() => {
                    if (elapsedRef.current >= DURATION_SEC) {
                      elapsedRef.current = 0;
                      setElapsedSec(0);
                      lastSpokenChapterRef.current = -1;
                    }
                    setIsPlaying((p) => !p);
                  }}
                >
                  {isPlaying ? 'Pause' : elapsedSec >= DURATION_SEC ? 'Replay' : 'Play'}
                </button>
                <button
                  type="button"
                  className="ff-player-btn"
                  onClick={() => {
                    elapsedRef.current = 0;
                    setElapsedSec(0);
                    lastSpokenChapterRef.current = -1;
                    setIsPlaying(true);
                  }}
                >
                  Restart
                </button>
                <button
                  type="button"
                  className="ff-player-btn"
                  aria-pressed={isMuted ? 'true' : 'false'}
                  onClick={() => setIsMuted((m) => !m)}
                >
                  {isMuted ? 'Unmute Audio' : 'Mute Audio'}
                </button>
                <button
                  type="button"
                  className="ff-player-btn"
                  aria-pressed={showCaptions ? 'true' : 'false'}
                  onClick={() => setShowCaptions((c) => !c)}
                >
                  {showCaptions ? 'Captions: On' : 'Captions: Off'}
                </button>
                <button
                  type="button"
                  className="ff-player-btn"
                  aria-pressed={voiceEnabled ? 'true' : 'false'}
                  onClick={() => {
                    const next = !voiceEnabled;
                    setVoiceEnabled(next);
                    lastSpokenChapterRef.current = -1;
                    if (!next) stopSpeech();
                  }}
                >
                  {voiceEnabled ? 'Voice: On' : 'Voice: Off'}
                </button>
                <select
                  className="ff-player-select"
                  value={language}
                  aria-label="Video language"
                  onChange={(e) => {
                    setLanguage(e.target.value);
                    lastSpokenChapterRef.current = -1;
                  }}
                >
                  {allLangs.map((l) => (
                    <option key={l} value={l}>
                      {getLangProfile(l).native}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ff-player-chapters" role="group" aria-label="Preview chapters">
                {CHAPTERS.map((ch, idx) => (
                  <button
                    key={ch.label}
                    type="button"
                    className={`ff-player-chapter${idx === activeChapterIdx ? ' is-active' : ''}`}
                    onClick={() => {
                      elapsedRef.current = ch.start;
                      setElapsedSec(ch.start);
                      lastSpokenChapterRef.current = -1;
                      setIsPlaying(true);
                    }}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <section className="ff-player-related" aria-label="Official videos and related clips">
          <div className="ff-related-head">
            <h2 className="ff-related-title">Trailers, Songs, BTS &amp; Related Videos</h2>
            <div className="ff-related-tabs" role="group" aria-label="Filter related videos">
              {['All', 'Trailers & Teasers', 'Songs & OST', 'Behind the Scenes', 'Interviews', 'Related Picks'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`ff-related-tab${relatedFilter === cat ? ' is-active' : ''}`}
                    onClick={() => setRelatedFilter(cat)}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
          </div>

          {filteredVideos.length ||
          ((relatedFilter === 'All' || relatedFilter === 'Related Picks') && relatedCatalog.length) ? (
            <div className="ff-related-grid">
              {filteredVideos.map((v) => {
                const isActive = mode === 'youtube' && activeVideo && activeVideo.youtubeId === v.youtubeId;
                return (
                  <button
                    key={v.youtubeId}
                    type="button"
                    className={`ff-related-card${isActive ? ' is-active' : ''}`}
                    onClick={() => {
                      setActiveVideo(v);
                      setMode('youtube');
                      setIsPlaying(false);
                      setYtLoading(true);
                      setYtStatusText('Loading official video from YouTube…');
                    }}
                  >
                    <span className="ff-related-thumb">
                      <img
                        className="ff-poster-img"
                        src={`https://i.ytimg.com/vi/${encodeURIComponent(v.youtubeId)}/mqdefault.jpg`}
                        alt={v.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                      <span className="ff-related-badge">{v.category}</span>
                    </span>
                    <span className="ff-related-info">
                      <strong>{v.title}</strong>
                      <small>{v.channel}</small>
                    </span>
                  </button>
                );
              })}

              {(relatedFilter === 'All' || relatedFilter === 'Related Picks') &&
                relatedCatalog.map((entry) => {
                  const rel = entry.item;
                  const hasVid = Boolean(entry.primaryVideo && entry.primaryVideo.youtubeId);
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      className="ff-related-card ff-related-card--catalog"
                      onClick={() => navigate(`/player/${encodeURIComponent(rel.id)}`)}
                    >
                      <span className="ff-related-thumb ff-related-thumb--catalog">
                        <PosterVisual item={rel} />
                        <span className="ff-related-badge">
                          {hasVid ? entry.primaryVideo.category : rel.genre}
                        </span>
                      </span>
                      <span className="ff-related-info">
                        <strong>
                          {rel.title} ({rel.year})
                        </strong>
                        <small>
                          {hasVid ? entry.primaryVideo.channel : `${rel.language} · Interactive Preview`}
                        </small>
                      </span>
                    </button>
                  );
                })}
            </div>
          ) : (
            <p className="ff-related-empty">
              No pre-verified embeds in this category yet. Use the official YouTube channel searches below.
            </p>
          )}

          {matchingTopics.length > 0 && (
            <div className="ff-related-links">
              {matchingTopics.map((t) => (
                <a
                  key={t.key}
                  href={buildYoutubeSearchUrl(item, t.query)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ff-related-link-chip"
                >
                  {t.key} on YouTube ↗
                </a>
              ))}
            </div>
          )}
        </section>

        <details className="ff-player-transcript">
          <summary>View Interactive Preview Transcript</summary>
          <div className="ff-player-transcript-body">
            <p>
              <strong>00:00 – 00:06 ({language}):</strong> [Genre Score: {item.genre}] {langProfile.presents} —{' '}
              <em>{item.title}</em> ({item.year}).
            </p>
            <p>
              <strong>00:06 – 00:12:</strong> {langProfile.dir} {item.director}. {item.synopsis}
            </p>
            <p>
              <strong>00:12 – 00:18:</strong> {langProfile.cast}: {(item.cast || []).join(', ') || 'featured cast'}.
              Rated {item.rating.toFixed(1)}/5 ({item.badge}).
            </p>
            <p>
              <strong>00:18 – 00:24:</strong> {langProfile.streaming} — {langProfile.outro}
            </p>
          </div>
        </details>
      </section>
    </main>
  );
}
