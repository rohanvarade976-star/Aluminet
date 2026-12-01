const request = require('supertest');
const app = require('../src/app');
const ForumPost = require('../src/modules/forum/forum.model');
const { connectDb, disconnectDb } = require('./helpers/db');
const { createStudent, createAlumnus, authHeader } = require('./helpers/users');

let student; let alumnus;
beforeAll(async () => {
  await connectDb();
  student = await createStudent();
  alumnus = await createAlumnus();
});
afterAll(disconnectDb);

describe('forum list', () => {
  test('each post carries its reply count but not the replies themselves', async () => {
    await ForumPost.create({
      title: 'With replies', content: 'c', author: student._id,
      replies: [{ author: alumnus._id, content: 'one' }, { author: student._id, content: 'two' }, { author: alumnus._id, content: 'three' }],
    });
    await ForumPost.create({ title: 'No replies', content: 'c', author: student._id });

    const res = await request(app).get('/api/forum').set('Authorization', authHeader(student));
    expect(res.status).toBe(200);
    const byTitle = Object.fromEntries(res.body.posts.map((p) => [p.title, p]));
    expect(byTitle['With replies'].replyCount).toBe(3);
    expect(byTitle['No replies'].replyCount).toBe(0);
    expect(byTitle['With replies'].replies).toBeUndefined();
    expect(byTitle['With replies'].author.name).toMatch(/Test User/); // the author is still filled in
  });
});
