'use strict';

const fs = require('fs');
const path = require('path');
const { createDatabase, DEFAULT_DB_PATH, DEFAULT_BACKUP_DIR, backupFileIfExists } = require('../server/db.js');
const { createAuthService } = require('../server/authService.js');
const { createDataService } = require('../server/dataService.js');
const { createCatalogService } = require('../server/catalogService.js');

function main() {
  if (fs.existsSync(DEFAULT_DB_PATH)) {
    const preUpgradeBackup = backupFileIfExists(DEFAULT_DB_PATH, DEFAULT_BACKUP_DIR, 'pre-migrate');
    if (preUpgradeBackup) {
      console.log(`Backed up existing SQLite database to: ${preUpgradeBackup}`);
    }
  }

  const dbWrapper = createDatabase();
  createAuthService({ dbWrapper, silentConsole: true });
  createDataService({ dbWrapper });
  createCatalogService({ dbWrapper });

  const userCount = dbWrapper.db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  const movieCount = dbWrapper.db.prepare('SELECT COUNT(*) AS cnt FROM movies').get().cnt;
  const watchlistCount = dbWrapper.db.prepare('SELECT COUNT(*) AS cnt FROM watchlists').get().cnt;
  const blogCount = dbWrapper.db.prepare('SELECT COUNT(*) AS cnt FROM blogs').get().cnt;
  const reviewCount = dbWrapper.db.prepare('SELECT COUNT(*) AS cnt FROM reviews').get().cnt;

  if (dbWrapper.migrationResult.backups.length) {
    console.log('Legacy JSON backups created before migration:');
    dbWrapper.migrationResult.backups.forEach((b) => console.log(`  - ${b}`));
  }

  console.log(`FunFusion SQLite initialized cleanly at ${path.relative(process.cwd(), dbWrapper.dbPath)}`);
  console.log(`Tables ready — users: ${userCount}, movies: ${movieCount}, watchlists: ${watchlistCount}, blogs: ${blogCount}, reviews: ${reviewCount}`);
  dbWrapper.close();
}

main();
