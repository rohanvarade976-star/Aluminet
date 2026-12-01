// Median response time per endpoint, as the demo student (Priya).
//   node scripts/measure-latency.mjs [baseUrl] [--runs N] [--out file]
// Needs the demo data (npm run demo:reset from the repo root). It only reads.
import fs from 'node:fs';

const args = process.argv.slice(2);
const BASE = args.find((a) => /^https?:\/\//.test(a)) || 'http://localhost:5000';
const runsIdx = args.indexOf('--runs');
const RUNS = runsIdx >= 0 ? Number(args[runsIdx + 1]) : 5;
const outIdx = args.indexOf('--out');
const OUT = outIdx >= 0 ? args[outIdx + 1] : undefined;

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

async function timed(path, token) {
  const t0 = performance.now();
  const res = await fetch(BASE + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  await res.text();
  return { ms: performance.now() - t0, status: res.status };
}

const login = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: '202201049026@mitaoe.ac.in', password: 'demo123' }),
});
const { accessToken } = await login.json();
if (!accessToken) { console.error('Login failed. Run npm run demo:reset first.'); process.exit(1); }

const ENDPOINTS = [
  ['/api/health (no database)', '/api/health', false],
  ['/auth/me', '/api/auth/me', true],
  ['/users/me/summary', '/api/users/me/summary', true],
  ['/mentors/matches', '/api/mentors/matches', true],
  ['/events', '/api/events', true],
  ['/jobs', '/api/jobs', true],
  ['/forum', '/api/forum', true],
  ['/notifications', '/api/notifications', true],
  ['/notifications/unread-count', '/api/notifications/unread-count', true],
  ['/chat/rooms', '/api/chat/rooms', true],
];

await timed('/api/health'); // warm the connection
const rows = [];
for (const [label, path, auth] of ENDPOINTS) {
  const times = []; let status;
  for (let i = 0; i < RUNS; i++) { const r = await timed(path, auth ? accessToken : undefined); times.push(r.ms); status = r.status; }
  rows.push(`${label.padEnd(40)} ${String(status).padEnd(5)} ${median(times).toFixed(0).padStart(5)} ms`);
}
const out = [`median of ${RUNS} runs against ${BASE}`, ...rows].join('\n');
console.log(out);
if (OUT) fs.writeFileSync(OUT, out + '\n');
