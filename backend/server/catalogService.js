'use strict';

const https = require('https');
const { createDatabase } = require('./db.js');
const catalogSeed = require('../../frontend/shared/js/catalog.js');

function parseJson(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function mapMovieRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    year: Number(row.release_year),
    genre: row.genre,
    language: row.language,
    rating: Number(row.rating),
    duration: row.duration,
    badge: row.badge,
    director: row.director,
    cast: parseJson(row.cast_json, []),
    tags: parseJson(row.tags_json, []),
    synopsis: row.synopsis,
    posterUrl: row.poster_url || '',
    backdropUrl: row.backdrop_url || '',
    trailerYoutubeId: row.trailer_youtube_id || '',
    videos: parseJson(row.related_videos_json, []),
    palette: parseJson(row.palette_json, { from: '#121723', via: '#1e293b', accent: '#f20c18' }),
    motif: row.motif || 'saturn',
    blogId: row.blog_id || null,
    reviewQuery: row.review_query || row.title,
    tmdbId: row.tmdb_id ? Number(row.tmdb_id) : null,
    source: row.source || 'seed'
  };
}

function fetchHttpsJson(urlString, headers) {
  const url = new URL(urlString);
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: 'GET',
        headers: Object.assign({ Accept: 'application/json' }, headers || {})
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          try {
            const parsed = JSON.parse(text);
            if (res.statusCode >= 200 && res.statusCode < 300) resolve(parsed);
            else reject(new Error(parsed.status_message || (parsed.error && parsed.error.message) || `HTTP ${res.statusCode}`));
          } catch {
            reject(new Error(`Invalid upstream JSON (${res.statusCode})`));
          }
        });
      }
    );
    req.setTimeout(10000, () => req.destroy(new Error('External API request timeout')));
    req.on('error', reject);
    req.end();
  });
}

function mapTmdbVideoCategory(typeStr) {
  const t = String(typeStr || '').toLowerCase();
  if (t.includes('trailer')) return 'Official Trailer';
  if (t.includes('teaser')) return 'Official Teaser';
  if (t.includes('behind') || t.includes('featurette')) return 'Behind the Scenes';
  if (t.includes('clip')) return 'Promotional Clip';
  return 'Promotional';
}

/**
 * SQLite-backed Movie & Series Catalog service with optional TMDB and YouTube Data API v3 sync.
 */
