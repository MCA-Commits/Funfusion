'use strict';

const fs = require('fs');
const path = require('path');
const { DEFAULT_DB_PATH, DEFAULT_BACKUP_DIR, backupFileIfExists } = require('../server/db.js');
const { loadDotEnv } = require('../server/env.js');

loadDotEnv();

function main() {
  if (!fs.existsSync(DEFAULT_DB_PATH)) {
    console.error(`No SQLite database found at ${DEFAULT_DB_PATH}. Run "npm run migrate" first.`);
    process.exit(1);
  }
  const dest = backupFileIfExists(DEFAULT_DB_PATH, DEFAULT_BACKUP_DIR, 'manual');
  console.log(`Database backup created: ${path.relative(process.cwd(), dest)}`);
}

main();
