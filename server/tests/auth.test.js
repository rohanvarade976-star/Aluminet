const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/modules/users/users.model');
const { connectDb, disconnectDb } = require('./helpers/db');
const { PASSWORD, createStudent, sleep } = require('./helpers/users');

beforeAll(connectDb);
afterAll(disconnectDb);

describe('register', () => {
  const body = { name: 'New Student', email: 'new.student@test.example', password: 'abcdef', department: 'Computer Engineering' };

  test('creates a student and returns tokens, without any secret field', async () => {
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toEqual(expect.any(String));
    expect(res.body.user.email).toBe(body.email);
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.refreshToken).toBeUndefined();
    expect(res.body.user.emailVerifyToken).toBeUndefined();
  });

  test('refuses an email that is already registered', async () => {
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already registered/i);
  });

  test('nobody can register as an admin: the role becomes student', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ ...body, email: 'sneaky@test.example', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('student');
  });

  test('rejects a bad email, a short password and an unknown role with a 400 and a message', async () => {
    for (const change of [{ email: 'not-an-email' }, { password: '123' }, { role: 'superuser' }]) {
      const res = await request(app).post('/api/auth/register').send({ ...body, email: 'valid@test.example', ...change });
      expect(res.status).toBe(400);
      expect(res.body.error).toEqual(expect.any(String));
    }
  });
});

describe('login', () => {
  test('returns tokens and counts the login', async () => {
    const user = await createStudent();
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect((await User.findById(user._id)).loginCount).toBe(1);
  });

  test('a wrong password is a generic 401', async () => {
    const user = await createStudent();
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid credentials');
  });

  test('a deactivated account cannot log in', async () => {
    const user = await createStudent({ isActive: false });
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/deactivated/i);
  });

  test('locks out after more than 5 wrong passwords, even for the right password afterwards', async () => {
    const user = await createStudent();
    const wrong = () => request(app).post('/api/auth/login').send({ email: user.email, password: 'nope-nope' });

    for (let i = 0; i < 5; i += 1) expect((await wrong()).status).toBe(401);

    const sixth = await wrong();
    expect(sixth.status).toBe(429);
    expect(sixth.headers['retry-after']).toBe('900');

    const right = await request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    expect(right.status).toBe(429);
  });
});

describe('refresh token rotation', () => {
  test('a refresh token works once: the new one replaces it', async () => {
    const user = await createStudent();
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    const oldRefresh = login.body.refreshToken;

    await sleep(1100); // tokens are time-stamped in whole seconds: a new one must differ from the old one

    const refreshed = await request(app).post('/api/auth/refresh').send({ refreshToken: oldRefresh });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.refreshToken).not.toBe(oldRefresh);

    const reuse = await request(app).post('/api/auth/refresh').send({ refreshToken: oldRefresh });
    expect(reuse.status).toBe(401);

    const again = await request(app).post('/api/auth/refresh').send({ refreshToken: refreshed.body.refreshToken });
    expect(again.status).toBe(200);
  });

  test('no token and a garbage token are both 401', async () => {
    expect((await request(app).post('/api/auth/refresh').send({})).status).toBe(401);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: 'garbage' })).status).toBe(401);
  });
});

describe('demo accounts', () => {
  test("forgot-password is refused: a demo account can't change its password", async () => {
    const demo = await createStudent({ isDemo: true });
    const res = await request(app).post('/api/auth/forgot-password').send({ email: demo.email });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/can't change their password/i);
  });

  test('reset-password is refused too, even with a valid token, and the password stays', async () => {
    const demo = await createStudent({ isDemo: true });
    const rawToken = 'a-valid-looking-reset-token';
    await User.updateOne({ _id: demo._id }, {
      passwordResetToken: crypto.createHash('sha256').update(rawToken).digest('hex'),
      passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000),
    });

    const res = await request(app).post(`/api/auth/reset-password/${rawToken}`).send({ password: 'brand-new-pass' });
    expect(res.status).toBe(403);

    const login = await request(app).post('/api/auth/login').send({ email: demo.email, password: PASSWORD });
    expect(login.status).toBe(200); // the original password still works
  });

  test('a normal account gets the same answer for an unknown email (no account enumeration)', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@test.example' });
    expect(res.status).toBe(200);
    expect(res.body.emailSent).toBe(true);
  });
});
