const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const { canAccessRoom } = require('../src/modules/chat/chat.access');
const StudyGroup = require('../src/modules/study-groups/studyGroups.model');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, createAdmin, authHeader } = require('./helpers/users');

let alice; let bob; let carol; let admin; let group;
const directRoom = (a, b) => `${a._id}_${b._id}`;

beforeAll(async () => {
  await connectDb();
  [alice, bob, carol, admin] = [await createStudent(), await createAlumnus(), await createStudent(), await createAdmin()];
  group = await StudyGroup.create({ name: 'Group', subject: 'Testing', creator: alice._id, members: [alice._id, bob._id] });
});
afterAll(disconnectDb);

describe('canAccessRoom', () => {
  test('a direct room is open to the two people in its name, in either order', async () => {
    expect(await canAccessRoom(alice, directRoom(alice, bob))).toBe(true);
    expect(await canAccessRoom(bob, directRoom(alice, bob))).toBe(true);
    expect(await canAccessRoom(alice, directRoom(bob, alice))).toBe(true);
  });

  test('a third person is refused', async () => {
    expect(await canAccessRoom(carol, directRoom(alice, bob))).toBe(false);
  });

  test('admins get no special access to other people\'s rooms', async () => {
    expect(await canAccessRoom(admin, directRoom(alice, bob))).toBe(false);
    expect(await canAccessRoom(admin, `group:${group._id}`)).toBe(false);
  });

  test('a study group room is only for its members', async () => {
    expect(await canAccessRoom(alice, `group:${group._id}`)).toBe(true);
    expect(await canAccessRoom(bob, `group:${group._id}`)).toBe(true);
    expect(await canAccessRoom(carol, `group:${group._id}`)).toBe(false);
  });

  test('a personal room (user:<id>) is only for that user', async () => {
    expect(await canAccessRoom(alice, `user:${alice._id}`)).toBe(true);
    expect(await canAccessRoom(alice, `user:${bob._id}`)).toBe(false);
  });

  test('anything that is not a real room is refused (empty, free text, bad ids, unknown group, wrong types)', async () => {
    const unknownGroup = `group:${new mongoose.Types.ObjectId()}`;
    for (const room of ['', 'general', 'user:not-an-id', unknownGroup, 42, undefined]) {
      expect(await canAccessRoom(alice, room)).toBe(false);
    }
  });

  test('no user means no access', async () => {
    expect(await canAccessRoom(null, `user:${alice._id}`)).toBe(false);
  });
});

describe('the same rules over HTTP', () => {
  test('a member can read the room, an outsider gets 403', async () => {
    const room = directRoom(alice, bob);
    expect((await request(app).get(`/api/chat/rooms/${room}`).set('Authorization', authHeader(alice))).status).toBe(200);
    expect((await request(app).get(`/api/chat/rooms/${room}`).set('Authorization', authHeader(carol))).status).toBe(403);
    expect((await request(app).get(`/api/chat/rooms/${room}`).set('Authorization', authHeader(admin))).status).toBe(403);
    expect((await request(app).get(`/api/chat/rooms/${room}`)).status).toBe(401);
  });
});
