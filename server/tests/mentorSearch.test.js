const request = require('supertest');
const app = require('../src/app');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, authHeader } = require('./helpers/users');

let viewer;
const mentors = (query) => request(app).get('/api/mentors').query(query).set('Authorization', authHeader(viewer));
const names = (res) => res.body.mentors.map((m) => m.name);

beforeAll(async () => {
  await connectDb();
  viewer = await createStudent();
  await createAlumnus({ name: 'Ada Lovelace', currentCompany: 'Analytical Engines', currentRole: 'Mathematician', skills: ['Algorithms'] });
  await createAlumnus({ name: 'Grace Hopper', currentCompany: 'Navy', currentRole: 'Rear Admiral', skills: ['COBOL', 'Compilers'] });
  await createAlumnus({ name: 'a.b dotted' });
  await createAlumnus({ name: 'axb plain' });
  await createAlumnus({ name: 'Pending Pat', currentCompany: 'Navy', verificationStatus: 'pending' });
  for (let i = 0; i < 5; i += 1) await createAlumnus({ name: `Paged Person ${i}`, currentCompany: 'PagedCo' });
});
afterAll(disconnectDb);

describe('server-side search of the alumni list', () => {
  test('matches name, company, role and skills, case-insensitively', async () => {
    expect(names(await mentors({ search: 'lovelace' }))).toEqual(['Ada Lovelace']);
    expect(names(await mentors({ search: 'ANALYTICAL' }))).toEqual(['Ada Lovelace']);
    expect(names(await mentors({ search: 'admiral' }))).toEqual(['Grace Hopper']);
    expect(names(await mentors({ search: 'cobol' }))).toEqual(['Grace Hopper']);
  });

  test('never returns unverified alumni, even when they match', async () => {
    expect(names(await mentors({ search: 'navy' }))).toEqual(['Grace Hopper']);
  });

  test('the search is plain text, not a pattern', async () => {
    expect(names(await mentors({ search: '.*' }))).toEqual([]);
    const found = names(await mentors({ search: 'a.b' }));
    expect(found).toContain('a.b dotted');
    expect(found).not.toContain('axb plain');
  });

  test('searches across all alumni and paginates the result', async () => {
    const first = await mentors({ search: 'PagedCo', limit: 2, page: 1 });
    expect(first.body.total).toBe(5);
    expect(first.body.mentors).toHaveLength(2);
    const third = await mentors({ search: 'PagedCo', limit: 2, page: 3 });
    expect(third.body.mentors).toHaveLength(1);
    const all = [1, 2, 3].map(async (p) => names(await mentors({ search: 'PagedCo', limit: 2, page: p })));
    const flat = (await Promise.all(all)).flat();
    expect(new Set(flat).size).toBe(5);
  });
});
