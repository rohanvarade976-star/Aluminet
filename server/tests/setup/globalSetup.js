// Starts ONE in-memory MongoDB for the whole run. Each test file gets its own database on it
// (see helpers/db.js), so files can run in parallel without seeing each other's data.
const { MongoMemoryServer } = require('mongodb-memory-server');

module.exports = async () => {
  const mongod = await MongoMemoryServer.create();
  globalThis.__MONGOD__ = mongod;
  process.env.MONGO_TEST_URI = mongod.getUri(); // inherited by the test workers
};