function createCatalogService(options) {
  const opts = options || {};
  const dbWrapper = opts.dbWrapper || createDatabase({ dbPath: opts.dbPath });
  const db = dbWrapper.db;
  const runTransaction = dbWrapper.runTransaction;
  const tmdbApiKey = String(opts.tmdbApiKey || '').trim();
  const tmdbAccessToken = String(opts.tmdbAccessToken || '').trim();
  const youtubeApiKey = String(opts.youtubeApiKey || '').trim();

  function ensureSeeded() {
    if (dbWrapper.hasMigration('seed_movies_catalog_v1')) return;
    const items = catalogSeed.SEED_ITEMS || catalogSeed.getAll();
    const now = Date.now();

    runTransaction(db, () => {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO movies (
          id, title, type, release_year, genre, language, rating, duration, badge,
          director, cast_json, tags_json, synopsis, poster_url, backdrop_url,
          trailer_youtube_id, related_videos_json, palette_json, motif,
          blog_id, review_query, tmdb_id, source, sort_order, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      items.forEach((item, idx) => {
        stmt.run(
          item.id,
          item.title,
          item.type,
          Number(item.year) || 2025,
          item.genre,
          item.language || 'English',
          Number(item.rating) || 4.5,
          item.duration || '2h',
          item.badge || 'Featured',
          item.director || 'FunFusion Studio',
          JSON.stringify(item.cast || []),
          JSON.stringify(item.tags || []),
          item.synopsis || '',
          item.posterUrl || '',
          item.backdropUrl || '',
          item.trailerYoutubeId || '',
          JSON.stringify(item.videos || []),
          JSON.stringify(item.palette || {}),
          item.motif || 'saturn',
          item.blogId || null,
          item.reviewQuery || item.title,
          item.tmdbId ? Number(item.tmdbId) : null,
          'seed',
          idx,
          now
        );
      });
      dbWrapper.markMigration('seed_movies_catalog_v1');
    });
  }

  ensureSeeded();

  function listCatalog(filters) {
    const f = filters || {};
    let rows = db.prepare('SELECT * FROM movies ORDER BY sort_order ASC, rowid ASC').all().map(mapMovieRow);

    if (f.type && f.type !== 'All') {
      rows = rows.filter((m) => m.type === f.type);
    }
    if (f.genre && f.genre !== 'All') {
      rows = rows.filter((m) => m.genre === f.genre);
    }
    if (f.language && f.language !== 'All') {
      rows = rows.filter((m) => m.language === f.language);
    }
    if (f.search) {
      const q = String(f.search).trim().toLowerCase();
      rows = rows.filter((m) => {
        const hay = [m.title, m.genre, m.language, m.director, m.synopsis, ...(m.cast || []), ...(m.tags || [])]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }

    if (f.sort === 'rated') {
      rows.sort((a, b) => b.rating - a.rating || b.year - a.year);
    } else if (f.sort === 'newest') {
      rows.sort((a, b) => b.year - a.year || b.rating - a.rating);
    }
    return rows;
  }

  function getMovieById(id) {
    const row = db.prepare('SELECT * FROM movies WHERE id = ?').get(String(id || ''));
    return mapMovieRow(row);
  }

  function getVideosForMovie(id) {
    const movie = getMovieById(id);
    if (!movie) return null;

    const directVideos = catalogSeed.getVerifiedVideos(movie);
    const relatedMovies = listCatalog().filter(
      (candidate) =>
        candidate.id !== movie.id &&
        (candidate.genre === movie.genre || candidate.language === movie.language || candidate.videos.length > 0)
    );
    const relatedCatalogVideos = relatedMovies
      .sort((a, b) => {
        const scoreA = (a.videos.length ? 10 : 0) + (a.genre === movie.genre ? 2 : 0) + (a.language === movie.language ? 1 : 0);
        const scoreB = (b.videos.length ? 10 : 0) + (b.genre === movie.genre ? 2 : 0) + (b.language === movie.language ? 1 : 0);
        return scoreB - scoreA || b.rating - a.rating;
      })
      .slice(0, 6)
      .map((m) => ({
        movieId: m.id,
        title: m.title,
        year: m.year,
        genre: m.genre,
        language: m.language,
        primaryVideo: (m.videos && m.videos[0]) || null
      }));

    return {
      movieId: movie.id,
      title: movie.title,
      tmdbConfigured: Boolean(tmdbApiKey || tmdbAccessToken),
      youtubeConfigured: Boolean(youtubeApiKey),
      videos: directVideos,
      relatedCatalogVideos
    };
  }

  function tmdbRequest(endpointPath, params) {
    const url = new URL(`https://api.themoviedb.org/3${endpointPath}`);
    const searchParams = Object.assign({}, params || {});
    const headers = {};
    if (tmdbAccessToken) {
      headers.Authorization = `Bearer ${tmdbAccessToken}`;
    } else if (tmdbApiKey) {
      searchParams.api_key = tmdbApiKey;
    }
    Object.keys(searchParams).forEach((k) => url.searchParams.set(k, String(searchParams[k])));
    return fetchHttpsJson(url.toString(), headers);
  }

  /**
   * Enrich a stored movie or series from TMDB v3 & optional YouTube Data API v3 when configured.
   */
  async function syncMovieWithProviders(movieId) {
    const movie = getMovieById(movieId);
    if (!movie) {
      return { ok: false, status: 404, error: 'Catalog item not found.' };
    }
    if (!tmdbApiKey && !tmdbAccessToken && !youtubeApiKey) {
      return {
        ok: false,
        status: 501,
        error: 'External media providers are not configured. Set TMDB_API_KEY (or TMDB_READ_ACCESS_TOKEN) and/or YOUTUBE_API_KEY in .env.'
      };
    }

    let nextPosterUrl = movie.posterUrl;
    let nextBackdropUrl = movie.backdropUrl;
    let nextSynopsis = movie.synopsis;
    let nextTmdbId = movie.tmdbId;
    const mergedVideos = [...(movie.videos || [])];
    const seenIds = new Set(mergedVideos.map((v) => v.youtubeId));

    if (tmdbApiKey || tmdbAccessToken) {
      const kind = movie.type === 'TV Shows' ? 'tv' : 'movie';
      let targetTmdbId = movie.tmdbId;

      if (!targetTmdbId) {
        const searchRes = await tmdbRequest(`/search/${kind}`, { query: movie.title, language: 'en-US' });
        const best = Array.isArray(searchRes.results) ? searchRes.results[0] : null;
        if (best && best.id) targetTmdbId = best.id;
      }

      if (targetTmdbId) {
        const details = await tmdbRequest(`/${kind}/${targetTmdbId}`, {
          append_to_response: 'videos',
          language: 'en-US'
        });
        nextTmdbId = Number(details.id) || targetTmdbId;
        if (details.poster_path) nextPosterUrl = `https://image.tmdb.org/t/p/w500${details.poster_path}`;
        if (details.backdrop_path) nextBackdropUrl = `https://image.tmdb.org/t/p/w780${details.backdrop_path}`;
        if (details.overview && details.overview.length > 20) nextSynopsis = details.overview;

        const tmdbVideos = (details.videos && Array.isArray(details.videos.results)) ? details.videos.results : [];
        tmdbVideos.forEach((v) => {
          if (v && v.site === 'YouTube' && catalogSeed.sanitizeYoutubeId(v.key) && !seenIds.has(v.key)) {
            seenIds.add(v.key);
            mergedVideos.push({
              youtubeId: v.key,
              title: v.name || `${movie.title} Promotional Video`,
              category: mapTmdbVideoCategory(v.type),
              channel: v.official ? 'Official Studio Channel (TMDB)' : 'YouTube'
            });
          }
        });
      }
    }

    if (youtubeApiKey) {
      const queries = [
        { q: `${movie.title} ${movie.year} official trailer`, category: 'Official Trailer' },
        { q: `${movie.title} interview cast featurette`, category: 'Interview' }
      ];
      for (const spec of queries) {
        const ytUrl = new URL('https://www.googleapis.com/youtube/v3/search');
        ytUrl.searchParams.set('part', 'snippet');
        ytUrl.searchParams.set('type', 'video');
        ytUrl.searchParams.set('videoEmbeddable', 'true');
        ytUrl.searchParams.set('maxResults', '2');
        ytUrl.searchParams.set('q', spec.q);
        ytUrl.searchParams.set('key', youtubeApiKey);
        const ytRes = await fetchHttpsJson(ytUrl.toString());
        const ytItems = Array.isArray(ytRes.items) ? ytRes.items : [];
        ytItems.forEach((entry) => {
          const vidId = entry && entry.id && entry.id.videoId;
          if (catalogSeed.sanitizeYoutubeId(vidId) && !seenIds.has(vidId)) {
            seenIds.add(vidId);
            mergedVideos.push({
              youtubeId: vidId,
              title: (entry.snippet && entry.snippet.title) || movie.title,
              category: spec.category,
              channel: (entry.snippet && entry.snippet.channelTitle) || 'YouTube'
            });
          }
        });
      }
    }

    const nextTrailerId = movie.trailerYoutubeId || (mergedVideos[0] ? mergedVideos[0].youtubeId : '');
    const now = Date.now();
    runTransaction(db, () => {
      db.prepare(`
        UPDATE movies
        SET poster_url = ?, backdrop_url = ?, synopsis = ?, tmdb_id = ?,
            trailer_youtube_id = ?, related_videos_json = ?, source = 'tmdb-synced', updated_at = ?
        WHERE id = ?
      `).run(
        nextPosterUrl || '',
        nextBackdropUrl || '',
        nextSynopsis,
        nextTmdbId || null,
        nextTrailerId,
        JSON.stringify(mergedVideos),
        now,
        movie.id
      );
    });

    return { ok: true, status: 200, item: getMovieById(movie.id) };
  }

  return {
    dbWrapper,
    listCatalog,
    getMovieById,
    getVideosForMovie,
    syncMovieWithProviders,
    getProviderStatus: () => ({
      tmdbConfigured: Boolean(tmdbApiKey || tmdbAccessToken),
      youtubeConfigured: Boolean(youtubeApiKey)
    })
  };
}

module.exports = {
  createCatalogService
};
