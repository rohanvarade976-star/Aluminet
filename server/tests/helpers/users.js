// Small helpers: create users, get a token, build an Authorization header.
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../../src/modules/users/users.model');

const PASSWORD = 'Passw0rd!';
// Hash once, cheaply (cost 4). Users are inserted with insertMany, which skips the model's slow
// bcrypt-12 hook; bcrypt.compare works with any cost, so real logins still pass.
const HASH = bcrypt.hashSync(PASSWORD, 4);

let counter = 0;

async function createUser(overrides = {}) {
  counter += 1;
  const [user] = await User.insertMany([{
    name: `Test User ${counter}`,
    email: `user${counter}@test.example`,
    password: HASH,
    role: 'student',
    verificationStatus: 'approved',
    isActive: true,
    ...overrides,
  }]);
  return user;
}

const createStudent = (o = {}) => createUser({ role: 'student', ...o });
const createAlumnus = (o = {}) => createUser({ role: 'alumni', ...o });
const createAdmin = (o = {}) => createUser({ role: 'admin', ...o });

// A valid access token without going through the login route (fast)
const tokenFor = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
const authHeader = (user) => `Bearer ${tokenFor(user)}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module.exports = { PASSWORD, createUser, createStudent, createAlumnus, createAdmin, tokenFor, authHeader, sleep };
