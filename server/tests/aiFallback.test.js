// When the AI cannot answer, nothing is invented: job recommendations fall back to real jobs from our own board,
// and every other feature says clearly that the AI is unavailable.
const request = require('supertest');
const app = require('../src/app');
const groq = require('../src/modules/ai/groq.client');
const JobPosting = require('../src/modules/jobs/jobs.model');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, authHeader } = require('./helpers/users');

const as = (user) => ({ Authorization: authHeader(user) });
const keyError = Object.assign(new Error('401 {"error":{"message":"Invalid API Key"}}'), { status: 401 });

let student; let poster;
beforeAll(async () => {
  await connectDb();
  student = await createStudent({ skills: ['Python', 'React'] });
  poster = await createAlumnus();
  const mk = (title, skills, extra = {}) => JobPosting.create({ title, company: 'Acme', description: 'd', postedBy: poster._id, skills, ...extra });
  await mk('Python + React', ['python', 'React']);
  await mk('Python only', ['Python']);
  await mk('Rust', ['Rust']);
  await mk('Closed', ['Python'], { isActive: false });
});
afterAll(disconnectDb);
beforeEach(() => {
  groq.jsonChat.mockReset(); groq.jsonChat.mockResolvedValue(null);
  groq.chat.mockReset(); groq.chat.mockResolvedValue('mocked reply');
});

describe('job recommendations', () => {
  test('a good AI answer is returned as it is', async () => {
    groq.jsonChat.mockResolvedValue([{ title: 'Backend Engineer', match: 90, skills: ['Go'], companies: ['Acme'] }]);
    const res = await request(app).get('/api/ai/jobs').set(as(student));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ source: 'ai', unavailable: false });
    expect(res.body.jobs[0].title).toBe('Backend Engineer');
    expect(res.body.boardJobs).toEqual([]);
  });

  test('when the request fails (expired key) it shows real board jobs ranked by shared skills', async () => {
    groq.jsonChat.mockRejectedValue(keyError);
    const res = await request(app).get('/api/ai/jobs').set(as(student));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ source: 'board', unavailable: true, jobs: [] });
    expect(res.body.boardJobs.map((j) => j.title)).toEqual(['Python + React', 'Python only']); // best match first, no Rust, no closed job
    expect(res.body.boardJobs[0].matchingSkills.map((s) => s.toLowerCase()).sort()).toEqual(['python', 'react']);
    expect(JSON.stringify(res.body)).not.toMatch(/fallback recommendation/i);
  });

  test('when the reply is unreadable it falls back the same way', async () => {
    groq.jsonChat.mockResolvedValue(null);
    const res = await request(app).get('/api/ai/jobs').set(as(student));
    expect(res.body).toMatchObject({ source: 'board', unavailable: true });
    expect(res.body.boardJobs.length).toBe(2);
  });

  test('a student with no matching board jobs gets an honest empty list, not made-up jobs', async () => {
    const nobody = await createStudent({ skills: ['Haskell'] });
    groq.jsonChat.mockRejectedValue(keyError);
    const res = await request(app).get('/api/ai/jobs').set(as(nobody));
    expect(res.body).toMatchObject({ source: 'board', unavailable: true, jobs: [], boardJobs: [] });
  });
});

describe('the other AI features fail clearly, with no fake data', () => {
  test('skill gap', async () => {
    groq.jsonChat.mockRejectedValue(keyError);
    const res = await request(app).get('/api/ai/skill-gap?targetRole=Backend%20Engineer').set(as(student));
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/unavailable/i);
    expect(res.body.skillGap).toBeUndefined();
  });

  test('skill gap with an unreadable reply', async () => {
    const res = await request(app).get('/api/ai/skill-gap?targetRole=Backend%20Engineer').set(as(student));
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/could not read/i);
  });

  test('interview questions', async () => {
    groq.jsonChat.mockRejectedValue(keyError);
    const res = await request(app).get('/api/ai/interview-questions?role=Backend%20Engineer&level=fresher').set(as(student));
    expect(res.status).toBe(503);
    expect(res.body.questions).toBeUndefined();
  });

  test('chat', async () => {
    groq.chat.mockRejectedValue(keyError);
    const res = await request(app).post('/api/ai/chat').set(as(student)).send({ message: 'hello', history: [] });
    expect(res.status).toBe(503);
    expect(res.body.reply).toBeUndefined();
    expect(res.body.error).toMatch(/unavailable/i);
  });

  test('chat works when the AI does', async () => {
    const res = await request(app).post('/api/ai/chat').set(as(student)).send({ message: 'hello', history: [] });
    expect(res.status).toBe(200);
    expect(res.body.reply).toBe('mocked reply');
  });
});
