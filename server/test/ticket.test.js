import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import Ticket from '../src/models/Ticket.js';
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

let admin;
let creator;
let assignee;
let outsider;
let tokens;

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function createTicket(token, overrides = {}) {
  return request(app)
    .post('/api/tickets')
    .set(auth(token))
    .send({
      title: 'VPN access unavailable',
      description: 'The remote access connection fails on login.',
      category: 'network',
      priority: 'high',
      ...overrides,
    });
}

before(async () => {
  await mongoose.connect(testMongoUri);
  await mongoose.connection.dropDatabase();
  await Promise.all([User.init(), Ticket.init()]);

  [admin, creator, assignee, outsider] = await User.create([
    {
      name: 'Ticket Admin',
      email: 'ticket-admin@example.com',
      passwordHash: 'Password123',
      role: 'admin',
    },
    {
      name: 'Ticket Creator',
      email: 'ticket-creator@example.com',
      passwordHash: 'Password123',
      role: 'user',
    },
    {
      name: 'Ticket Assignee',
      email: 'ticket-assignee@example.com',
      passwordHash: 'Password123',
      role: 'user',
    },
    {
      name: 'Ticket Outsider',
      email: 'ticket-outsider@example.com',
      passwordHash: 'Password123',
      role: 'user',
    },
  ]);
  tokens = {
    admin: signAuthToken(admin.id),
    creator: signAuthToken(creator.id),
    assignee: signAuthToken(assignee.id),
    outsider: signAuthToken(outsider.id),
  };
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('creates tickets with safe defaults and validates ticket input', async () => {
  const created = await createTicket(tokens.creator, {
    createdBy: admin.id,
    assignedTo: assignee.id,
    status: 'closed',
    resolvedAt: new Date().toISOString(),
  });
  assert.equal(created.status, 400);

  const response = await createTicket(tokens.creator);
  assert.equal(response.status, 201);
  assert.equal(response.body.ticket.status, 'open');
  assert.equal(response.body.ticket.priority, 'high');
  assert.equal(response.body.ticket.createdBy, creator.id);
  assert.equal(response.body.ticket.assignedTo, null);
  assert.equal(response.body.ticket.resolvedAt, null);

  const invalid = await createTicket(tokens.creator, { category: 'finance' });
  assert.equal(invalid.status, 400);
});

test('enforces ticket visibility and validates IDs and missing tickets', async () => {
  const ticketId = (await createTicket(tokens.creator, { title: 'Creator visible ticket' })).body.ticket.id;

  const creatorRead = await request(app)
    .get(`/api/tickets/${ticketId}`)
    .set(auth(tokens.creator));
  assert.equal(creatorRead.status, 200);

  const outsiderRead = await request(app)
    .get(`/api/tickets/${ticketId}`)
    .set(auth(tokens.outsider));
  assert.equal(outsiderRead.status, 404);

  const invalidId = await request(app)
    .get('/api/tickets/not-an-object-id')
    .set(auth(tokens.creator));
  assert.equal(invalidId.status, 400);

  const missing = await request(app)
    .get(`/api/tickets/${new mongoose.Types.ObjectId()}`)
    .set(auth(tokens.admin));
  assert.equal(missing.status, 404);
});

test('allows creator edits only while open and prevents non-admin assignment', async () => {
  const ticketId = (await createTicket(tokens.creator, { title: 'Editable own ticket' })).body.ticket.id;
  const edited = await request(app)
    .patch(`/api/tickets/${ticketId}`)
    .set(auth(tokens.creator))
    .send({ title: 'Updated own ticket title', priority: 'critical' });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.ticket.title, 'Updated own ticket title');

  const assignment = await request(app)
    .patch(`/api/tickets/${ticketId}`)
    .set(auth(tokens.creator))
    .send({ assignedTo: assignee.id });
  assert.equal(assignment.status, 403);

  const illegalStatus = await request(app)
    .patch(`/api/tickets/${ticketId}`)
    .set(auth(tokens.creator))
    .send({ status: 'resolved' });
  assert.equal(illegalStatus.status, 403);

  const adminAssign = await request(app)
    .patch(`/api/tickets/${ticketId}`)
    .set(auth(tokens.admin))
    .send({ assignedTo: assignee.id });
  assert.equal(adminAssign.status, 200);
  assert.equal(adminAssign.body.ticket.assignedTo, assignee.id);

  const invalidAssignee = await request(app)
    .patch(`/api/tickets/${ticketId}`)
    .set(auth(tokens.admin))
    .send({ assignedTo: new mongoose.Types.ObjectId().toString() });
  assert.equal(invalidAssignee.status, 400);
});

test('allows assigned users to advance tickets and admins to close them', async () => {
  const ticketId = (await createTicket(tokens.creator, { title: 'Assigned workflow ticket' })).body.ticket.id;
  const assign = await request(app)
    .patch(`/api/tickets/${ticketId}`)
    .set(auth(tokens.admin))
    .send({ assignedTo: assignee.id });
  assert.equal(assign.status, 200);

  const start = await request(app)
    .patch(`/api/tickets/${ticketId}`)
    .set(auth(tokens.assignee))
    .send({ status: 'in_progress' });
  assert.equal(start.status, 200);
  assert.equal(start.body.ticket.status, 'in_progress');

  const resolve = await request(app)
    .patch(`/api/tickets/${ticketId}`)
    .set(auth(tokens.assignee))
    .send({ status: 'resolved' });
  assert.equal(resolve.status, 200);
  assert.ok(resolve.body.ticket.resolvedAt);

  const closeAsAssignee = await request(app)
    .patch(`/api/tickets/${ticketId}`)
    .set(auth(tokens.assignee))
    .send({ status: 'closed' });
  assert.equal(closeAsAssignee.status, 403);

  const closeAsAdmin = await request(app)
    .patch(`/api/tickets/${ticketId}`)
    .set(auth(tokens.admin))
    .send({ status: 'closed' });
  assert.equal(closeAsAdmin.status, 200);
  assert.equal(closeAsAdmin.body.ticket.status, 'closed');
  assert.equal(closeAsAdmin.body.ticket.resolvedAt, null);
});

test('searches and filters tickets with validated pagination and sorting', async () => {
  await createTicket(tokens.admin, {
    title: 'Database latency incident',
    description: 'Slow database query response',
    category: 'cloud',
    priority: 'critical',
  });
  await createTicket(tokens.admin, {
    title: 'Laptop replacement request',
    description: 'Hardware device replacement required',
    category: 'hardware',
    priority: 'low',
  });
  await createTicket(tokens.admin, {
    title: 'Application access issue',
    description: 'Unable to access the internal software',
    category: 'access',
    priority: 'medium',
  });

  const search = await request(app)
    .get('/api/tickets?q=database')
    .set(auth(tokens.admin));
  assert.equal(search.status, 200);
  assert.equal(search.body.pagination.total, 1);
  assert.match(search.body.tickets[0].title, /Database/i);

  const filtered = await request(app)
    .get('/api/tickets?priority=low&category=hardware&sort=title&order=asc')
    .set(auth(tokens.admin));
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.pagination.total, 1);
  assert.equal(filtered.body.tickets[0].category, 'hardware');
  assert.equal(filtered.body.tickets[0].priority, 'low');

  const page = await request(app)
    .get('/api/tickets?page=1&limit=2&sort=createdAt&order=desc')
    .set(auth(tokens.admin));
  assert.equal(page.status, 200);
  assert.equal(page.body.tickets.length, 2);
  assert.equal(page.body.pagination.page, 1);
  assert.equal(page.body.pagination.limit, 2);
  assert.ok(page.body.pagination.total >= 3);

  const invalidSort = await request(app)
    .get('/api/tickets?sort=passwordHash')
    .set(auth(tokens.admin));
  assert.equal(invalidSort.status, 400);
  const invalidStatus = await request(app)
    .get('/api/tickets?status=unknown')
    .set(auth(tokens.admin));
  assert.equal(invalidStatus.status, 400);
});

