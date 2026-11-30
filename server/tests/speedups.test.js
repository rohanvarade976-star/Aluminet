// Behaviour that must not change while the dashboard, chat list and unread count get faster.
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/modules/users/users.model');
const JobPosting = require('../src/modules/jobs/jobs.model');
const Message = require('../src/modules/chat/chat.model');
const Notification = require('../src/modules/notifications/notifications.model');
const { findMatchesForStudent, clearMatchCache } = require('../src/modules/mentorship/matching.engine');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, createAdmin, authHeader } = require('./helpers/users');

const as = (user) => ({ Authorization: authHeader(user) });
beforeAll(connectDb);
afterAll(disconnectDb);
beforeEach(() => clearMatchCache());

describe('student summary', () => {
  test('carries the top matches itself, so the dashboard needs one request', async () => {
    const student = await createStudent({ skills: ['Python', 'Go'], interests: ['AI', 'Cloud'] });
    await createAlumnus({ name: 'Match One', skills: ['Python', 'Go'], interests: ['AI', 'Cloud'] });
    const res = await request(app).get('/api/users/me/summary').set(as(student));
    expect(res.status).toBe(200);
    expect(res.body.matchCount).toBeGreaterThanOrEqual(1);
    expect(res.body.topMatches[0].mentor.name).toBe('Match One');
    expect(res.body.topMatches.length).toBeLessThanOrEqual(3);
    const direct = await request(app).get('/api/mentors/matches').set(as(student));
    expect(direct.body.matches[0].mentor.name).toBe('Match One'); // the old endpoint still works
  });

  test('recommended jobs: case-insensitive skill overlap, most shared first, closed jobs left out', async () => {
    const student = await createStudent({ skills: ['react', ' Node '] });
    const poster = await createAlumnus();
    const mk = (title, skills, extra = {}) => JobPosting.create({ title, company: 'Acme', description: 'd', postedBy: poster._id, skills, ...extra });
    await mk('Both', ['React', 'node']);
    await mk('One', ['REACT', 'Java']);
    await mk('None', ['Rust']);
    await mk('Closed', ['React', 'Node'], { isActive: false });
    const res = await request(app).get('/api/users/me/summary').set(as(student));
    expect(res.body.recommendedJobs.map((j) => j.title)).toEqual(['Both', 'One']);
    expect(res.body.recommendedJobs[0].matchingSkills).toHaveLength(2);
  });

  test('a student with no skills gets no recommended jobs', async () => {
    const student = await createStudent({ skills: [] });
    const res = await request(app).get('/api/users/me/summary').set(as(student));
    expect(res.body.recommendedJobs).toEqual([]);
  });
});

describe('match cache', () => {
  test('is reused for the same student, and cleared when their profile changes', async () => {
    const student = await createStudent({ skills: ['Python'], interests: ['AI'] });
    const spy = jest.spyOn(User, 'find');
    await findMatchesForStudent(student);
    await findMatchesForStudent(student);
    expect(spy).toHaveBeenCalledTimes(1);

    await request(app).put('/api/users/profile').set(as(student)).send({ skills: ['Go'] });
    await findMatchesForStudent(student);
    expect(spy.mock.calls.filter(([q]) => q && q.role === 'alumni')).toHaveLength(2);
    spy.mockRestore();
  });
});

describe('unread count', () => {
  test('is its own cheap endpoint and counts only your unread notifications', async () => {
    const [a, b] = [await createStudent(), await createStudent()];
    await Notification.create({ recipient: a._id, type: 'mention', title: '1', message: 'm' });
    await Notification.create({ recipient: a._id, type: 'mention', title: '2', message: 'm', isRead: true });
    await Notification.create({ recipient: b._id, type: 'mention', title: '3', message: 'm' });
    const res = await request(app).get('/api/notifications/unread-count').set(as(a));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ unreadCount: 1 });
    expect((await request(app).get('/api/notifications/unread-count')).status).toBe(401);
  });
});

describe('chat room list', () => {
  test('latest message per room, newest first, with the other person in one lookup', async () => {
    const me = await createStudent(); const p1 = await createStudent(); const p2 = await createStudent();
    const room1 = [me._id, p1._id].map(String).sort().join('_');
    const room2 = [me._id, p2._id].map(String).sort().join('_');
    const msg = (room, content, at) => Message.create({ room, sender: me._id, content, createdAt: new Date(at) });
    await msg(room1, 'first', '2024-01-01T10:00:00Z');
    await msg(room1, 'second', '2024-01-01T11:00:00Z');
    await msg(room2, 'newer room', '2024-01-02T10:00:00Z');
    await msg('general', 'public', '2024-01-01T09:00:00Z');

    const spy = jest.spyOn(User, 'find');
    const res = await request(app).get('/api/chat/rooms').set(as(me));
    expect(res.status).toBe(200);
    const rooms = res.body.rooms;
    expect(rooms.map((r) => r._id)).toEqual([room2, room1, 'general']);
    expect(rooms.find((r) => r._id === room1).lastMessage).toBe('second');
    expect(rooms[0].otherUser._id).toBe(String(p2._id));
    expect(rooms[1].otherUser.name).toBe(p1.name);
    expect(rooms[2].otherUser).toBeUndefined();
    expect(spy.mock.calls.filter(([q]) => q && q._id && q._id.$in)).toHaveLength(1); // one lookup for both people
    spy.mockRestore();
  });
});

describe('compression', () => {
  test('large JSON responses are gzipped when the client accepts it', async () => {
    const admin = await createAdmin();
    await Promise.all(Array.from({ length: 30 }, (_, i) => createStudent({ bio: 'x'.repeat(200) + i })));
    const res = await request(app).get('/api/admin/users?limit=50').set(as(admin)).set('Accept-Encoding', 'gzip');
    expect(res.headers['content-encoding']).toBe('gzip');
    expect(res.body.users.length).toBeGreaterThan(20); // supertest decompresses it
  });
});
