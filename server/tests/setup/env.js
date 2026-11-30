// Runs before every test file, before the app is loaded. Fake values only: the tests never use a real
// secret, a real database or a real mail/AI service. (dotenv never overrides a variable that is already
// set, so a developer's own server/.env cannot leak into the tests.)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_EXPIRE = '15m';
process.env.JWT_REFRESH_EXPIRE = '7d';
process.env.GROQ_API_KEY = 'test-groq-key';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/never-used'; // each test file connects to the in-memory server itself
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.EMAIL_USER = '';
process.env.EMAIL_PASS = '';
process.env.STORAGE_DRIVER = '';
