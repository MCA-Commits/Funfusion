export const ALL_LANGUAGES = [
  'English',
  'Tamil',
  'Hindi',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Korean',
  'Japanese',
  'Spanish',
  'French'
];

export function sanitizeImageUrl(rawUrl) {
  const val = String(rawUrl || '').trim();
  if (!val) return '';
  if (
    /^https:\/\//i.test(val) ||
    /^http:\/\//i.test(val) ||
    /^\/[^/]/.test(val) ||
    /^\.\//.test(val) ||
    /^\.\.\//.test(val)
  ) {
    return val;
  }
  return '';
}

export function sanitizeYoutubeId(rawId) {
  const val = String(rawId || '').trim();
  return /^[A-Za-z0-9_-]{11}$/.test(val) ? val : '';
}

export function getVerifiedVideos(item) {
  if (!item) return [];
  const raw = Array.isArray(item.videos) ? item.videos.slice() : [];
  const seen = new Set();
  const out = [];
  raw.forEach((v) => {
    const yid = sanitizeYoutubeId(v && v.youtubeId);
    if (!yid || seen.has(yid)) return;
    seen.add(yid);
    out.push({
      youtubeId: yid,
      title: String(v.title || item.title),
      category: String(v.category || 'Official Trailer'),
      channel: String(v.channel || 'Official Channel')
    });
  });
  const primaryId = sanitizeYoutubeId(item.trailerYoutubeId);
  if (primaryId && !seen.has(primaryId)) {
    out.unshift({
      youtubeId: primaryId,
      title: `${item.title} — Official Trailer`,
      category: 'Official Trailer',
      channel: 'Official Channel'
    });
  }
  return out;
}

export function buildYoutubeSearchUrl(item, topicLabel) {
  const lang = item && item.language && item.language !== 'English' ? ` ${item.language}` : '';
  const q = `${item ? item.title : ''} ${item ? item.year : ''}${lang} ${topicLabel}`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q.trim())}`;
}

export function getRelatedCatalogVideos(items, item, limit = 6) {
  if (!item || !Array.isArray(items)) return [];
  const max = Number(limit) || 6;
  return items
    .filter((candidate) => {
      if (!candidate || candidate.id === item.id) return false;
      return (
        candidate.genre === item.genre ||
        candidate.language === item.language ||
        getVerifiedVideos(candidate).length > 0
      );
    })
    .sort((a, b) => {
      const aHas = getVerifiedVideos(a).length > 0 ? 1 : 0;
      const bHas = getVerifiedVideos(b).length > 0 ? 1 : 0;
      const aMatch = (a.genre === item.genre ? 2 : 0) + (a.language === item.language ? 1 : 0);
      const bMatch = (b.genre === item.genre ? 2 : 0) + (b.language === item.language ? 1 : 0);
      return bHas - aHas || bMatch - aMatch || b.rating - a.rating;
    })
    .slice(0, max)
    .map((candidate) => {
      const vids = getVerifiedVideos(candidate);
      return {
        item: candidate,
        primaryVideo: vids[0] || null
      };
    });
}

export function uniqueList(seed, items, field) {
  const seen = new Set();
  const out = [];
  seed.concat((items || []).map((i) => (typeof field === 'string' ? i[field] : null))).forEach((val) => {
    if (val && !seen.has(val)) {
      seen.add(val);
      out.push(val);
    }
  });
  return out;
}

export function getGenres(items) {
  return uniqueList([], items, 'genre');
}

export function getLanguages(items) {
  return uniqueList(ALL_LANGUAGES, items, 'language');
}
