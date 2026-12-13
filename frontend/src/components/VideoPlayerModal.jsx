import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../context/DataContext.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { catalogApi } from '../services/api.js';
import {
  buildYoutubeSearchUrl,
  getLanguages,
  getRelatedCatalogVideos,
  getVerifiedVideos,
  sanitizeYoutubeId
} from '../utils/catalogUtils.js';
import {
  CHAPTERS,
  createAudioEngine,
  drawScene,
  DURATION_SEC,
  getCaptionForTime,
  getLangProfile,
  LANG_DATA,
  PROMO_SEARCH_TOPICS,
  speakText,
  stopSpeech
} from '../utils/playerCanvas.js';
import { PosterArt } from './PosterArt.jsx';

const RELATED_CATS = [
  'All',
  'Trailers & Teasers',
  'Songs & OST',
  'Behind the Scenes',
  'Interviews',
  'Related Picks'
];

function getChapterIndex(sec) {
  let idx = 0;
  for (let i = 0; i < CHAPTERS.length; i++) {
    if (sec >= CHAPTERS[i].start) idx = i;
  }
  return idx;
}

function formatTime(s) {
  const sec = Math.floor(Math.max(0, s));
  return `00:${sec < 10 ? '0' : ''}${sec}`;
}

export function VideoPlayerModal() {
  const { activeItem, requestedYoutubeId, openPlayer, closePlayer } = usePlayer();
  const { catalog } = useData();

  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const loadTimeoutRef = useRef(0);
  const stateRef = useRef({
    elapsedSec: 0,
    isPlaying: false,
    isMuted: false,
    showCaptions: true,
    voiceEnabled: false,
    language: 'English',
    mode: 'preview',
    lastFrameTs: 0,
    lastSpokenChapter: -1,
    scrubFocused: false
  });

  const [mode, setMode] = useState('preview');
  const [verifiedVideos, setVerifiedVideos] = useState([]);
  const [activeVideo, setActiveVideo] = useState(null);
  const [relatedFilter, setRelatedFilter] = useState('All');
  const [ytLoading, setYtLoading] = useState(false);
  const [ytStatusText, setYtStatusText] = useState('Loading privacy-enhanced YouTube player…');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [language, setLanguage] = useState('English');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [activeChapter, setActiveChapter] = useState(0);
  const [supportsCapture, setSupportsCapture] = useState(false);

  const allLangs = useMemo(() => {
    const langs = getLanguages(catalog);
    return langs.length ? langs : Object.keys(LANG_DATA);
  }, [catalog]);

  const relatedCatalog = useMemo(
    () => (activeItem ? getRelatedCatalogVideos(catalog, activeItem, 6) : []),
    [catalog, activeItem]
  );

  const stopResources = useCallback(() => {
    stopSpeech();
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (loadTimeoutRef.current) {
      clearTimeout(loadTimeoutRef.current);
      loadTimeoutRef.current = 0;
    }
    if (videoRef.current) {
      try {
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      } catch {
        // Ignore cleanup errors.
      }
    }
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((t) => t.stop());
      } catch {
        // Ignore track stop errors.
      }
      streamRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.dispose();
      audioRef.current = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    stopResources();
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
    closePlayer();
  }, [closePlayer, stopResources]);

  // Open/close <dialog> and initialize playback when activeItem changes
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!activeItem || !dialog) {
      stopResources();
      if (dialog && dialog.open) dialog.close();
      return undefined;
    }

    stopResources();

    const initialLang =
      activeItem.language && LANG_DATA[activeItem.language] ? activeItem.language : 'English';
    const baseVerified = getVerifiedVideos(activeItem);
    const reqClean = sanitizeYoutubeId(requestedYoutubeId);
    let initialVid = null;
    if (reqClean) {
      initialVid = baseVerified.find((v) => v.youtubeId === reqClean) || {
        youtubeId: reqClean,
        title: `${activeItem.title} — Official Video`,
        category: 'Official Trailer',
        channel: 'YouTube'
      };
    } else if (baseVerified.length > 0) {
      initialVid = baseVerified[0];
    }

    const initialMode = initialVid ? 'youtube' : 'preview';
    setVerifiedVideos(baseVerified);
    setActiveVideo(initialVid);
    setRelatedFilter('All');
    setMode(initialMode);
    setLanguage(initialLang);
    setElapsedSec(0);
    setActiveChapter(0);
    setIsMuted(false);
    setShowCaptions(true);
    setVoiceEnabled(false);
    setIsPlaying(initialMode === 'preview');
    setYtLoading(initialMode === 'youtube');
    setYtStatusText('Loading official video from YouTube…');

    stateRef.current = {
      elapsedSec: 0,
      isPlaying: initialMode === 'preview',
      isMuted: false,
      showCaptions: true,
      voiceEnabled: false,
      language: initialLang,
      mode: initialMode,
      lastFrameTs: performance.now(),
      lastSpokenChapter: -1,
      scrubFocused: false
    };

    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }

    const canvas = canvasRef.current;
    const canCapture = Boolean(canvas && typeof canvas.captureStream === 'function');
    setSupportsCapture(canCapture);

    if (canvas) {
      audioRef.current = createAudioEngine(canCapture, activeItem.genre);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        drawScene(ctx, canvas.width, canvas.height, activeItem, 0, true, initialLang);
      }

      if (initialMode === 'preview' && canCapture && videoRef.current) {
        try {
          const videoStream = canvas.captureStream(30);
          if (audioRef.current?.stream) {
            audioRef.current.stream.getAudioTracks().forEach((t) => videoStream.addTrack(t));
          }
          streamRef.current = videoStream;
          videoRef.current.srcObject = videoStream;
          videoRef.current.muted = false;
          const p = videoRef.current.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              if (videoRef.current) videoRef.current.muted = true;
              stateRef.current.isMuted = true;
              setIsMuted(true);
              videoRef.current?.play().catch(() => {});
            });
          }
        } catch {
          setSupportsCapture(false);
        }
      }

      if (audioRef.current) {
        audioRef.current.setPlaying(initialMode === 'preview', false);
      }
    }

    if (initialMode === 'youtube') {
      loadTimeoutRef.current = window.setTimeout(() => {
        setYtStatusText(
          'YouTube embed taking longer than usual. Use Watch on YouTube ↗ or Offline Preview below.'
        );
      }, 6500);
    }

    // Fetch live server videos (captures TMDB/YouTube sync updates)
    let cancelled = false;
    catalogApi
      .getVideos(activeItem.id)
      .then((data) => {
        if (cancelled || !data || !data.ok) return;
        if (Array.isArray(data.videos) && data.videos.length) {
          setVerifiedVideos(data.videos);
        }
      })
      .catch(() => {});

    const tick = (now) => {
      const st = stateRef.current;
      const dt = Math.min(0.1, (now - st.lastFrameTs) / 1000);
      st.lastFrameTs = now;
      if (st.mode === 'preview' && canvasRef.current) {
        if (st.isPlaying) {
          st.elapsedSec += dt;
          if (st.elapsedSec >= DURATION_SEC) {
            st.elapsedSec = DURATION_SEC;
            st.isPlaying = false;
            setIsPlaying(false);
            stopSpeech();
            if (videoRef.current && !videoRef.current.hidden) {
              try {
                videoRef.current.pause();
              } catch {
                // Ignore pause errors.
              }
            }
            if (audioRef.current) audioRef.current.setPlaying(false, st.isMuted);
          }
        }
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          drawScene(
            ctx,
            canvasRef.current.width,
            canvasRef.current.height,
            activeItem,
            st.elapsedSec,
            st.isPlaying,
            st.language
          );
        }
        setElapsedSec(st.elapsedSec);
        const chapIdx = getChapterIndex(st.elapsedSec);
        setActiveChapter(chapIdx);
        if (st.voiceEnabled && st.isPlaying && chapIdx !== st.lastSpokenChapter) {
          st.lastSpokenChapter = chapIdx;
          speakText(getCaptionForTime(activeItem, st.elapsedSec, st.language), st.language);
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      stopResources();
    };
  }, [activeItem, requestedYoutubeId, stopResources]);

  const loadYoutubeClip = useCallback((videoObj) => {
    if (!videoObj || !sanitizeYoutubeId(videoObj.youtubeId)) return;
    stopSpeech();
    if (audioRef.current) audioRef.current.setPlaying(false, true);
    stateRef.current.isPlaying = false;
    stateRef.current.mode = 'youtube';
    setIsPlaying(false);
    setMode('youtube');
    setActiveVideo(videoObj);
    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {
        // Ignore pause error.
      }
    }
    if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
    setYtStatusText('Loading official video from YouTube…');
    setYtLoading(true);
    loadTimeoutRef.current = window.setTimeout(() => {
      setYtStatusText(
        'YouTube embed taking longer than usual. Use Watch on YouTube ↗ or Offline Preview below.'
      );
    }, 6500);
  }, []);

  const activatePreviewMode = useCallback(() => {
    if (loadTimeoutRef.current) {
      clearTimeout(loadTimeoutRef.current);
      loadTimeoutRef.current = 0;
    }
    setYtLoading(false);
    stateRef.current.mode = 'preview';
    stateRef.current.isPlaying = true;
    stateRef.current.lastFrameTs = performance.now();
    setMode('preview');
    setIsPlaying(true);

    const canvas = canvasRef.current;
    const canCapture = Boolean(canvas && typeof canvas.captureStream === 'function');
    setSupportsCapture(canCapture);

    if (canCapture && videoRef.current) {
      try {
        if (!streamRef.current) {
          const videoStream = canvas.captureStream(30);
          if (audioRef.current?.stream) {
            audioRef.current.stream.getAudioTracks().forEach((t) => videoStream.addTrack(t));
          }
          streamRef.current = videoStream;
          videoRef.current.srcObject = videoStream;
        }
        videoRef.current.muted = stateRef.current.isMuted;
        const p = videoRef.current.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            if (videoRef.current) videoRef.current.muted = true;
            stateRef.current.isMuted = true;
            setIsMuted(true);
            videoRef.current?.play().catch(() => {});
          });
        }
      } catch {
        setSupportsCapture(false);
      }
    }

    if (audioRef.current) {
      audioRef.current.setPlaying(true, stateRef.current.isMuted);
    }
  }, []);

  const syncPlaybackState = useCallback((playing) => {
    stateRef.current.isPlaying = playing;
    stateRef.current.lastFrameTs = performance.now();
    setIsPlaying(playing);
    if (!playing) stopSpeech();
    if (videoRef.current && !videoRef.current.hidden) {
      if (playing) videoRef.current.play().catch(() => {});
      else videoRef.current.pause();
    }
    if (audioRef.current) {
      audioRef.current.setPlaying(playing && stateRef.current.mode === 'preview', stateRef.current.isMuted);
    }
  }, []);

  const searchUrl = useCallback(
    (topic) => {
      if (!activeItem) return 'https://www.youtube.com';
      return buildYoutubeSearchUrl(activeItem, topic);
    },
    [activeItem]
  );

  const watchOnYoutubeUrl = useMemo(() => {
    if (activeVideo && sanitizeYoutubeId(activeVideo.youtubeId)) {
      return `https://www.youtube.com/watch?v=${encodeURIComponent(activeVideo.youtubeId)}`;
    }
    return searchUrl('official trailer');
  }, [activeVideo, searchUrl]);

  const filteredVideos = useMemo(() => {
    return verifiedVideos.filter((v) => {
      if (relatedFilter === 'All') return true;
      if (relatedFilter === 'Trailers & Teasers') return /trailer|teaser/i.test(v.category);
      if (relatedFilter === 'Songs & OST') return /song|ost|music/i.test(v.category);
      if (relatedFilter === 'Behind the Scenes') return /behind|featurette|promo/i.test(v.category);
      if (relatedFilter === 'Interviews') return /interview/i.test(v.category);
      return false;
    });
  }, [verifiedVideos, relatedFilter]);

  const matchingTopics = useMemo(() => {
    return PROMO_SEARCH_TOPICS.filter((t) => {
      if (relatedFilter === 'All') return true;
      if (relatedFilter === 'Trailers & Teasers') return t.filterCat === 'Trailers';
      if (relatedFilter === 'Songs & OST') return t.filterCat === 'Songs';
      if (relatedFilter === 'Behind the Scenes') return t.filterCat === 'BTS';
      if (relatedFilter === 'Interviews') return t.filterCat === 'Interviews';
      return false;
    });
  }, [relatedFilter]);

  const langProfile = getLangProfile(language);
  const showCatalogRelated = relatedFilter === 'All' || relatedFilter === 'Related Picks';

  return (
    <dialog
      ref={dialogRef}
      id="ff-video-player-dialog"
      className="ff-player-dialog"
      aria-labelledby="ffPlayerTitle"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          handleClose();
        }
      }}
    >
      {activeItem && (
        <div className="ff-player-shell">
          <header className="ff-player-head">
            <div className="ff-player-heading">
              <span className="ff-player-eyebrow">
                {activeItem.type} · {activeItem.genre} · {language} · {activeItem.year}
              </span>
              <h1 id="ffPlayerTitle" className="ff-player-title">
                {activeItem.title}
              </h1>
            </div>

            <div className="ff-player-head-actions">
              {activeVideo && (
                <button
                  type="button"
                  className="ff-player-btn ff-player-mode-btn"
                  onClick={() => {
                    if (mode === 'youtube') activatePreviewMode();
                    else loadYoutubeClip(activeVideo);
                  }}
                >
                  {mode === 'youtube' ? 'Switch to Offline Preview' : 'Watch Official Video'}
                </button>
              )}
              <a
                href={watchOnYoutubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ff-player-btn ff-player-trailer-link"
              >
                {activeVideo ? 'Watch on YouTube ↗' : 'Find Official Trailer ↗'}
              </a>
              <button
                type="button"
                className="ff-player-close ff-icon"
                aria-label="Close video player"
                onClick={handleClose}
              />
            </div>
          </header>

          <div className="ff-player-stage">
            <div className="ff-yt-wrap" hidden={mode !== 'youtube'}>
              {ytLoading && (
                <div className="ff-yt-status" aria-live="polite">
                  <span className="ff-yt-spinner" aria-hidden="true" />
                  <span>{ytStatusText}</span>
                </div>
              )}
              <iframe
                className="ff-yt-iframe"
                title={activeVideo?.title || activeItem.title}
                src={
                  mode === 'youtube' && activeVideo
                    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(activeVideo.youtubeId)}?rel=0&modestbranding=1&playsinline=1`
                    : 'about:blank'
                }
                loading="eager"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                onLoad={() => {
                  if (mode === 'youtube') {
                    if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
                    setYtLoading(false);
                  }
                }}
                onError={() => {
                  setYtStatusText(
                    'Embedded video failed to load. Switching to offline preview or use Watch on YouTube ↗.'
                  );
                  setYtLoading(true);
                }}
              />
            </div>

            <video
              ref={videoRef}
              className="ff-player-video"
              controls
              playsInline
              hidden={mode !== 'preview' || !supportsCapture}
              onPause={() => {
                if (stateRef.current.mode === 'preview' && stateRef.current.isPlaying) {
                  stateRef.current.isPlaying = false;
                  setIsPlaying(false);
                  stopSpeech();
                  if (audioRef.current) audioRef.current.setPlaying(false, stateRef.current.isMuted);
                }
              }}
              onPlay={() => {
                if (stateRef.current.mode === 'preview') {
                  if (stateRef.current.elapsedSec >= DURATION_SEC) {
                    stateRef.current.elapsedSec = 0;
                    setElapsedSec(0);
                  }
                  stateRef.current.isPlaying = true;
                  stateRef.current.lastFrameTs = performance.now();
                  setIsPlaying(true);
                  if (audioRef.current) audioRef.current.setPlaying(true, stateRef.current.isMuted);
                }
              }}
              onVolumeChange={(e) => {
                const muted = e.currentTarget.muted;
                stateRef.current.isMuted = muted;
                setIsMuted(muted);
                if (audioRef.current) {
                  audioRef.current.setPlaying(
                    stateRef.current.isPlaying && stateRef.current.mode === 'preview',
                    muted
                  );
                }
              }}
            />

            <canvas
              ref={canvasRef}
              className="ff-player-canvas"
              width={960}
              height={540}
              aria-hidden="true"
              hidden={mode !== 'preview' || supportsCapture}
            />

            <p className="ff-player-captions" aria-live="off" hidden={mode !== 'preview' || !showCaptions}>
              {getCaptionForTime(activeItem, elapsedSec, language)}
            </p>
          </div>

          <div className="ff-player-yt-bar" hidden={mode !== 'youtube'}>
            <span className="ff-player-yt-meta">
              {activeVideo && (
                <>
                  <strong>{activeVideo.category}:</strong> {activeVideo.title} · {activeVideo.channel}
                </>
              )}
            </span>
            <div className="ff-player-yt-bar-actions">
              <button type="button" className="ff-player-btn" onClick={activatePreviewMode}>
                Offline Canvas Preview
              </button>
            </div>
          </div>

          <div className="ff-player-controls" hidden={mode !== 'preview'}>
            <div className="ff-player-scrub-row">
              <label htmlFor="ffPlayerScrub" className="sr-only">
                Seek preview timeline
              </label>
              <input
                id="ffPlayerScrub"
                className="ff-player-scrub"
                type="range"
                min="0"
                max={DURATION_SEC}
                step="0.5"
                value={elapsedSec.toFixed(1)}
                onChange={(e) => {
                  const nextSec = Math.min(DURATION_SEC, Math.max(0, Number(e.target.value) || 0));
                  stateRef.current.elapsedSec = nextSec;
                  stateRef.current.lastSpokenChapter = -1;
                  setElapsedSec(nextSec);
                  setActiveChapter(getChapterIndex(nextSec));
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
                    if (stateRef.current.elapsedSec >= DURATION_SEC) {
                      stateRef.current.elapsedSec = 0;
                      stateRef.current.lastSpokenChapter = -1;
                      setElapsedSec(0);
                    }
                    syncPlaybackState(!stateRef.current.isPlaying);
                  }}
                >
                  {isPlaying ? 'Pause' : elapsedSec >= DURATION_SEC ? 'Replay' : 'Play'}
                </button>

                <button
                  type="button"
                  className="ff-player-btn"
                  onClick={() => {
                    stateRef.current.elapsedSec = 0;
                    stateRef.current.lastSpokenChapter = -1;
                    setElapsedSec(0);
                    syncPlaybackState(true);
                  }}
                >
                  Restart
                </button>

                <button
                  type="button"
                  className="ff-player-btn"
                  aria-pressed={isMuted ? 'true' : 'false'}
                  onClick={() => {
                    const nextMuted = !stateRef.current.isMuted;
                    stateRef.current.isMuted = nextMuted;
                    setIsMuted(nextMuted);
                    if (videoRef.current && !videoRef.current.hidden) {
                      videoRef.current.muted = nextMuted;
                    }
                    if (audioRef.current) {
                      audioRef.current.setPlaying(
                        stateRef.current.isPlaying && stateRef.current.mode === 'preview',
                        nextMuted
                      );
                    }
                  }}
                >
                  {isMuted ? 'Unmute Audio' : 'Mute Audio'}
                </button>

                <button
                  type="button"
                  className="ff-player-btn"
                  aria-pressed={showCaptions ? 'true' : 'false'}
                  onClick={() => {
                    const next = !showCaptions;
                    stateRef.current.showCaptions = next;
                    setShowCaptions(next);
                  }}
                >
                  {showCaptions ? 'Captions: On' : 'Captions: Off'}
                </button>

                <button
                  type="button"
                  className="ff-player-btn"
                  aria-pressed={voiceEnabled ? 'true' : 'false'}
                  onClick={() => {
                    const next = !voiceEnabled;
                    stateRef.current.voiceEnabled = next;
                    stateRef.current.lastSpokenChapter = -1;
                    setVoiceEnabled(next);
                    if (next && stateRef.current.isPlaying) {
                      stateRef.current.lastSpokenChapter = getChapterIndex(stateRef.current.elapsedSec);
                      speakText(
                        getCaptionForTime(activeItem, stateRef.current.elapsedSec, stateRef.current.language),
                        stateRef.current.language
                      );
                    } else {
                      stopSpeech();
                    }
                  }}
                >
                  {voiceEnabled ? 'Voice: On' : 'Voice: Off'}
                </button>

                <select
                  className="ff-player-select"
                  name="playerLanguage"
                  aria-label="Video language"
                  value={language}
                  onChange={(e) => {
                    const nextLang = e.target.value || 'English';
                    stateRef.current.language = nextLang;
                    stateRef.current.lastSpokenChapter = -1;
                    setLanguage(nextLang);
                    if (
                      stateRef.current.mode === 'preview' &&
                      stateRef.current.voiceEnabled &&
                      stateRef.current.isPlaying
                    ) {
                      stateRef.current.lastSpokenChapter = getChapterIndex(stateRef.current.elapsedSec);
                      speakText(
                        getCaptionForTime(activeItem, stateRef.current.elapsedSec, nextLang),
                        nextLang
                      );
                    }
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
                    key={ch.start}
                    type="button"
                    className={`ff-player-chapter${idx === activeChapter ? ' is-active' : ''}`}
                    onClick={() => {
                      stateRef.current.elapsedSec = ch.start;
                      stateRef.current.lastSpokenChapter = -1;
                      setElapsedSec(ch.start);
                      setActiveChapter(idx);
                      syncPlaybackState(true);
                    }}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <section className="ff-player-related" aria-label="Official videos and related clips">
            <div className="ff-related-head">
              <h2 className="ff-related-title">Trailers, Songs, BTS &amp; Related Videos</h2>
              <div className="ff-related-tabs" role="group" aria-label="Filter related videos">
                {RELATED_CATS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`ff-related-tab${relatedFilter === c ? ' is-active' : ''}`}
                    onClick={() => setRelatedFilter(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {filteredVideos.length > 0 || (showCatalogRelated && relatedCatalog.length > 0) ? (
              <div className="ff-related-grid">
                {filteredVideos.map((v) => {
                  const isActive =
                    mode === 'youtube' && activeVideo && activeVideo.youtubeId === v.youtubeId;
                  const thumbUrl = `https://i.ytimg.com/vi/${encodeURIComponent(v.youtubeId)}/mqdefault.jpg`;
                  return (
                    <button
                      key={v.youtubeId}
                      type="button"
                      className={`ff-related-card${isActive ? ' is-active' : ''}`}
                      onClick={() => loadYoutubeClip(v)}
                    >
                      <span className="ff-related-thumb">
                        <img
                          className="ff-poster-img"
                          src={thumbUrl}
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

                {showCatalogRelated &&
                  relatedCatalog.map((entry) => {
                    const rel = entry.item;
                    const hasVid = Boolean(entry.primaryVideo && entry.primaryVideo.youtubeId);
                    return (
                      <button
                        key={rel.id}
                        type="button"
                        className="ff-related-card ff-related-card--catalog"
                        onClick={() => openPlayer(rel)}
                      >
                        <span className="ff-related-thumb ff-related-thumb--catalog">
                          <PosterArt item={rel} />
                          <span className="ff-related-badge">
                            {hasVid ? entry.primaryVideo.category : rel.genre}
                          </span>
                        </span>
                        <span className="ff-related-info">
                          <strong>
                            {rel.title} ({rel.year})
                          </strong>
                          <small>
                            {hasVid
                              ? entry.primaryVideo.channel
                              : `${rel.language} · Interactive Preview`}
                          </small>
                        </span>
                      </button>
                    );
                  })}
              </div>
            ) : (
              <p className="ff-related-empty">
                No pre-verified embeds in this category yet. Use the official YouTube channel searches
                below or configure API keys in <code>.env</code>.
              </p>
            )}

            {matchingTopics.length > 0 && (
              <div className="ff-related-links">
                {matchingTopics.map((t) => (
                  <a
                    key={t.key}
                    href={searchUrl(t.query)}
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
                <strong>00:00 – 00:06 ({language}):</strong> [Genre Score: {activeItem.genre}]{' '}
                {langProfile.presents} — <em>{activeItem.title}</em> ({activeItem.year}).
              </p>
              <p>
                <strong>00:06 – 00:12:</strong> {langProfile.dir} {activeItem.director}.{' '}
                {activeItem.synopsis}
              </p>
              <p>
                <strong>00:12 – 00:18:</strong> {langProfile.cast}:{' '}
                {(activeItem.cast || []).join(', ') || 'featured cast'}. Rated{' '}
                {Number(activeItem.rating).toFixed(1)}/5 ({activeItem.badge}).
              </p>
              <p>
                <strong>00:18 – 00:24:</strong> {langProfile.streaming} — {langProfile.outro}
              </p>
            </div>
          </details>
        </div>
      )}
    </dialog>
  );
}
