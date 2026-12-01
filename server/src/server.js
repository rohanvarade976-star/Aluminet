// Entry point: checks the environment, creates the HTTP server, attaches Socket.io, connects to
// MongoDB, starts background jobs and listens. The Express app itself lives in src/app.js.
const { validateEnv, clientUrl } = require('./config/env');
validateEnv(); // exits with a clear message if a required variable is missing

const http = require('http');
const socketio = require('socket.io');

const app = require('./app');
const connectDB = require('./config/db');
const { isEmailConfigured } = require('./services/emailService');
const { initSocket } = require('./socket');
const { startFraudDecayJob } = require('./jobs/fraudDecay.job');
const { MODELS } = require('./modules/ai/groq.client');

const server = http.createServer(app);
const io = socketio(server, {
  cors: {
    origin: clientUrl(),
    methods: ['GET', 'POST'],
    credentials: true
  }
});
app.set('io', io); // controllers reach it as req.io

connectDB();
initSocket(io);
startFraudDecayJob();

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 AlumiNet v4 server on port ${PORT} | AI: Groq ${MODELS.default}`);
  console.log(isEmailConfigured()
    ? '📧 Email: SMTP configured'
    : '⚠️  Email: NOT configured — set EMAIL_USER & EMAIL_PASS in server/.env (forgot-password will show dev link only)');
});
