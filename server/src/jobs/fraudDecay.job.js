const User = require('../modules/users/users.model');
const SystemState = require('./systemState.model');
const { FLAG_THRESHOLD } = require('../middleware/fraud.middleware');

const STARTUP_DELAY_MS = 10 * 1000;       // give the database time to connect
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // then check hourly

// ── The decay itself ─────────────────────────────────────────────
// -10 per run. A score of 80 or below is unflagged. Returns true on success.
const decayFraudScores = async () => {
  try {
    const flaggedUsers = await User.find({ fraudScore: { $gt: 0 } }).select('_id fraudScore');
    await Promise.all(flaggedUsers.map(u => {
      const newScore = Math.max(0, u.fraudScore - 10);
      return User.findByIdAndUpdate(u._id, {
        fraudScore: newScore,
        isFlagged: newScore > FLAG_THRESHOLD
      });
    }));
    console.log(`🛡️ Fraud score decay: ${flaggedUsers.length} users updated`);
    return true;
  } catch (err) {
    console.error('Fraud decay error:', err.message);
    return false;
  }
};

const DECAY_KEY = 'fraudDecay';
const DECAY_INTERVAL_MS = 24 * 60 * 60 * 1000;

// Run the decay only if 24h have passed since the last run. The last run time lives in MongoDB
// (SystemState), so restarting the server does not decay again. The run is claimed with an atomic
// update first, so two restarts or two instances can't both decay. Safe to call often.
const runDecayIfDue = async () => {
  try {
    const now = new Date();
    const cutoff = new Date(now.getTime() - DECAY_INTERVAL_MS);
    let previous = await SystemState.findOneAndUpdate(
      { key: DECAY_KEY, lastRunAt: { $lte: cutoff } },
      { $set: { lastRunAt: now } },
      { new: false }
    );
    if (!previous) {
      // Not claimed: either it has never run (create the record and run) or it ran less than 24h ago
      try {
        await SystemState.create({ key: DECAY_KEY, lastRunAt: now });
        previous = { lastRunAt: null };
      } catch (err) {
        if (err.code === 11000) return; // record exists and the last run is recent
        throw err;
      }
    }
    if (!(await decayFraudScores())) {
      // Failed: give the run back so it is retried at the next check
      if (previous.lastRunAt) await SystemState.updateOne({ key: DECAY_KEY }, { $set: { lastRunAt: previous.lastRunAt } });
      else await SystemState.deleteOne({ key: DECAY_KEY });
    }
  } catch (err) {
    console.error('Fraud decay scheduling error:', err.message);
  }
};

/**
 * Fraud score decay: runs at most once per 24 hours. The last run time is stored in MongoDB
 * (SystemState), so restarting the server doesn't decay again. Checks shortly after startup, then hourly.
 */
function startFraudDecayJob() {
  setTimeout(runDecayIfDue, STARTUP_DELAY_MS);
  setInterval(runDecayIfDue, CHECK_INTERVAL_MS);
}

module.exports = { startFraudDecayJob, decayFraudScores, runDecayIfDue };
