// The auth lookup is cached for 30 seconds. These tests check that the cache is used, and, more importantly,
// that every kind of change to a user takes effect on that user's very next request.
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/modules/users/users.model');
const cache = require('../src/utils/userCache');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, createAdmin, authHeader } = require('./helpers/users');

const as = (user) => ({ Authorization: authHeader(user) });
const me = (user) => request(app).get('/api/auth/me').set(as(user));
// a student-only route, to see the role / verification checks
const studentOnly = (user) => request(app).get('/api/users/me/summary').set(as(user));

let admin;
beforeAll(async () => { await connectDb(); admin = await createAdmin(); });
afterAll(disconnectDb);
beforeEach(() => cache.invalidateUserCache());

describe('the cache is used', () => {
  test('a second request does not read the user from the database', async () => {
    const user = await createStudent();
    const spy = jest.spyOn(User, 'findById');
    expect((await me(user)).status).toBe(200);
    expect((await me(user)).status).toBe(200);
    expect((await me(user)).status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  test('an entry expires after 30 seconds', async () => {
    const user = await createStudent();
    const now = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(now);
    await me(user);
    expect(cache.getCachedUser(user._id)).not.toBeNull();
    clock.mockReturnValue(now + cache.TTL_MS + 1);
    expect(cache.getCachedUser(user._id)).toBeNull();
    clock.mockRestore();
  });

  test('the user never contains secrets, and each request gets its own document', async () => {
    const user = await createStudent();
    const res = await me(user);
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.refreshToken).toBeUndefined();
    await me(user);
    const a = cache.getCachedUser(user._id);
    expect(a.password).toBeUndefined();
  });
});

describe('a change is seen on the very next request', () => {
  test('deactivating a user (admin) blocks them immediately', async () => {
    const user = await createStudent();
    expect((await me(user)).status).toBe(200); // now cached
    const res = await request(app).put(`/api/admin/users/${user._id}`).set(as(admin)).send({ isActive: false });
    expect(res.status).toBe(200);
    expect((await me(user)).status).toBe(401);
  });

  test('flagging a user (admin) blocks their writes immediately', async () => {
    const user = await createStudent();
    const post = () => request(app).post('/api/forum').set(as(user)).send({ title: 'Hello there', content: 'A first post', category: 'general' });
    await me(user); // cached
    await request(app).put(`/api/admin/users/${user._id}`).set(as(admin)).send({ isFlagged: true });
    const res = await post();
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/restricted/i);
  });

  test('a flag set by the fraud logic (direct update) is seen immediately', async () => {
    const user = await createStudent();
    await me(user); // cached
    await User.findByIdAndUpdate(user._id, { isFlagged: true, fraudScore: 90 });
    expect(cache.getCachedUser(user._id)).toBeNull();
    const res = await request(app).post('/api/forum').set(as(user)).send({ title: 'Hello there', content: 'A first post', category: 'general' });
    expect(res.status).toBe(403);
  });

  test('unflagging (resolving a fraud log style update) is seen immediately', async () => {
    const user = await createStudent({ isFlagged: true, fraudScore: 90 });
    const post = () => request(app).post('/api/forum').set(as(user)).send({ title: 'Hello there', content: 'A first post', category: 'general' });
    expect((await post()).status).toBe(403); // cached as flagged
    await User.findByIdAndUpdate(user._id, { isFlagged: false, fraudScore: 0 });
    expect((await post()).status).toBe(201);
  });

  test('a role change is seen immediately', async () => {
    const user = await createStudent();
    expect((await studentOnly(user)).status).toBe(200);
    await request(app).put(`/api/admin/users/${user._id}`).set(as(admin)).send({ role: 'alumni' });
    expect((await studentOnly(user)).status).toBe(403);
  });

  test('a verification status change is seen immediately', async () => {
    const alum = await createAlumnus();
    const alumniRoute = () => request(app).get('/api/admin/stats').set(as(alum)); // authorize('admin'): role check first
    await me(alum);
    await User.findByIdAndUpdate(alum._id, { verificationStatus: 'pending' });
    const fresh = await User.findById(alum._id);
    expect(fresh.verificationStatus).toBe('pending');
    expect(cache.getCachedUser(alum._id)).toBeNull();
    expect((await alumniRoute()).status).toBe(403);
  });

  test('saving a user document (password change) clears the entry', async () => {
    const user = await createStudent();
    await me(user);
    expect(cache.getCachedUser(user._id)).not.toBeNull();
    const doc = await User.findById(user._id);
    doc.password = 'AnotherPassw0rd!';
    await doc.save();
    expect(cache.getCachedUser(user._id)).toBeNull();
  });

  test('logout clears the entry', async () => {
    const user = await createStudent();
    await me(user);
    expect(cache.getCachedUser(user._id)).not.toBeNull();
    const res = await request(app).post('/api/auth/logout').set(as(user));
    expect(res.status).toBe(200);
    expect(cache.getCachedUser(user._id)).toBeNull();
  });

  test('deleting a user clears the entry and the token stops working', async () => {
    const user = await createStudent();
    await me(user);
    await User.deleteOne({ _id: user._id });
    expect((await me(user)).status).toBe(401);
  });

  test('a bulk update clears everyone', async () => {
    const a = await createStudent(); const b = await createStudent();
    await me(a); await me(b);
    await User.updateMany({ _id: { $in: [a._id, b._id] } }, { isActive: false });
    expect(cache.getCachedUser(a._id)).toBeNull();
    expect(cache.getCachedUser(b._id)).toBeNull();
    expect((await me(a)).status).toBe(401);
  });
});

describe('stale reads are never stored', () => {
  test('a read that started before an invalidation is not cached', () => {
    const id = 'abc123';
    const readEpoch = cache.currentEpoch();
    cache.invalidateUserCache(id); // the user changed while the read was in flight
    cache.cacheUser(id, { stale: true }, readEpoch);
    expect(cache.getCachedUser(id)).toBeNull();
  });

  test('a token for a user that does not exist is rejected and not cached', async () => {
    const user = await createStudent();
    const header = as(user);
    await User.deleteOne({ _id: user._id });
    const res = await request(app).get('/api/auth/me').set(header);
    expect(res.status).toBe(401);
    expect(cache.getCachedUser(user._id)).toBeNull();
  });
});
