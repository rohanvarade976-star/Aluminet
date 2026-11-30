const { runDecayIfDue } = require('../middleware/fraud.middleware');

const STARTUP_DELAY_MS = 10 * 1000;   // give the database time to connect
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // then check hourly

/**
 * Fraud score decay: runs at most once per 24 hours. The last run time is stored in MongoDB,
 * so restarting the server doesn't decay again. Checks shortly after startup, then hourly.
 */
function startFraudDecayJob() {
  setTimeout(runDecayIfDue, STARTUP_DELAY_MS);
  setInterval(runDecayIfDue, CHECK_INTERVAL_MS);
}

module.exports = { startFraudDecayJob };
