const request = require('supertest');
const app = require('../src/app');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, createAdmin, authHeader } = require('./helpers/users');

let student; let otherStudent; let poster; let otherAlumnus; let admin;
const as = (user) => ({ Authorization: authHeader(user) });
const validJob = { title: 'Backend Engineer', company: 'Acme', description: 'Build APIs', type: 'full-time', skills: ['Go'], requirements: ['B.Tech'] };
const postJob = (user = poster, body = validJob) => request(app).post('/api/jobs').set(as(user)).send(body);

beforeAll(async () => {
  await connectDb();
  [student, otherStudent] = [await createStudent(), await createStudent()];
  [poster, otherAlumnus] = [await createAlumnus(), await createAlumnus()];
  admin = await createAdmin();
});
afterAll(disconnectDb);

describe('posting a job', () => {
  test('an alumnus can; the poster is the caller whatever the body says', async () => {
    const res = await postJob(poster, { ...validJob, postedBy: String(otherAlumnus._id), isActive: false, applicants: [String(student._id)] });
    expect(res.status).toBe(201);
    expect(res.body.job.title).toBe('Backend Engineer');
    expect(String(res.body.job.postedBy._id)).toBe(String(poster._id));
    expect(res.body.job.isActive).toBe(true);
    expect(res.body.job.applicantCount).toBe(0);
  });

  test('a student cannot post (403)', async () => {
    expect((await postJob(student)).status).toBe(403);
  });

  test('a missing title is a 400 that says so', async () => {
    const res = await postJob(poster, { ...validJob, title: '' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/job title is required/i);
    expect(res.body.details[0]).toMatchObject({ field: 'title' });
  });

  test('an unknown type, a bad apply email, a bad deadline and skills that are not text are each a 400', async () => {
    for (const over of [{ type: 'forever' }, { applyEmail: 'not-an-email' }, { deadline: 'soon' }, { skills: [1, 2] }]) {
      expect((await postJob(poster, { ...validJob, ...over })).status).toBe(400);
    }
  });
});

describe('applying', () => {
  let jobId;
  beforeAll(async () => { jobId = (await postJob()).body.job._id; });
  const apply = (user) => request(app).post(`/api/jobs/${jobId}/apply`).set(as(user));

  test('only students can apply: alumni and admins get 403', async () => {
    expect((await apply(poster)).status).toBe(403);
    expect((await apply(otherAlumnus)).status).toBe(403);
    expect((await apply(admin)).status).toBe(403);
  });

  test('a student applies, and a second click withdraws', async () => {
    const first = await apply(student);
    expect(first.body).toEqual({ applied: true, count: 1 });
    const second = await apply(student);
    expect(second.body).toEqual({ applied: false, count: 0 });
  });

  test('an unknown or malformed job id is a 404', async () => {
    expect((await request(app).post('/api/jobs/000000000000000000000000/apply').set(as(student))).status).toBe(404);
    expect((await request(app).post('/api/jobs/not-an-id/apply').set(as(student))).status).toBe(404);
  });
});

describe('who can see the applicants', () => {
  let jobId;
  beforeAll(async () => {
    jobId = (await postJob()).body.job._id;
    await request(app).post(`/api/jobs/${jobId}/apply`).set(as(student));
    await request(app).post(`/api/jobs/${jobId}/apply`).set(as(otherStudent));
  });
  const view = (user) => request(app).get(`/api/jobs/${jobId}`).set(as(user));

  test('a student gets the count and whether they applied, but never the list', async () => {
    const { job } = (await view(student)).body;
    expect(job.applicantCount).toBe(2);
    expect(job.applied).toBe(true);
    expect(job).not.toHaveProperty('applicants');
    expect(job).not.toHaveProperty('saved');
  });

  test('another alumnus does not see the list either', async () => {
    const { job } = (await view(otherAlumnus)).body;
    expect(job.applicantCount).toBe(2);
    expect(job).not.toHaveProperty('applicants');
  });

  test('the poster and admins see who applied', async () => {
    const asPoster = (await view(poster)).body.job;
    expect(asPoster.applicants.map((a) => String(a._id)).sort()).toEqual([String(student._id), String(otherStudent._id)].sort());
    expect((await view(admin)).body.job.applicants).toHaveLength(2);
  });

  test('the list endpoint hides applicant ids from students too', async () => {
    const res = await request(app).get('/api/jobs').set(as(student));
    const job = res.body.jobs.find((j) => j._id === jobId);
    expect(job.applicantCount).toBe(2);
    expect(job).not.toHaveProperty('applicants');
  });

  test('a malformed id is a 404', async () => {
    expect((await request(app).get('/api/jobs/not-an-id').set(as(student))).status).toBe(404);
  });
});

describe('deleting', () => {
  test('only the poster or an admin', async () => {
    const jobId = (await postJob()).body.job._id;
    expect((await request(app).delete(`/api/jobs/${jobId}`).set(as(student))).status).toBe(403);
    expect((await request(app).delete(`/api/jobs/${jobId}`).set(as(otherAlumnus))).status).toBe(403);
    expect((await request(app).delete(`/api/jobs/${jobId}`).set(as(poster))).status).toBe(200);
    expect((await request(app).get(`/api/jobs/${jobId}`).set(as(student))).status).toBe(404);

    const another = (await postJob()).body.job._id;
    expect((await request(app).delete(`/api/jobs/${another}`).set(as(admin))).status).toBe(200);
  });
});

describe('searching the list', () => {
  test('regex characters in the search are plain text (no crash, no match-everything)', async () => {
    await postJob(poster, { ...validJob, title: 'Search target role' });
    const paren = await request(app).get('/api/jobs').query({ search: '(' }).set(as(student));
    expect(paren.status).toBe(200);
    expect(paren.body.jobs).toEqual([]);
    const dotStar = await request(app).get('/api/jobs').query({ search: '.*' }).set(as(student));
    expect(dotStar.status).toBe(200);
    expect(dotStar.body.jobs).toEqual([]);
    const real = await request(app).get('/api/jobs').query({ search: 'target' }).set(as(student));
    expect(real.body.jobs.length).toBeGreaterThan(0);
  });
});