test('returns dashboard statistics scoped to each user and all tickets to admins', async () => {
  const creatorTicket = await createTicket(tokens.creator, {
    title: 'Dashboard creator ticket',
    priority: 'critical',
  });
  await createTicket(tokens.admin, {
    title: 'Dashboard admin-only ticket',
    priority: 'low',
  });
  const creatorStats = await request(app)
    .get('/api/dashboard/stats')
    .set(auth(tokens.creator));
  assert.equal(creatorStats.status, 200);
  assert.ok(creatorStats.body.stats.total >= 1);
  assert.ok(creatorStats.body.stats.critical >= 1);
  assert.ok(creatorStats.body.stats.priorityDistribution.critical >= 1);
  assert.ok(creatorStats.body.stats.recentTickets.some((ticket) => ticket.id === creatorTicket.body.ticket.id));
  assert.equal(
    creatorStats.body.stats.recentTickets.some((ticket) => ticket.title === 'Dashboard admin-only ticket'),
    false,
  );

  const adminStats = await request(app)
    .get('/api/dashboard/stats')
    .set(auth(tokens.admin));
  assert.equal(adminStats.status, 200);
  assert.ok(adminStats.body.stats.total > creatorStats.body.stats.total);
  assert.equal(typeof adminStats.body.stats.open, 'number');
  assert.equal(typeof adminStats.body.stats.in_progress, 'number');
  assert.equal(typeof adminStats.body.stats.resolved, 'number');
  assert.equal(typeof adminStats.body.stats.closed, 'number');
});
