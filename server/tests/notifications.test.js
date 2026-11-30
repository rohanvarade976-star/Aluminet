const request = require('supertest');
const app = require('../src/app');
const Notification = require('../src/modules/notifications/notifications.model');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, authHeader } = require('./helpers/users');

let alice; let bob; let aliceNote; let bobNote;
const as = (user) => ({ Authorization: authHeader(user) });
const note = (recipient, title) => Notification.create({ recipient: recipient._id, type: 'mention', title, message: 'm' });

beforeEach(async () => {
  await Notification.deleteMany({});
  aliceNote = await note(alice, "Alice's");
  bobNote = await note(bob, "Bob's");
});

beforeAll(async () => {
  await connectDb();
  [alice, bob] = [await createStudent(), await createStudent()];
});
afterAll(disconnectDb);

describe('notifications belong to their owner', () => {
  test('the list only shows your own', async () => {
    const res = await request(app).get('/api/notifications').set(as(alice));
    expect(res.body.notifications.map((n) => n.title)).toEqual(["Alice's"]);
    expect(res.body.unreadCount).toBe(1);
  });

  test("marking someone else's notification as read is a 404 and changes nothing", async () => {
    const res = await request(app).put(`/api/notifications/${bobNote._id}/read`).set(as(alice));
    expect(res.status).toBe(404);
    expect((await Notification.findById(bobNote._id)).isRead).toBe(false);
  });

  test("deleting someone else's notification is a 404 and deletes nothing", async () => {
    const res = await request(app).delete(`/api/notifications/${bobNote._id}`).set(as(alice));
    expect(res.status).toBe(404);
    expect(await Notification.findById(bobNote._id)).not.toBeNull();
  });

  test('you can mark and delete your own', async () => {
    expect((await request(app).put(`/api/notifications/${aliceNote._id}/read`).set(as(alice))).status).toBe(200);
    expect((await Notification.findById(aliceNote._id)).isRead).toBe(true);
    expect((await request(app).delete(`/api/notifications/${aliceNote._id}`).set(as(alice))).status).toBe(200);
    expect(await Notification.findById(aliceNote._id)).toBeNull();
  });

  test('"mark all read" only touches your own', async () => {
    expect((await request(app).put('/api/notifications/read-all').set(as(alice))).status).toBe(200);
    expect((await Notification.findById(aliceNote._id)).isRead).toBe(true);
    expect((await Notification.findById(bobNote._id)).isRead).toBe(false);
  });

  test('an unknown or malformed id is a 404', async () => {
    expect((await request(app).put('/api/notifications/000000000000000000000000/read').set(as(alice))).status).toBe(404);
    expect((await request(app).delete('/api/notifications/not-an-id').set(as(alice))).status).toBe(404);
  });

  test('you must be logged in', async () => {
    expect((await request(app).get('/api/notifications')).status).toBe(401);
  });
});
