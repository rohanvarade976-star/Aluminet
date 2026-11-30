const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const JobPosting = require('../src/modules/jobs/jobs.model');
const Message = require('../src/modules/chat/chat.model');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, createAdmin, authHeader } = require('./helpers/users');

let student; let alumnus; let admin;
const as = (user) => ({ Authorization: authHeader(user) });

beforeAll(async () => {
  await connectDb();
  [student, alumnus, admin] = [await createStudent(), await createAlumnus(), await createAdmin()];
});
afterAll(disconnectDb);

describe('a list endpoint (jobs) pages consistently', () => {
  beforeAll(async () => {
    const base = Date.now();
    await JobPosting.insertMany(Array.from({ length: 25 }, (_, i) => ({
      postedBy: alumnus._id, title: `Job ${String(i).padStart(2, '0')}`, company: 'Acme', description: 'd',
      createdAt: new Date(base - i * 1000), // Job 00 is the newest
    })));
  });
  const list = (query) => request(app).get('/api/jobs').query(query).set(as(student));

  test('default: the first 20 of 25, with total, page and pages', async () => {
    const res = await list({});
    expect(res.status).toBe(200);
    expect(res.body.jobs).toHaveLength(20);
    expect(res.body).toMatchObject({ total: 25, page: 1, pages: 2 });
    expect(res.body.jobs[0].title).toBe('Job 00'); // newest first
  });

  test('page 3 of 10 per page holds the last 5', async () => {
    const res = await list({ page: 3, limit: 10 });
    expect(res.body.jobs.map((j) => j.title)).toEqual(['Job 20', 'Job 21', 'Job 22', 'Job 23', 'Job 24']);
    expect(res.body).toMatchObject({ total: 25, page: 3, pages: 3 });
  });

  test('walking every page returns each job exactly once', async () => {
    const seen = [];
    for (let page = 1; page <= 3; page += 1) seen.push(...(await list({ page, limit: 10 })).body.jobs.map((j) => j.title));
    expect(seen).toHaveLength(25);
    expect(new Set(seen).size).toBe(25);
  });

  test('a limit above 50 is capped and bad values fall back to the defaults', async () => {
    expect((await list({ limit: 999 })).body.jobs).toHaveLength(25); // capped at 50, there are only 25
    const bad = await list({ page: '-2', limit: 'abc' });
    expect(bad.status).toBe(200);
    expect(bad.body.jobs).toHaveLength(20);
    expect(bad.body.page).toBe(1);
  });

  test('a page past the end is empty, not an error', async () => {
    const res = await list({ page: 9, limit: 10 });
    expect(res.status).toBe(200);
    expect(res.body.jobs).toEqual([]);
    expect(res.body.total).toBe(25);
  });
});

describe('every list endpoint has the same shape: { <items>, total, page, pages }', () => {
  test.each([
    ['/api/jobs', 'student', 'jobs'],
    ['/api/events', 'student', 'events'],
    ['/api/forum', 'student', 'posts'],
    ['/api/study-groups', 'student', 'groups'],
    ['/api/notifications', 'student', 'notifications'],
    ['/api/mentors', 'student', 'mentors'],
    ['/api/mentors/sessions', 'student', 'sessions'],
    ['/api/admin/users', 'admin', 'users'],
  ])('%s', async (url, who, key) => {
    const user = who === 'admin' ? admin : student; // users exist only once beforeAll has run
    const res = await request(app).get(url).query({ page: 1, limit: 5 }).set(as(user));
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body[key])).toBe(true);
    expect(res.body).toEqual(expect.objectContaining({ total: expect.any(Number), page: 1, pages: expect.any(Number) }));
  });
});

describe('chat history uses a cursor (?before=<messageId>&limit=30)', () => {
  let room;
  let ids; // all 70 message ids, oldest first
  const history = (query, user = student) => request(app).get(`/api/chat/rooms/${room}`).query(query).set(as(user));

  beforeAll(async () => {
    room = `${student._id}_${alumnus._id}`;
    const base = Date.now() - 100000;
    // 70 messages; every 10th one shares its timestamp with the next, to exercise the tie-break on _id
    const docs = Array.from({ length: 70 }, (_, i) => ({
      room, sender: i % 2 ? student._id : alumnus._id, content: `message ${i}`,
      createdAt: new Date(base + (i - (i % 10 === 9 ? 1 : 0)) * 1000),
    }));
    ids = (await Message.insertMany(docs)).map((m) => String(m._id));
  });

  test('without a cursor: the newest 30, oldest first, and a sign that more exist', async () => {
    const res = await history({});
    expect(res.status).toBe(200);
    expect(res.body.messages).toHaveLength(30);
    expect(res.body.messages.map((m) => m.content)[0]).toBe('message 40');
    expect(res.body.messages.at(-1).content).toBe('message 69');
    expect(res.body.hasMore).toBe(true);
    expect(res.body.nextBefore).toBe(ids[40]);
  });

  test('following the cursor walks back through the whole history with no gaps or repeats', async () => {
    const pages = [];
    let before;
    for (let i = 0; i < 5; i += 1) {
      const res = await history(before ? { before } : {});
      pages.push(res.body.messages.map((m) => String(m._id)));
      if (!res.body.hasMore) break;
      before = res.body.nextBefore;
    }
    expect(pages.map((p) => p.length)).toEqual([30, 30, 10]);
    expect(pages.reverse().flat()).toEqual(ids); // chronological, every message once
  });

  test('limit is honoured and capped at 50', async () => {
    expect((await history({ limit: 5 })).body.messages).toHaveLength(5);
    expect((await history({ limit: 500 })).body.messages).toHaveLength(50);
    expect((await history({ limit: 'abc' })).body.messages).toHaveLength(30);
  });

  test('the oldest message has nothing before it', async () => {
    const res = await history({ before: ids[0] });
    expect(res.body.messages).toEqual([]);
    expect(res.body.hasMore).toBe(false);
  });

  test('a bad cursor is a 400: malformed, unknown, or from another room', async () => {
    expect((await history({ before: 'not-an-id' })).status).toBe(400);
    expect((await history({ before: String(new mongoose.Types.ObjectId()) })).status).toBe(400);
    const other = await Message.create({ room: `${alumnus._id}_${admin._id}`, sender: alumnus._id, content: 'elsewhere' });
    expect((await history({ before: String(other._id) })).status).toBe(400);
  });

  test('the access rules still apply', async () => {
    expect((await history({}, admin)).status).toBe(403);
  });
});
