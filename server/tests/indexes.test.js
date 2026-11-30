const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { connectDb, disconnectDb } = require('./helpers/db');

// Load every model
const modulesDir = path.join(__dirname, '../src/modules');
fs.readdirSync(modulesDir).forEach((dir) => {
  fs.readdirSync(path.join(modulesDir, dir)).filter((f) => f.endsWith('.model.js')).forEach((f) => require(path.join(modulesDir, dir, f)));
});
require('../src/jobs/systemState.model');

// model -> the indexes its queries need ({ key, unique? }). Each one is explained next to the schema.
const EXPECTED = {
  User: [
    { key: { email: 1 }, unique: true },
    { key: { role: 1, verificationStatus: 1, isActive: 1 } },
    { key: { createdAt: -1 } },
    { key: { isActive: 1, points: -1 } },
  ],
  Message: [
    { key: { room: 1, createdAt: -1, _id: -1 } },
    { key: { sender: 1 } },
    { key: { createdAt: 1 } },
  ],
  MentorSession: [{ key: { mentor: 1, scheduledAt: 1 } }, { key: { mentee: 1, scheduledAt: 1 } }],
  Notification: [{ key: { recipient: 1, createdAt: -1 } }, { key: { recipient: 1, isRead: 1, createdAt: -1 } }],
  JobPosting: [{ key: { isActive: 1, createdAt: -1 } }],
  Event: [{ key: { isPublished: 1, scheduledAt: 1 } }],
  ForumPost: [{ key: { isPinned: -1, createdAt: -1 } }, { key: { author: 1 } }],
  StudyGroup: [{ key: { isActive: 1, isPublic: 1, createdAt: -1 } }, { key: { members: 1, updatedAt: -1 } }],
  VerificationRequest: [{ key: { user: 1 }, unique: true }, { key: { status: 1, createdAt: -1 } }],
  FraudLog: [{ key: { resolved: 1, createdAt: -1 } }],
  Achievement: [{ key: { user: 1, type: 1 }, unique: true }],
  ResumeAnalysis: [{ key: { user: 1 }, unique: true }],
  SystemState: [{ key: { key: 1 }, unique: true }],
};

let actual; // model name -> indexes as MongoDB reports them

beforeAll(async () => {
  await connectDb();
  actual = {};
  for (const name of Object.keys(EXPECTED)) {
    const model = mongoose.model(name);
    await model.createCollection().catch(() => {}); // syncIndexes needs the collection to exist
    await model.syncIndexes();
    actual[name] = await model.collection.indexes();
  }
});
afterAll(disconnectDb);

describe('indexes the queries rely on', () => {
  test('every model in the app is covered by this list (add new models here)', () => {
    expect(mongoose.modelNames().sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const [model, wanted] of Object.entries(EXPECTED)) {
    test(`${model} has ${wanted.length} expected index${wanted.length > 1 ? 'es' : ''} (after syncIndexes)`, () => {
      for (const { key, unique } of wanted) {
        const found = actual[model].find((i) => JSON.stringify(i.key) === JSON.stringify(key));
        expect({ model, key, exists: !!found }).toEqual({ model, key, exists: true });
        if (unique) expect(found.unique).toBe(true);
      }
    });
  }

  test('email is unique: a second account with the same email is rejected by the database', async () => {
    const User = mongoose.model('User');
    const doc = { name: 'A', email: 'same@test.example', password: 'x'.repeat(10) };
    await User.insertMany([doc]);
    await expect(User.insertMany([{ ...doc, name: 'B' }])).rejects.toMatchObject({ code: 11000 });
  });

  test('the old single-field index on notifications.recipient is gone (the compound ones cover it)', () => {
    expect(actual.Notification.find((i) => JSON.stringify(i.key) === JSON.stringify({ recipient: 1 }))).toBeUndefined();
  });
});
