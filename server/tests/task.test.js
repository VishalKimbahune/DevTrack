const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_milestone_3';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');
const { Project } = require('../src/models/Project.model');
const { Task } = require('../src/models/Task.model');

function signUserToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Tasks API Integration Tests', () => {
  let mongoServer;
  const app = createApp();

  let ownerUser;
  let memberUser;
  let secondMemberUser;
  let outsiderUser;
  let ownerToken;
  let memberToken;
  let secondMemberToken;
  let outsiderToken;
  let projectA;
  let projectB;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  }, 180000);

  beforeEach(async () => {
    ownerUser = await User.create({
      name: 'Owner Dev',
      email: 'owner@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
    });
    memberUser = await User.create({
      name: 'Member One',
      email: 'member1@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });
    secondMemberUser = await User.create({
      name: 'Member Two',
      email: 'member2@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });
    outsiderUser = await User.create({
      name: 'Outsider Dev',
      email: 'outsider@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
    });

    ownerToken = signUserToken(ownerUser);
    memberToken = signUserToken(memberUser);
    secondMemberToken = signUserToken(secondMemberUser);
    outsiderToken = signUserToken(outsiderUser);

    projectA = await Project.create({
      name: 'Project Alpha',
      owner: ownerUser._id,
      members: [memberUser._id, secondMemberUser._id],
    });

    projectB = await Project.create({
      name: 'Project Beta',
      owner: outsiderUser._id,
      members: [],
    });
  });

  afterEach(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([Task.deleteMany({}), Project.deleteMany({}), User.deleteMany({})]);
    }
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  describe('POST /api/projects/:projectId/tasks', () => {
    test('creates a task for a manager and populates safe user fields', async () => {
      const res = await request(app)
        .post(`/api/projects/${projectA._id}/tasks`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          title: 'Implement OAuth callback handler',
          description: 'Handle token exchange and error redirects',
          status: 'todo',
          priority: 'high',
          assignee: secondMemberUser._id.toString(),
          dueDate: '2026-12-28',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.task).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          title: 'Implement OAuth callback handler',
          status: 'todo',
          priority: 'high',
          createdBy: expect.objectContaining({
            id: ownerUser._id.toString(),
            email: 'owner@devtrack.test',
          }),
          assignee: expect.objectContaining({
            id: secondMemberUser._id.toString(),
            email: 'member2@devtrack.test',
          }),
        })
      );
      expect(res.body.data.task.createdBy.password).toBeUndefined();
      expect(res.body.data.task.assignee.password).toBeUndefined();
    });

    test('validates required fields and rejects invalid task input', async () => {
      const res = await request(app)
        .post(`/api/projects/${projectA._id}/tasks`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          title: 'Hi',
          priority: 'critical',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    test('rejects unauthenticated creation and non-member access', async () => {
      const unauthRes = await request(app)
        .post(`/api/projects/${projectA._id}/tasks`)
        .send({ title: 'No token task' });

      expect(unauthRes.statusCode).toBe(401);

      const outsiderRes = await request(app)
        .post(`/api/projects/${projectA._id}/tasks`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .send({ title: 'Outsider task' });

      expect(outsiderRes.statusCode).toBe(403);
      expect(outsiderRes.body.error.code).toBe('FORBIDDEN');
    });

    test('rejects assigning a user who is not a member of the project', async () => {
      const res = await request(app)
        .post(`/api/projects/${projectA._id}/tasks`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          title: 'Assign to non-member',
          assignee: outsiderUser._id.toString(),
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error.code).toBe('INVALID_ASSIGNEE');
    });
  });

  describe('GET /api/projects/:projectId/tasks', () => {
    beforeEach(async () => {
      await Task.create([
        {
          title: 'Build login form',
          project: projectA._id,
          createdBy: ownerUser._id,
          assignee: memberUser._id,
          status: 'todo',
          priority: 'high',
        },
        {
          title: 'Build project filters',
          project: projectA._id,
          createdBy: memberUser._id,
          assignee: secondMemberUser._id,
          status: 'in-progress',
          priority: 'medium',
        },
        {
          title: 'Write deployment docs',
          project: projectA._id,
          createdBy: ownerUser._id,
          assignee: null,
          status: 'done',
          priority: 'low',
        },
        {
          title: 'Unrelated project task',
          project: projectB._id,
          createdBy: outsiderUser._id,
          status: 'todo',
          priority: 'urgent',
        },
      ]);
    });

    test('lists project tasks with search, status, priority, and assignee filters', async () => {
      const listRes = await request(app)
        .get(`/api/projects/${projectA._id}/tasks`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(listRes.statusCode).toBe(200);
      expect(listRes.body.data.tasks).toHaveLength(3);

      const searchRes = await request(app)
        .get(`/api/projects/${projectA._id}/tasks?search=build&status=in-progress`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(searchRes.statusCode).toBe(200);
      expect(searchRes.body.data.tasks).toHaveLength(1);
      expect(searchRes.body.data.tasks[0].title).toBe('Build project filters');

      const priorityRes = await request(app)
        .get(`/api/projects/${projectA._id}/tasks?priority=high&assignee=${memberUser._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(priorityRes.statusCode).toBe(200);
      expect(priorityRes.body.data.tasks).toHaveLength(1);
      expect(priorityRes.body.data.tasks[0].title).toBe('Build login form');

      const unassignedRes = await request(app)
        .get(`/api/projects/${projectA._id}/tasks?assignee=unassigned`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(unassignedRes.statusCode).toBe(200);
      expect(unassignedRes.body.data.tasks).toHaveLength(1);
      expect(unassignedRes.body.data.tasks[0].title).toBe('Write deployment docs');
    });

    test('supports pagination metadata', async () => {
      const res = await request(app)
        .get(`/api/projects/${projectA._id}/tasks?page=2&limit=2`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.tasks).toHaveLength(1);
      expect(res.body.meta.pagination).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });
  });

  describe('Task Details, Updates, Status, Assignment, and Deletion', () => {
    let task;
    let projectBTask;

    beforeEach(async () => {
      task = await Task.create({
        title: 'Refactor validation layer',
        description: 'Extract shared helpers',
        project: projectA._id,
        createdBy: memberUser._id,
        assignee: memberUser._id,
        status: 'todo',
        priority: 'medium',
      });

      projectBTask = await Task.create({
        title: 'Project B isolated task',
        project: projectB._id,
        createdBy: outsiderUser._id,
        status: 'todo',
        priority: 'low',
      });
    });

    test('returns task details to project member and blocks access to tasks from another project', async () => {
      const okRes = await request(app)
        .get(`/api/tasks/${task._id}`)
        .set('Authorization', `Bearer ${secondMemberToken}`);

      expect(okRes.statusCode).toBe(200);
      expect(okRes.body.data.task.title).toBe('Refactor validation layer');

      const crossProjectRes = await request(app)
        .get(`/api/tasks/${projectBTask._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(crossProjectRes.statusCode).toBe(403);
      expect(crossProjectRes.body.error.code).toBe('FORBIDDEN');
    });

    test('allows manager or assigned employee to update task details and rejects invalid assignee', async () => {
      const updateRes = await request(app)
        .patch(`/api/tasks/${task._id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          title: 'Refactor Zod validators',
          priority: 'urgent',
        });

      expect(updateRes.statusCode).toBe(200);
      expect(updateRes.body.data.task.title).toBe('Refactor Zod validators');
      expect(updateRes.body.data.task.priority).toBe('urgent');

      const unassignedMemberUpdate = await request(app)
        .patch(`/api/tasks/${task._id}`)
        .set('Authorization', `Bearer ${secondMemberToken}`)
        .send({ priority: 'low' });
      expect(unassignedMemberUpdate.statusCode).toBe(403);

      const badAssignRes = await request(app)
        .patch(`/api/tasks/${task._id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ assignee: outsiderUser._id.toString() });

      expect(badAssignRes.statusCode).toBe(400);
      expect(badAssignRes.body.error.code).toBe('INVALID_ASSIGNEE');
    });

    test('updates task status via dedicated endpoint and validates allowed values', async () => {
      const res = await request(app)
        .patch(`/api/tasks/${task._id}/status`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ status: 'in-review' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.task.status).toBe('in-review');

      const badStatusRes = await request(app)
        .patch(`/api/tasks/${task._id}/status`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ status: 'archived' });

      expect(badStatusRes.statusCode).toBe(400);
      expect(badStatusRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    test('assigns task to project member, unassigns with null, and rejects non-member assignee', async () => {
      const assignRes = await request(app)
        .patch(`/api/tasks/${task._id}/assign`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ assignee: secondMemberUser._id.toString() });

      expect(assignRes.statusCode).toBe(200);
      expect(assignRes.body.data.task.assignee.id).toBe(secondMemberUser._id.toString());

      const employeeAssignRes = await request(app)
        .patch(`/api/tasks/${task._id}/assign`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ assignee: null });
      expect(employeeAssignRes.statusCode).toBe(403);

      const unassignRes = await request(app)
        .patch(`/api/tasks/${task._id}/assign`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ assignee: null });

      expect(unassignRes.statusCode).toBe(200);
      expect(unassignRes.body.data.task.assignee).toBeNull();

      const invalidAssignRes = await request(app)
        .patch(`/api/tasks/${task._id}/assign`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ assignee: outsiderUser._id.toString() });

      expect(invalidAssignRes.statusCode).toBe(400);
      expect(invalidAssignRes.body.error.code).toBe('INVALID_ASSIGNEE');
    });

    test('restricts task deletion to manager', async () => {
      const memberDelete = await request(app)
        .delete(`/api/tasks/${task._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(memberDelete.statusCode).toBe(403);
      expect(memberDelete.body.error.code).toBe('FORBIDDEN');

      const ownerDelete = await request(app)
        .delete(`/api/tasks/${task._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(ownerDelete.statusCode).toBe(200);
    });
  });
});
