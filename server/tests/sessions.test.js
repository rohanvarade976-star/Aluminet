const request = require('supertest');
const app = require('../src/app');
const MentorSession = require('../src/modules/mentorship/mentorship.model');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, authHeader } = require('./helpers/users');

let student; let mentor; let outsider;
const DAY = 86400000;

beforeAll(async () => {
  await connectDb();
  student = await createStudent();
  mentor = await createAlumnus({ currentRole: 'Engineer' });
  outsider = await createAlumnus();
});
afterAll(disconnectDb);

const book = (as = student, over = {}) => request(app).post('/api/mentors/sessions').set('Authorization', authHeader(as))
  .send({ mentorId: String(mentor._id), title: 'Career chat', scheduledAt: new Date(Date.now() + 2 * DAY).toISOString(), ...over });
const update = (id, as, body) => request(app).put(`/api/mentors/sessions/${id}`).set('Authorization', authHeader(as)).send(body);
// A session created directly in a given state (the API cannot book a session in the past)
const makeSession = (over) => MentorSession.create({
  mentor: mentor._id, mentee: student._id, title: 'Old session', scheduledAt: new Date(Date.now() - DAY), ...over,
});

describe('booking', () => {
  test('a student books a session; it starts pending', async () => {
    const res = await book();
    expect(res.status).toBe(201);
    expect(res.body.session.status).toBe('pending');
    expect(res.body.session.duration).toBe(60);
  });

  test("a mentor cannot book (it's a student action)", async () => {
    expect((await book(mentor)).status).toBe(403);
  });

  test('only verified alumni can be booked', async () => {
    const pending = await createAlumnus({ verificationStatus: 'pending' });
    expect((await book(student, { mentorId: String(pending._id) })).status).toBe(404);
    expect((await book(student, { mentorId: String(student._id) })).status).toBe(404); // not an alumnus at all
  });

  test('a missing title, a bad date, a too-short duration and a malformed mentor id are each a 400', async () => {
    for (const over of [{ title: '' }, { scheduledAt: 'whenever' }, { duration: 5 }, { mentorId: 'nope' }]) {
      expect((await book(student, over)).status).toBe(400);
    }
  });
});

describe('who can change what', () => {
  test('a student cannot confirm a session, the mentor can', async () => {
    const { body: { session } } = await book();
    const byStudent = await update(session._id, student, { status: 'confirmed' });
    expect(byStudent.status).toBe(403);
    expect(byStudent.body.error).toMatch(/cannot change this session from pending to confirmed/i);

    const byMentor = await update(session._id, mentor, { status: 'confirmed', meetLink: 'https://meet.example/abc' });
    expect(byMentor.status).toBe(200);
    expect(byMentor.body.session.status).toBe('confirmed');
    expect(byMentor.body.session.meetLink).toBe('https://meet.example/abc');
  });

  test('only the mentor can add a meeting link or notes', async () => {
    const { body: { session } } = await book();
    expect((await update(session._id, student, { meetLink: 'https://x.example' })).status).toBe(403);
    expect((await update(session._id, student, { notes: 'hello' })).status).toBe(403);
  });

  test('someone who is not part of the session cannot touch it', async () => {
    const { body: { session } } = await book();
    expect((await update(session._id, outsider, { status: 'cancelled' })).status).toBe(403);
  });

  test('an unknown or malformed session id is a 404', async () => {
    expect((await update('000000000000000000000000', mentor, { notes: 'x' })).status).toBe(404);
    expect((await update('not-an-id', mentor, { notes: 'x' })).status).toBe(404);
  });
});

describe('rating', () => {
  test('a mentor cannot rate a session, even a completed one', async () => {
    const session = await makeSession({ status: 'completed' });
    const res = await update(session._id, mentor, { rating: 5 });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/only the mentee/i);
  });

  test('the student cannot rate before it is completed', async () => {
    const { body: { session } } = await book();
    const res = await update(session._id, student, { rating: 5 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/after it is completed/i);
  });

  test('the student rates a completed session once, with a whole number from 1 to 5', async () => {
    const session = await makeSession({ status: 'completed' });
    expect((await update(session._id, student, { rating: 6 })).status).toBe(400);
    expect((await update(session._id, student, { rating: 3.5 })).status).toBe(400);

    const ok = await update(session._id, student, { rating: 5, feedback: 'Very helpful' });
    expect(ok.status).toBe(200);
    expect(ok.body.session.rating).toBe(5);

    const twice = await update(session._id, student, { rating: 4 });
    expect(twice.status).toBe(400);
    expect(twice.body.error).toMatch(/already been rated/i);
  });
});

describe('completing and cancelling', () => {
  test('a session cannot be completed before its scheduled time', async () => {
    const { body: { session } } = await book();
    await update(session._id, mentor, { status: 'confirmed' });
    const res = await update(session._id, mentor, { status: 'completed' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/before the scheduled time/i);
  });

  test('either side can cancel a pending request', async () => {
    const a = (await book()).body.session;
    expect((await update(a._id, student, { status: 'cancelled' })).status).toBe(200);
    const b = (await book()).body.session;
    expect((await update(b._id, mentor, { status: 'cancelled' })).status).toBe(200);
  });

  test('a confirmed session that has not started can be cancelled', async () => {
    const session = await makeSession({ status: 'confirmed', scheduledAt: new Date(Date.now() + DAY) });
    expect((await update(session._id, student, { status: 'cancelled' })).status).toBe(200);
  });

  test('a confirmed session that has already started cannot', async () => {
    const session = await makeSession({ status: 'confirmed' }); // scheduled yesterday
    const res = await update(session._id, student, { status: 'cancelled' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already started/i);
  });

  test('completed and cancelled sessions are final', async () => {
    const done = await makeSession({ status: 'completed' });
    expect((await update(done._id, student, { status: 'cancelled' })).status).toBe(403);
    const cancelled = await makeSession({ status: 'cancelled' });
    expect((await update(cancelled._id, mentor, { status: 'confirmed' })).status).toBe(403);
  });

  test('an invalid status is a 400', async () => {
    const { body: { session } } = await book();
    expect((await update(session._id, mentor, { status: 'bogus' })).status).toBe(400);
  });
});
