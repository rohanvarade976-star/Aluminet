// The Express application: middleware, static avatars, route mounting and the error handler.
// It does not listen and knows nothing about Socket.io or the database; src/server.js does that
// and hands the Socket.io instance over with app.set('io', io).
const { clientUrl } = require('./config/env'); // loads server/.env before anything below reads process.env
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

const { AVATARS_DIR } = require('./utils/uploadPaths');
const errorHandler = require('./middleware/errorHandler');
const { MODELS } = require('./modules/ai/groq.client');

// Routes
const authRoutes         = require('./modules/auth/auth.routes');
const userRoutes         = require('./modules/users/users.routes');
const mentorRoutes       = require('./modules/mentorship/mentorship.routes');
const eventRoutes        = require('./modules/events/events.routes');
const forumRoutes        = require('./modules/forum/forum.routes');
const chatRoutes         = require('./modules/chat/chat.routes');
const adminRoutes        = require('./modules/admin/admin.routes');
const verificationRoutes = require('./modules/verification/verification.routes');
const aiRoutes           = require('./modules/ai/ai.routes');
const notifRoutes        = require('./modules/notifications/notifications.routes');
const jobsRoutes         = require('./modules/jobs/jobs.routes');
const studyGroupRoutes   = require('./modules/study-groups/studyGroups.routes');
const achievementRoutes  = require('./modules/achievements/achievements.routes');
const searchRoutes       = require('./modules/search/search.routes');

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: clientUrl(), credentials: true }));
app.use(compression()); // gzip JSON responses (small ones are left alone)
app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev', { skip: () => process.env.NODE_ENV === 'test' })); // no request log noise in tests
// Only avatars are public. Verification documents and resumes live in uploads/private
// and are never served statically.
app.use('/uploads/avatars', express.static(AVATARS_DIR));

// Global rate limiter (more permissive — auth routes have their own strict limiter)
app.set('trust proxy', 1);
// Strict in production, relaxed elsewhere; override with API_RATE_LIMIT_MAX
const isProd = process.env.NODE_ENV === 'production';
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.API_RATE_LIMIT_MAX, 10) || (isProd ? 1000 : 10000)
});
app.use('/api/', limiter);

// Attach socket.io to every request (the instance is set by src/server.js)
app.use((req, res, next) => { req.io = app.get('io'); next(); });

app.use('/api/auth',          authRoutes);
app.use('/api/users',         userRoutes);
app.use('/api/mentors',       mentorRoutes);
app.use('/api/events',        eventRoutes);
app.use('/api/forum',         forumRoutes);
app.use('/api/chat',          chatRoutes);
app.use('/api/admin',         adminRoutes);
app.use('/api/verification',  verificationRoutes);
app.use('/api/ai',            aiRoutes);
app.use('/api/notifications', notifRoutes);
app.use('/api/jobs',          jobsRoutes);
app.use('/api/study-groups',  studyGroupRoutes);
app.use('/api/achievements',  achievementRoutes);
app.use('/api/search',        searchRoutes);

app.get('/api/health', (req, res) =>
  res.json({ status: 'AlumiNet v4 running 🚀', ai: `Groq (${MODELS.default})`, timestamp: new Date() })
);

// Global error handler (must come last)
app.use(errorHandler);

module.exports = app;
