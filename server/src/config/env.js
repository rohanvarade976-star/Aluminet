/**
 * Environment loading. Requiring this module loads server/.env exactly once (Node caches the
 * module), whatever directory the process was started from. validateEnv() is called by
 * src/server.js at startup; it fails fast with the NAMES of any missing variables and never
 * prints a value.
 */
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// The app cannot work without these
const REQUIRED_ENV = ['MONGODB_URI', 'JWT_SECRET', 'JWT_REFRESH_SECRET', 'GROQ_API_KEY'];

// Optional: each has a default, so a missing one is never an error (see server/.env.example)
const OPTIONAL_ENV = ['GROQ_MODEL', 'AI_RATE_LIMIT_MAX', 'AUTH_RATE_LIMIT_MAX', 'API_RATE_LIMIT_MAX', 'FRAUD_WRITE_LIMIT', 'CLIENT_URL', 'PORT'];

function missingEnv(names = REQUIRED_ENV) {
  return names.filter((name) => !process.env[name] || !process.env[name].trim());
}

function validateEnv(names = REQUIRED_ENV) {
  const missing = missingEnv(names);
  if (missing.length === 0) return;
  console.error('❌ Missing required environment variables:');
  missing.forEach((name) => console.error(`   - ${name}`));
  console.error('Add them to server/.env (see server/.env.example for what each one is), then start the server again.');
  process.exit(1);
}

// Browser origin allowed by CORS (HTTP and Socket.io)
const clientUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

module.exports = { REQUIRED_ENV, OPTIONAL_ENV, missingEnv, validateEnv, clientUrl };
