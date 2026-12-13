import { ALL_LANGUAGES, SEED_ITEMS, sanitizeImageUrl, sanitizeYoutubeId } from '../data/catalogData';
import { apiRequest } from './apiClient';

export { ALL_LANGUAGES, SEED_ITEMS, sanitizeImageUrl, sanitizeYoutubeId };

export async function fetchCatalogFromServer() {
  try {
    const data = await apiRequest('/api/catalog', { method: 'GET' });
    if (data && data.ok && Array.isArray(data.items) && data.items.length) {
      return data.items;
    }
    return SEED_ITEMS;
  } catch {
    return SEED_ITEMS;
  }
}

export async function fetchVideosForTitle(itemId) {
  try {
    const data = await apiRequest(`/api/catalog/${encodeURIComponent(itemId)}/videos`, { method: 'GET' });
    return data && data.ok && Array.isArray(data.videos) ? data.videos : [];
  } catch {
    return [];
  }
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

export function getRelatedCatalogVideos(allItems, item, limit = 6) {
  if (!item || !Array.isArray(allItems)) return [];
  return allItems
    .filter((candidate) => {
      if (!candidate || candidate.id === item.id) return false;
      return candidate.genre === item.genre || candidate.language === item.language || getVerifiedVideos(candidate).length > 0;
    })
    .sort((a, b) => {
      const aHas = getVerifiedVideos(a).length > 0 ? 1 : 0;
      const bHas = getVerifiedVideos(b).length > 0 ? 1 : 0;
      const aMatch = (a.genre === item.genre ? 2 : 0) + (a.language === item.language ? 1 : 0);
      const bMatch = (b.genre === item.genre ? 2 : 0) + (b.language === item.language ? 1 : 0);
      return bHas - aHas || bMatch - aMatch || b.rating - a.rating;
    })
    .slice(0, limit)
    .map((candidate) => ({
      item: candidate,
      primaryVideo: getVerifiedVideos(candidate)[0] || null
    }));
}
