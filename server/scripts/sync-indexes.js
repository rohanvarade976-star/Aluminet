/**
 * Brings the database's indexes in line with the models: creates the ones that are missing and drops
 * the ones the models no longer declare (for example the old single-field index on notifications).
 * Safe to run any time and more than once. A unique index fails (and says so) if the data already
 * contains duplicates.
 *
 *   npm run indexes:sync        (from server/)
 */
require('../src/config/env'); // loads server/.env
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

// Load every model: modules/<name>/<name>.model.js, plus the one used by the background job
const modulesDir = path.join(__dirname, '../src/modules');
const files = fs.readdirSync(modulesDir)
  .flatMap((dir) => fs.readdirSync(path.join(modulesDir, dir)).filter((f) => f.endsWith('.model.js')).map((f) => path.join(modulesDir, dir, f)));
files.push(path.join(__dirname, '../src/jobs/systemState.model.js'));
files.forEach((f) => require(f));

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  let failed = 0;
  for (const name of mongoose.modelNames().sort()) {
    const model = mongoose.model(name);
    try {
      const dropped = await model.syncIndexes();
      const total = (await model.collection.indexes()).length;
      console.log(`✅ ${name.padEnd(20)} ${String(total).padStart(2)} indexes${dropped.length ? `   dropped: ${dropped.join(', ')}` : ''}`);
    } catch (err) {
      failed += 1;
      console.error(`❌ ${name}: ${err.message}`);
    }
  }
  await mongoose.disconnect();
  process.exit(failed ? 1 : 0);
})();
