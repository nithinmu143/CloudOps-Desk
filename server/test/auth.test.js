import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { signAuthToken } from '../src/config/auth.js';

const appMongoUri = process.env.MONGODB_URI;
const testMongoUri =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/cloudops_desk_test';
const testDbName = new URL(testMongoUri).pathname.slice(1);
const appDbName = appMongoUri ? new URL(appMongoUri).pathname.slice(1) : null;

if (!/(^|[_-])test($|[_-])/i.test(testDbName) || testDbName === appDbName) {
  throw new Error('TEST_MONGODB_URI must point to a dedicated test database, not the application database.');
}

process.env.JWT_SECRET ||= 'test-only-jwt-secret-with-more-than-32-bytes';

let regularUser;
let adminUser;
let regularToken;

before(async () => {
  await mongoose.connect(testMongoUri);
  await mongoose.connection.dropDatabase();
  await User.init();
  regularUser = await User.create({
    name: 'Regular User',
    email: 'regular@example.com',
    passwordHash: 'Password123',
    role: 'user',
  });
  adminUser = await User.create({
    name: 'Admin User',
    email: 'admin@example.com',
    passwordHash: 'Password123',
    role: 'admin',
  });
  regularToken = signAuthToken(regularUser.id);
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('registers a regular user and never accepts a caller-selected role', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'New User',
      email: 'NEW@example.com',
      password: 'StrongPass123',
      role: 'admin',
    });

  assert.equal(response.status, 400);
  assert.equal(await User.exists({ email: 'new@example.com' }), null);

  const success = await request(app).post('/api/auth/register').send({
    name: 'New User',
    email: 'NEW@example.com',
    password: 'StrongPass123',
  });
  assert.equal(success.status, 201);
  assert.equal(success.body.user.role, 'user');
  assert.equal(success.body.user.email, 'new@example.com');
  assert.ok(success.body.token);
  assert.equal(JSON.stringify(success.body).includes('passwordHash'), false);
  assert.equal(JSON.stringify(success.body).includes('StrongPass123'), false);
});

test('rejects duplicate registration', async () => {
  const response = await request(app).post('/api/auth/register').send({
    name: 'Regular User',
    email: 'REGULAR@example.com',
    password: 'AnotherPass123',
  });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.message, 'An account with this email already exists.');
});

test('validates registration names, emails, and bcrypt password byte limits', async () => {
  const invalidCases = [
    { name: 'A', email: 'invalid-email', password: 'StrongPass123' },
    { name: 'Valid Name', email: 'valid@example.com', password: 'short' },
    { name: 'Valid Name', email: 'long@example.com', password: 'é'.repeat(37) },
  ];

  for (const body of invalidCases) {
    const response = await request(app).post('/api/auth/register').send(body);
    assert.equal(response.status, 400);
    assert.equal(response.body.error.message, 'Invalid request data.');
  }
});

test('logs in and rejects invalid credentials', async () => {
  const success = await request(app).post('/api/auth/login').send({
    email: 'regular@example.com',
    password: 'Password123',
  });
  assert.equal(success.status, 200);
  assert.ok(success.body.token);
  assert.equal(success.body.user.role, 'user');

  const failure = await request(app).post('/api/auth/login').send({
    email: 'regular@example.com',
    password: 'wrong-password',
  });
  assert.equal(failure.status, 401);
  assert.equal(failure.body.error.message, 'Invalid email or password.');
});

test('protects /auth/me and rejects missing, invalid, and expired tokens', async () => {
  const noToken = await request(app).get('/api/auth/me');
  assert.equal(noToken.status, 401);

  const invalid = await request(app)
    .get('/api/auth/me')
    .set('Authorization', 'Bearer invalid-token');
  assert.equal(invalid.status, 401);

  const jwt = await import('jsonwebtoken');
  const expired = jwt.default.sign({ sub: regularUser.id }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: -1,
    issuer: process.env.JWT_ISSUER || 'cloudops-desk',
    audience: process.env.JWT_AUDIENCE || 'cloudops-desk-api',
  });
  const expiredResponse = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${expired}`);
  assert.equal(expiredResponse.status, 401);

  const success = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${regularToken}`);
  assert.equal(success.status, 200);
  assert.equal(success.body.user.email, regularUser.email);
  assert.equal(JSON.stringify(success.body).includes('passwordHash'), false);
});

test('allows only admins to list users', async () => {
  const denied = await request(app)
    .get('/api/users')
    .set('Authorization', `Bearer ${regularToken}`);
  assert.equal(denied.status, 403);

  const adminToken = signAuthToken(adminUser.id);
  const allowed = await request(app)
    .get('/api/users')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.body.users.length, 3);
  assert.equal(JSON.stringify(allowed.body).includes('passwordHash'), false);
});

test('returns a fixed not-found message without reflecting sensitive query data', async () => {
  const response = await request(app).get('/api/private?token=do-not-reflect-this');
  assert.equal(response.status, 404);
  assert.equal(JSON.stringify(response.body).includes('do-not-reflect-this'), false);
});
