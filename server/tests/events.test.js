const request = require('supertest');
const app = require('../src/app');
const Event = require('../src/modules/events/events.model');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, authHeader } = require('./helpers/users');

let student; let host;
const HOUR = 3600000;

beforeAll(async () => {
  await connectDb();
  student = await createStudent();
  host = await createAlumnus();
});
afterAll(disconnectDb);

const makeEvent = (hoursFromNow, over = {}) => Event.create({
  title: `Event ${hoursFromNow}h`, description: 'd', host: host._id, isPublished: true,
  scheduledAt: new Date(Date.now() + hoursFromNow * HOUR), ...over,
});
const rsvp = (id) => request(app).post(`/api/events/${id}/rsvp`).set('Authorization', authHeader(student));
const list = (query) => request(app).get('/api/events').query(query).set('Authorization', authHeader(student));

describe('RSVP', () => {
  test('a student can register for an upcoming event and cancel again', async () => {
    const ev = await makeEvent(48);
    const joined = await rsvp(ev._id);
    expect(joined.status).toBe(200);
    expect(joined.body.attending).toBe(true);
    expect((await rsvp(ev._id)).body.attending).toBe(false);
  });

  test('RSVP for a past event is rejected and nobody is added', async () => {
    const ev = await makeEvent(-48);
    const res = await rsvp(ev._id);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already taken place/i);
    expect((await Event.findById(ev._id)).attendees).toHaveLength(0);
  });
});

describe('list order', () => {
  beforeAll(async () => {
    await Event.deleteMany({});
    await makeEvent(72, { title: 'Later' });
    await makeEvent(24, { title: 'Soon' });
    await makeEvent(-24, { title: 'Recent past' });
    await makeEvent(-240, { title: 'Old past' });
  });

  test('when=upcoming is soonest first and has no past events', async () => {
    const titles = (await list({ when: 'upcoming' })).body.events.map((e) => e.title);
    expect(titles).toEqual(['Soon', 'Later']);
  });

  test('when=past is most recent first and has no upcoming events', async () => {
    const titles = (await list({ when: 'past' })).body.events.map((e) => e.title);
    expect(titles).toEqual(['Recent past', 'Old past']);
  });
});
