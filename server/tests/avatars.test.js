const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/modules/users/users.model');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent } = require('./helpers/users');

beforeAll(connectDb);
afterAll(disconnectDb);

describe('no generated avatars', () => {
  test('a newly registered user has no avatar', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Fresh Student', email: 'fresh.student@test.example', password: 'Passw0rd!', role: 'student',
    });
    expect([200, 201]).toContain(res.status);
    const user = await User.findOne({ email: 'fresh.student@test.example' });
    expect(user.avatar).toBe('');
  });

  test('a user created without an avatar stays empty', async () => {
    expect((await createStudent()).avatar || '').toBe('');
  });

  test('the seed script and the server source do not use any generated-avatar service', () => {
    const files = [
      path.join(__dirname, '../scripts/seed.js'),
      ...fs.readdirSync(path.join(__dirname, '../src/modules/auth')).map((f) => path.join(__dirname, '../src/modules/auth', f)),
      path.join(__dirname, '../src/app.js'),
    ];
    for (const file of files) expect(fs.readFileSync(file, 'utf8')).not.toMatch(/dicebear/i);
    expect(fs.readFileSync(files[0], 'utf8')).not.toMatch(/avatar\s*:/);
  });
});
