const request = require('supertest');
const app = require('../src/app');
const JobPosting = require('../src/modules/jobs/jobs.model');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, authHeader } = require('./helpers/users');

let viewer;
const search = (q, extra = {}) => request(app).get('/api/search').query({ q, ...extra }).set('Authorization', authHeader(viewer));
const total = (body) => ['users', 'jobs', 'events', 'posts'].reduce((n, k) => n + body[k].length, 0);

beforeAll(async () => {
  await connectDb();
  viewer = await createStudent({ name: 'Viewer Person' });
  await createAlumnus({ name: 'Ada Lovelace', skills: ['Python'], currentCompany: 'Analytical Engines' });
  await createAlumnus({ name: 'a.b dotted' });
  await createAlumnus({ name: 'axb plain' });
  await createAlumnus({ name: 'Pending Pat', verificationStatus: 'pending' });
  await createAlumnus({ name: 'Inactive Ian', isActive: false });
  await JobPosting.create({ postedBy: viewer._id, title: 'Python Developer', company: 'Acme', description: 'd', skills: ['Python'] });
  await JobPosting.create({ postedBy: viewer._id, title: 'Closed Python Job', company: 'Acme', description: 'd', isActive: false });
});
afterAll(disconnectDb);

describe('input rules', () => {
  test('no query, one character and spaces only are each a 400 that explains the minimum', async () => {
    for (const q of [undefined, 'a', '   ']) {
      const res = await search(q);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/at least 2 characters/i);
    }
  });

  test('you must be logged in', async () => {
    expect((await request(app).get('/api/search').query({ q: 'python' })).status).toBe(401);
  });
});

describe('the query is plain text, not a pattern', () => {
  test('".*" does not match everything', async () => {
    const res = await search('.*');
    expect(res.status).toBe(200);
    expect(total(res.body)).toBe(0);
  });

  test('"a.b" matches the literal text only, not "axb"', async () => {
    const names = (await search('a.b')).body.users.map((u) => u.name);
    expect(names).toContain('a.b dotted');
    expect(names).not.toContain('axb plain');
  });

  test('other regex characters do not crash', async () => {
    for (const q of ['((', '[a-z]+', 'a|b', '\\\\', '^$']) {
      expect((await search(q)).status).toBe(200);
    }
  });
});

describe('what is found', () => {
  test('people by skill and company, jobs by title, case-insensitively', async () => {
    const res = await search('PYTHON');
    expect(res.body.users.map((u) => u.name)).toContain('Ada Lovelace');
    expect(res.body.jobs.map((j) => j.title)).toEqual(['Python Developer']); // the closed job is hidden
    expect((await search('analytical')).body.users.map((u) => u.name)).toEqual(['Ada Lovelace']);
  });

  test('accounts waiting for verification and deactivated accounts are not listed', async () => {
    expect((await search('Pending Pat')).body.users).toEqual([]);
    expect((await search('Inactive Ian')).body.users).toEqual([]);
  });

  test('"limit" caps each list and falls back to 5 when unusable', async () => {
    for (let i = 0; i < 7; i += 1) await createAlumnus({ name: `Many Match ${i}` });
    expect((await search('Many Match')).body.users).toHaveLength(5);
    expect((await search('Many Match', { limit: 2 })).body.users).toHaveLength(2);
    expect((await search('Many Match', { limit: 'abc' })).body.users).toHaveLength(5);
    expect((await search('Many Match', { limit: 500 })).body.users).toHaveLength(7); // capped at 20, there are only 7
  });
});
