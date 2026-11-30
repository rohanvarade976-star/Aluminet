const request = require('supertest');
const app = require('../src/app');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, createAdmin, authHeader } = require('./helpers/users');

let viewer; let target; let admin;

beforeAll(async () => {
  await connectDb();
  viewer = await createStudent();
  target = await createAlumnus({
    name: 'Private Person', skills: ['Go'], currentCompany: 'Acme',
    fraudScore: 55, isFlagged: true, loginCount: 12, refreshToken: 'secret-refresh-token',
  });
  admin = await createAdmin();
});
afterAll(disconnectDb);

const profileOf = (id, as) => request(app).get(`/api/users/${id}`).set('Authorization', authHeader(as));

describe("another person's profile", () => {
  test('shows the public fields', async () => {
    const res = await profileOf(target._id, viewer);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: 'Private Person', currentCompany: 'Acme', skills: ['Go'] });
  });

  test('never shows the email, password, tokens or moderation fields', async () => {
    const { user } = (await profileOf(target._id, viewer)).body;
    for (const field of ['email', 'password', 'refreshToken', 'emailVerifyToken', 'fraudScore', 'isFlagged', 'loginCount', 'isDemo']) {
      expect(user).not.toHaveProperty(field);
    }
  });

  test('search results do not leak them either', async () => {
    const res = await request(app).get('/api/search').query({ q: 'Private' }).set('Authorization', authHeader(viewer));
    const person = res.body.users.find((u) => u.name === 'Private Person');
    expect(person).toBeDefined();
    expect(person).not.toHaveProperty('email');
    expect(person).not.toHaveProperty('fraudScore');
  });
});

describe('your own profile', () => {
  test('includes your email but still hides passwords, tokens and moderation fields', async () => {
    const res = await profileOf(target._id, target);
    expect(res.body.user.email).toBe(target.email);
    for (const field of ['password', 'refreshToken', 'fraudScore', 'isFlagged']) {
      expect(res.body.user).not.toHaveProperty(field);
    }
  });

  test('/auth/me hides passwords, tokens and moderation fields', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', authHeader(target));
    expect(res.status).toBe(200);
    for (const field of ['password', 'refreshToken', 'fraudScore', 'isFlagged']) {
      expect(res.body.user).not.toHaveProperty(field);
    }
  });
});

describe('an admin', () => {
  test('sees the email and the moderation fields, but never the password or tokens', async () => {
    const { user } = (await profileOf(target._id, admin)).body;
    expect(user.email).toBe(target.email);
    expect(user.fraudScore).toBe(55);
    expect(user.isFlagged).toBe(true);
    expect(user).not.toHaveProperty('password');
    expect(user).not.toHaveProperty('refreshToken');
  });
});

describe('who can look at all', () => {
  test('a visitor without a token cannot', async () => {
    expect((await request(app).get(`/api/users/${target._id}`)).status).toBe(401);
  });

  test('a malformed id is a 404', async () => {
    expect((await profileOf('not-an-id', viewer)).status).toBe(404);
  });
});
