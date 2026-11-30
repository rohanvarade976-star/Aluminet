// The per-user limit on the endpoints that call the AI, and the 429 / timeout / cut-off messages users see.
const request = require('supertest');
const app = require('../src/app');
const groq = require('../src/modules/ai/groq.client');
const { aiLimit } = require('../src/middleware/aiLimit.middleware');
const { AiTruncatedError } = require('../src/modules/ai/ai.errors');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, authHeader } = require('./helpers/users');

const as = (user) => ({ Authorization: authHeader(user) });
const BUSY = 'The AI is busy right now. Please try again in a moment.';
const rateLimited = Object.assign(new Error('429 Rate limit reached ... organization `org_01abcdef123` ...'), { status: 429 });

let alice; let bob;
beforeAll(async () => { await connectDb(); [alice, bob] = [await createStudent({ skills: ['Python'] }), await createStudent()]; });
afterAll(disconnectDb);
beforeEach(() => {
  aiLimit.reset();
  delete process.env.AI_RATE_LIMIT_MAX;
  groq.jsonChat.mockReset(); groq.jsonChat.mockResolvedValue(null);
  groq.chat.mockReset(); groq.chat.mockResolvedValue('mocked reply');
});
afterAll(() => { delete process.env.AI_RATE_LIMIT_MAX; });

describe('per-user AI limit', () => {
  const ask = (user) => request(app).post('/api/ai/chat').set(as(user)).send({ message: 'hello', history: [] });

  test('the request over the limit gets a friendly 429 with Retry-After', async () => {
    process.env.AI_RATE_LIMIT_MAX = '3';
    for (let i = 0; i < 3; i++) expect((await ask(alice)).status).toBe(200);
    const res = await ask(alice);
    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/using the AI too quickly.*wait \d+ seconds/i);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect(groq.chat).toHaveBeenCalledTimes(3); // the limited request never reached the model
  });

  test('it is per user: someone else is not affected', async () => {
    process.env.AI_RATE_LIMIT_MAX = '2';
    await ask(alice); await ask(alice);
    expect((await ask(alice)).status).toBe(429);
    expect((await ask(bob)).status).toBe(200);
  });

  test('it counts all the AI endpoints together', async () => {
    process.env.AI_RATE_LIMIT_MAX = '3';
    expect((await request(app).get('/api/ai/jobs').set(as(alice))).status).toBe(200);
    groq.jsonChat.mockResolvedValue({ missingSkills: ['Docker'], readinessScore: 50 });
    expect((await request(app).get('/api/ai/skill-gap?targetRole=Backend%20Engineer').set(as(alice))).status).toBe(200);
    expect((await ask(alice)).status).toBe(200);
    expect((await request(app).get('/api/ai/interview-questions?role=Backend%20Engineer&level=fresher').set(as(alice))).status).toBe(429);
  });

  test('other endpoints, and reading the saved resume analysis, are not limited', async () => {
    process.env.AI_RATE_LIMIT_MAX = '1';
    await ask(alice);
    expect((await ask(alice)).status).toBe(429);
    expect((await request(app).get('/api/ai/resume').set(as(alice))).status).toBe(200);
    expect((await request(app).get('/api/events').set(as(alice))).status).toBe(200);
  });

  test('the default outside production is generous (60 a minute)', async () => {
    for (let i = 0; i < 10; i++) expect((await ask(alice)).status).toBe(200);
  });
});

describe('failure messages', () => {
  test('a Groq 429 becomes a 503 "busy" message on every AI feature', async () => {
    groq.jsonChat.mockRejectedValue(rateLimited);
    groq.chat.mockRejectedValue(rateLimited);
    for (const res of [
      await request(app).get('/api/ai/skill-gap?targetRole=Backend%20Engineer').set(as(alice)),
      await request(app).get('/api/ai/interview-questions?role=Backend%20Engineer&level=fresher').set(as(alice)),
      await request(app).post('/api/ai/chat').set(as(alice)).send({ message: 'hi', history: [] }),
    ]) {
      expect(res.status).toBe(503);
      expect(res.body.error).toBe(BUSY);
    }
  });

  test('job recommendations keep the board fallback on a 429', async () => {
    groq.jsonChat.mockRejectedValue(rateLimited);
    const res = await request(app).get('/api/ai/jobs').set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ source: 'board', unavailable: true, jobs: [] });
  });

  test('a timeout is a 503 that says it took too long', async () => {
    groq.chat.mockRejectedValue(Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' }));
    const res = await request(app).post('/api/ai/chat').set(as(alice)).send({ message: 'hi', history: [] });
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/took too long/i);
  });

  test('a cut-off reply is reported as unreadable, never used', async () => {
    groq.jsonChat.mockRejectedValue(new AiTruncatedError());
    const res = await request(app).get('/api/ai/skill-gap?targetRole=Backend%20Engineer').set(as(alice));
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/could not read/i);
    expect(res.body.skillGap).toBeUndefined();
  });

  test('a cut-off reply for job recommendations falls back to the board', async () => {
    groq.jsonChat.mockRejectedValue(new AiTruncatedError());
    const res = await request(app).get('/api/ai/jobs').set(as(alice));
    expect(res.body).toMatchObject({ source: 'board', unavailable: true });
  });

  test('the health check names the configured model', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body.ai).toBe('Groq (test-model)');
  });
});
