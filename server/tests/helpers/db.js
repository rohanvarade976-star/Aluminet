// Each test file connects to its own database on the shared in-memory MongoDB.
const mongoose = require('mongoose');

let counter = 0;

async function connectDb() {
  const name = `test_${process.pid}_${Date.now()}_${counter++}`;
  await mongoose.connect(`${process.env.MONGO_TEST_URI}${name}`);
}

// Empties every collection (keeps indexes), for tests that need a clean slate
async function clearDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

async function disconnectDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

module.exports = { connectDb, clearDb, disconnectDb };
