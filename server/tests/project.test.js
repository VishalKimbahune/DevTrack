const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_milestone_2';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');
const { Project } = require('../src/models/Project.model');
const { Task } = require('../src/models/Task.model');
const { Issue } = require('../src/models/Issue.model');
const { IssueComment } = require('../src/models/IssueComment.model');
const { Activity } = require('../src/models/Activity.model');

function signUserToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Projects API Integration Tests', () => {
  let mongoServer;
  const app = createApp();

  let ownerUser;
  let memberUser;
  let outsiderUser;
  let ownerToken;
  let memberToken;
  let outsiderToken;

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
      name: 'Member Dev',
      email: 'member@devtrack.test',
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
    outsiderToken = signUserToken(outsiderUser);
  });

  afterEach(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Activity.deleteMany({}),
        IssueComment.deleteMany({}),
        Issue.deleteMany({}),
        Task.deleteMany({}),
        Project.deleteMany({}),
        User.deleteMany({}),
      ]);
    }
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  describe('POST /api/projects', () => {
    test('creates a project for the authenticated user as owner', async () => {
      const res = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'DevTrack Core API',
          description: 'Backend architecture and REST endpoints',
          status: 'active',
          startDate: '2026-12-01',
          dueDate: '2026-12-30',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.project).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          name: 'DevTrack Core API',
          description: 'Backend architecture and REST endpoints',
          status: 'active',
          owner: expect.objectContaining({
            id: ownerUser._id.toString(),
            name: 'Owner Dev',
            email: 'owner@devtrack.test',
          }),
          members: [],
        })
      );
      expect(res.body.data.project.owner.password).toBeUndefined();
    });

    test('rejects missing required fields and invalid date ranges', async () => {
      const missingNameRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ description: 'Missing name' });

      expect(missingNameRes.statusCode).toBe(400);
      expect(missingNameRes.body.error.code).toBe('VALIDATION_ERROR');

      const badDatesRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Bad Dates Project',
          startDate: '2026-12-20',
          dueDate: '2026-12-10',
        });

      expect(badDatesRes.statusCode).toBe(400);
      expect(badDatesRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    test('rejects unauthenticated project creation with 401', async () => {
      const res = await request(app).post('/api/projects').send({
        name: 'Unauthorized Project',
      });

      expect(res.statusCode).toBe(401);
      expect(res.body.error.code).toBe('AUTH_TOKEN_MISSING');
    });
  });

  describe('GET /api/projects', () => {
    beforeEach(async () => {
      await Project.create([
        {
          name: 'Alpha Gateway',
          description: 'Auth gateway',
          status: 'active',
          owner: ownerUser._id,
          members: [memberUser._id],
        },
        {
          name: 'Beta Dashboard',
          description: 'Analytics UI',
          status: 'planning',
          owner: ownerUser._id,
        },
        {
          name: 'Gamma Legacy',
          description: 'Maintenance',
          status: 'completed',
          owner: ownerUser._id,
        },
        {
          name: 'Outsider Secret',
          description: 'Private',
          status: 'active',
          owner: outsiderUser._id,
        },
      ]);
    });

    test('retrieves owned projects for owner and excludes unrelated projects', async () => {
      const res = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.projects).toHaveLength(3);
      expect(res.body.meta.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 3,
        totalPages: 1,
      });
    });

    test('retrieves shared projects for project member', async () => {
      const res = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.projects).toHaveLength(1);
      expect(res.body.data.projects[0].name).toBe('Alpha Gateway');
    });

    test('supports search by name and status filtering', async () => {
      const searchRes = await request(app)
        .get('/api/projects?search=beta')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(searchRes.statusCode).toBe(200);
      expect(searchRes.body.data.projects).toHaveLength(1);
      expect(searchRes.body.data.projects[0].name).toBe('Beta Dashboard');

      const statusRes = await request(app)
        .get('/api/projects?status=completed')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(statusRes.statusCode).toBe(200);
      expect(statusRes.body.data.projects).toHaveLength(1);
      expect(statusRes.body.data.projects[0].name).toBe('Gamma Legacy');
    });

    test('supports pagination metadata', async () => {
      const res = await request(app)
        .get('/api/projects?page=2&limit=2')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.projects).toHaveLength(1);
      expect(res.body.meta.pagination).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });
  });

  describe('GET /api/projects/:id, PATCH /api/projects/:id, DELETE /api/projects/:id', () => {
    let project;

    beforeEach(async () => {
      project = await Project.create({
        name: 'Release Pipeline',
        description: 'CI/CD automation',
        status: 'planning',
        owner: ownerUser._id,
        members: [memberUser._id],
        startDate: new Date('2026-12-05'),
        dueDate: new Date('2026-12-25'),
      });
    });

    test('returns populated project details to owner and member without password hashes', async () => {
      const ownerRes = await request(app)
        .get(`/api/projects/${project._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(ownerRes.statusCode).toBe(200);
      expect(ownerRes.body.data.project.owner.email).toBe('owner@devtrack.test');
      expect(ownerRes.body.data.project.owner.password).toBeUndefined();
      expect(ownerRes.body.data.project.members).toHaveLength(1);
      expect(ownerRes.body.data.project.members[0].password).toBeUndefined();

      const memberRes = await request(app)
        .get(`/api/projects/${project._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(memberRes.statusCode).toBe(200);
      expect(memberRes.body.data.project.id).toBe(project._id.toString());
    });

    test('rejects unauthorized access to another user project with 403', async () => {
      const res = await request(app)
        .get(`/api/projects/${project._id}`)
        .set('Authorization', `Bearer ${outsiderToken}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    test('allows owner to update project and rejects invalid merged date range', async () => {
      const updateRes = await request(app)
        .patch(`/api/projects/${project._id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Release Pipeline v2',
          status: 'active',
        });

      expect(updateRes.statusCode).toBe(200);
      expect(updateRes.body.data.project.name).toBe('Release Pipeline v2');
      expect(updateRes.body.data.project.status).toBe('active');

      const invalidDateRes = await request(app)
        .patch(`/api/projects/${project._id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          dueDate: '2026-12-01',
        });

      expect(invalidDateRes.statusCode).toBe(400);
      expect(invalidDateRes.body.error.code).toBe('INVALID_DATE_RANGE');
    });

    test('rejects non-owner update attempts with 403', async () => {
      const memberRes = await request(app)
        .patch(`/api/projects/${project._id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ status: 'completed' });

      expect(memberRes.statusCode).toBe(403);
      expect(memberRes.body.error.code).toBe('FORBIDDEN');
    });

    test('allows owner to delete project and rejects non-owner deletion', async () => {
      const nonOwnerDelete = await request(app)
        .delete(`/api/projects/${project._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(nonOwnerDelete.statusCode).toBe(403);

      const ownerDelete = await request(app)
        .delete(`/api/projects/${project._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(ownerDelete.statusCode).toBe(200);
      expect(ownerDelete.body.success).toBe(true);

      const afterDelete = await request(app)
        .get(`/api/projects/${project._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(afterDelete.statusCode).toBe(404);
    });
  });

  describe('Project Membership APIs', () => {
    let project;

    beforeEach(async () => {
      project = await Project.create({
        name: 'Team Collaboration',
        owner: ownerUser._id,
        members: [],
      });
    });

    test('allows owner to add a member and rejects duplicate member additions', async () => {
      const addRes = await request(app)
        .post(`/api/projects/${project._id}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ userId: memberUser._id.toString() });

      expect(addRes.statusCode).toBe(200);
      expect(addRes.body.data.project.members).toHaveLength(1);
      expect(addRes.body.data.project.members[0].email).toBe('member@devtrack.test');

      const dupRes = await request(app)
        .post(`/api/projects/${project._id}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ userId: memberUser._id.toString() });

      expect(dupRes.statusCode).toBe(409);
      expect(dupRes.body.error.code).toBe('DUPLICATE_MEMBER');

      const ownerAsMemberRes = await request(app)
        .post(`/api/projects/${project._id}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ email: ownerUser.email });

      expect(ownerAsMemberRes.statusCode).toBe(409);
      expect(ownerAsMemberRes.body.error.code).toBe('OWNER_ALREADY_IN_PROJECT');
    });

    test('rejects adding non-existent users or unauthorized membership changes', async () => {
      const missingUserRes = await request(app)
        .post(`/api/projects/${project._id}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ userId: new mongoose.Types.ObjectId().toString() });

      expect(missingUserRes.statusCode).toBe(404);
      expect(missingUserRes.body.error.code).toBe('USER_NOT_FOUND');

      const nonOwnerRes = await request(app)
        .post(`/api/projects/${project._id}/members`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .send({ userId: memberUser._id.toString() });

      expect(nonOwnerRes.statusCode).toBe(403);
      expect(nonOwnerRes.body.error.code).toBe('FORBIDDEN');
    });

    test('allows owner to remove a member and blocks removing project owner', async () => {
      await request(app)
        .post(`/api/projects/${project._id}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ userId: memberUser._id.toString() });

      const removeOwnerRes = await request(app)
        .delete(`/api/projects/${project._id}/members/${ownerUser._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(removeOwnerRes.statusCode).toBe(400);
      expect(removeOwnerRes.body.error.code).toBe('CANNOT_REMOVE_OWNER');

      const removeMemberRes = await request(app)
        .delete(`/api/projects/${project._id}/members/${memberUser._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(removeMemberRes.statusCode).toBe(200);
      expect(removeMemberRes.body.data.project.members).toHaveLength(0);
    });

    test('unassigns member tasks and issues when member is removed from project', async () => {
      await request(app)
        .post(`/api/projects/${project._id}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ userId: memberUser._id.toString() });

      const task = await Task.create({
        title: 'Member task',
        project: project._id,
        createdBy: ownerUser._id,
        assignee: memberUser._id,
      });

      const issue = await Issue.create({
        title: 'Member issue',
        description: 'Assigned to member',
        project: project._id,
        reporter: ownerUser._id,
        assignee: memberUser._id,
      });

      await request(app)
        .delete(`/api/projects/${project._id}/members/${memberUser._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      const updatedTask = await Task.findById(task._id);
      const updatedIssue = await Issue.findById(issue._id);
      expect(updatedTask.assignee).toBeNull();
      expect(updatedIssue.assignee).toBeNull();
    });

    test('cascades project deletion to tasks, issues, comments, and activities', async () => {
      const task = await Task.create({
        title: 'Cascade task',
        project: project._id,
        createdBy: ownerUser._id,
      });
      const issue = await Issue.create({
        title: 'Cascade issue',
        description: 'Cascade test',
        project: project._id,
        reporter: ownerUser._id,
      });
      await IssueComment.create({
        issue: issue._id,
        author: ownerUser._id,
        content: 'Cascade comment',
      });
      await Activity.record({
        userId: ownerUser._id,
        projectId: project._id,
        entityType: 'project',
        entityId: project._id,
        action: 'PROJECT_CREATED',
        description: 'Cascade activity',
      });

      const deleteRes = await request(app)
        .delete(`/api/projects/${project._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(deleteRes.statusCode).toBe(200);
      expect(await Task.countDocuments({ project: project._id })).toBe(0);
      expect(await Issue.countDocuments({ project: project._id })).toBe(0);
      expect(await IssueComment.countDocuments({ issue: issue._id })).toBe(0);
      expect(await Activity.countDocuments({ project: project._id })).toBe(0);
      expect(await Task.findById(task._id)).toBeNull();
    });
  });
});
