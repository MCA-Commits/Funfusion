'use strict';

const { loadDotEnv, getConfig } = require('../server/env.js');
const { createDatabase } = require('../server/db.js');
const { createCatalogService } = require('../server/catalogService.js');

loadDotEnv();

async function main() {
  const cfg = getConfig();
  if (!cfg.tmdbApiKey && !cfg.tmdbAccessToken && !cfg.youtubeApiKey) {
    console.error('No external API keys configured.');
    console.error('Set TMDB_API_KEY (or TMDB_READ_ACCESS_TOKEN) and/or YOUTUBE_API_KEY in .env first.');
    process.exit(1);
  }

  const dbWrapper = createDatabase();
  const catalogService = createCatalogService({
    dbWrapper,
    tmdbApiKey: cfg.tmdbApiKey,
    tmdbAccessToken: cfg.tmdbAccessToken,
    youtubeApiKey: cfg.youtubeApiKey
  });

  const all = catalogService.listCatalog();
  let updated = 0;
  for (const item of all) {
    try {
      const res = await catalogService.syncMovieWithProviders(item.id);
      if (res.ok) {
        updated++;
        console.log(`Synced: ${item.title} (${res.item.videos.length} videos, poster=${Boolean(res.item.posterUrl)})`);
      }
    } catch (err) {
      console.warn(`Skipped ${item.title}: ${err.message}`);
    }
  }
  console.log(`Finished syncing ${updated}/${all.length} titles.`);
  dbWrapper.close();
}

main();
