const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_milestone_4';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');
const { Project } = require('../src/models/Project.model');
const { Issue } = require('../src/models/Issue.model');
const { IssueComment } = require('../src/models/IssueComment.model');

function signUserToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Issues & Comments API Integration Tests', () => {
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
    });
    memberUser = await User.create({
      name: 'Member One',
      email: 'member1@devtrack.test',
      password: 'Password123!',
    });
    secondMemberUser = await User.create({
      name: 'Member Two',
      email: 'member2@devtrack.test',
      password: 'Password123!',
    });
    outsiderUser = await User.create({
      name: 'Outsider Dev',
      email: 'outsider@devtrack.test',
      password: 'Password123!',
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
      await Promise.all([
        IssueComment.deleteMany({}),
        Issue.deleteMany({}),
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

  describe('POST /api/projects/:projectId/issues', () => {
    test('creates an issue for a project member, sets reporter from JWT, and hides passwords', async () => {
      const res = await request(app)
        .post(`/api/projects/${projectA._id}/issues`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          title: 'Login redirect fails on expired token',
          description: 'When JWT expires during navigation, user stays on blank screen.',
          type: 'bug',
          severity: 'high',
          status: 'open',
          assignee: secondMemberUser._id.toString(),
          dueDate: '2026-12-29',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.issue).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          title: 'Login redirect fails on expired token',
          type: 'bug',
          severity: 'high',
          status: 'open',
          reporter: expect.objectContaining({
            id: memberUser._id.toString(),
            email: 'member1@devtrack.test',
          }),
          assignee: expect.objectContaining({
            id: secondMemberUser._id.toString(),
            email: 'member2@devtrack.test',
          }),
        })
      );
      expect(res.body.data.issue.reporter.password).toBeUndefined();
      expect(res.body.data.issue.assignee.password).toBeUndefined();
    });

    test('validates required fields and rejects invalid issue payloads', async () => {
      const res = await request(app)
        .post(`/api/projects/${projectA._id}/issues`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          title: 'No',
          description: '',
          severity: 'extreme',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    test('enforces project membership and rejects non-member assignees', async () => {
      const outsiderCreate = await request(app)
        .post(`/api/projects/${projectA._id}/issues`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .send({
          title: 'Outsider issue',
          description: 'Should be blocked',
        });

      expect(outsiderCreate.statusCode).toBe(403);
      expect(outsiderCreate.body.error.code).toBe('FORBIDDEN');

      const badAssignee = await request(app)
        .post(`/api/projects/${projectA._id}/issues`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          title: 'Invalid assignee issue',
          description: 'Assignee is not in project',
          assignee: outsiderUser._id.toString(),
        });

      expect(badAssignee.statusCode).toBe(400);
      expect(badAssignee.body.error.code).toBe('INVALID_ASSIGNEE');
    });
  });

  describe('GET /api/projects/:projectId/issues', () => {
    beforeEach(async () => {
      await Issue.create([
        {
          title: 'Crash on null payload',
          description: 'Server throws 500 on empty body',
          project: projectA._id,
          reporter: ownerUser._id,
          assignee: memberUser._id,
          type: 'bug',
          severity: 'critical',
          status: 'open',
        },
        {
          title: 'Add keyboard shortcuts',
          description: 'Improve Kanban accessibility',
          project: projectA._id,
          reporter: memberUser._id,
          assignee: secondMemberUser._id,
          type: 'feature',
          severity: 'low',
          status: 'in-progress',
        },
        {
          title: 'Optimize project query index',
          description: 'Reduce query latency',
          project: projectA._id,
          reporter: ownerUser._id,
          assignee: null,
          type: 'improvement',
          severity: 'medium',
          status: 'resolved',
        },
        {
          title: 'Project B bug',
          description: 'Isolated to Project B',
          project: projectB._id,
          reporter: outsiderUser._id,
          type: 'bug',
          severity: 'high',
          status: 'open',
        },
      ]);
    });

    test('lists project issues with search, type, severity, status filters, and pagination', async () => {
      const listRes = await request(app)
        .get(`/api/projects/${projectA._id}/issues`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(listRes.statusCode).toBe(200);
      expect(listRes.body.data.issues).toHaveLength(3);

      const filterRes = await request(app)
        .get(`/api/projects/${projectA._id}/issues?search=crash&type=bug&severity=critical&status=open`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(filterRes.statusCode).toBe(200);
      expect(filterRes.body.data.issues).toHaveLength(1);
      expect(filterRes.body.data.issues[0].title).toBe('Crash on null payload');

      const pageRes = await request(app)
        .get(`/api/projects/${projectA._id}/issues?page=2&limit=2`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(pageRes.statusCode).toBe(200);
      expect(pageRes.body.data.issues).toHaveLength(1);
      expect(pageRes.body.meta.pagination).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });
  });

  describe('Issue Details, Updates, Status, Assignment, Deletion, and Comments', () => {
    let issue;

    beforeEach(async () => {
      issue = await Issue.create({
        title: 'Duplicate member toast missing',
        description: 'Error message should render clearly',
        project: projectA._id,
        reporter: memberUser._id,
        assignee: memberUser._id,
        type: 'bug',
        severity: 'medium',
        status: 'open',
      });
    });

    test('allows project member to access issue details and blocks unauthorized users', async () => {
      const okRes = await request(app)
        .get(`/api/issues/${issue._id}`)
        .set('Authorization', `Bearer ${secondMemberToken}`);

      expect(okRes.statusCode).toBe(200);
      expect(okRes.body.data.issue.title).toBe('Duplicate member toast missing');
      expect(okRes.body.data.issue.project.name).toBe('Project Alpha');

      const outsiderRes = await request(app)
        .get(`/api/issues/${issue._id}`)
        .set('Authorization', `Bearer ${outsiderToken}`);

      expect(outsiderRes.statusCode).toBe(403);
      expect(outsiderRes.body.error.code).toBe('FORBIDDEN');
    });

    test('blocks unauthorized updates and allows project members to update status and assignment', async () => {
      const unauthUpdate = await request(app)
        .patch(`/api/issues/${issue._id}`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .send({ severity: 'critical' });

      expect(unauthUpdate.statusCode).toBe(403);

      const statusRes = await request(app)
        .patch(`/api/issues/${issue._id}/status`)
        .set('Authorization', `Bearer ${secondMemberToken}`)
        .send({ status: 'resolved' });

      expect(statusRes.statusCode).toBe(200);
      expect(statusRes.body.data.issue.status).toBe('resolved');

      const badStatusRes = await request(app)
        .patch(`/api/issues/${issue._id}/status`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ status: 'invalid-status' });

      expect(badStatusRes.statusCode).toBe(400);

      const assignRes = await request(app)
        .patch(`/api/issues/${issue._id}/assign`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ assignee: secondMemberUser._id.toString() });

      expect(assignRes.statusCode).toBe(200);
      expect(assignRes.body.data.issue.assignee.id).toBe(secondMemberUser._id.toString());

      const badAssignRes = await request(app)
        .patch(`/api/issues/${issue._id}/assign`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ assignee: outsiderUser._id.toString() });

      expect(badAssignRes.statusCode).toBe(400);
      expect(badAssignRes.body.error.code).toBe('INVALID_ASSIGNEE');
    });

    test('supports comment creation, chronological retrieval, and blocks unauthorized comment access', async () => {
      const firstComment = await request(app)
        .post(`/api/issues/${issue._id}/comments`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ content: 'Reproduced on Chrome 131.' });

      expect(firstComment.statusCode).toBe(201);
      expect(firstComment.body.data.comment.author.email).toBe('member1@devtrack.test');
      expect(firstComment.body.data.comment.author.password).toBeUndefined();

      const secondComment = await request(app)
        .post(`/api/issues/${issue._id}/comments`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ content: 'Fix PR is ready for review.' });

      expect(secondComment.statusCode).toBe(201);

      const listRes = await request(app)
        .get(`/api/issues/${issue._id}/comments`)
        .set('Authorization', `Bearer ${secondMemberToken}`);

      expect(listRes.statusCode).toBe(200);
      expect(listRes.body.data.comments).toHaveLength(2);
      expect(listRes.body.data.comments[0].content).toBe('Reproduced on Chrome 131.');
      expect(listRes.body.data.comments[1].content).toBe('Fix PR is ready for review.');

      const outsiderPost = await request(app)
        .post(`/api/issues/${issue._id}/comments`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .send({ content: 'Unauthorized comment' });

      expect(outsiderPost.statusCode).toBe(403);

      const outsiderGet = await request(app)
        .get(`/api/issues/${issue._id}/comments`)
        .set('Authorization', `Bearer ${outsiderToken}`);

      expect(outsiderGet.statusCode).toBe(403);
    });

    test('restricts issue deletion to owner or reporter and cascades comment cleanup', async () => {
      await IssueComment.create({
        issue: issue._id,
        author: memberUser._id,
        content: 'Comment to clean up on delete',
      });

      const nonReporterMemberDelete = await request(app)
        .delete(`/api/issues/${issue._id}`)
        .set('Authorization', `Bearer ${secondMemberToken}`);

      expect(nonReporterMemberDelete.statusCode).toBe(403);

      const reporterDelete = await request(app)
        .delete(`/api/issues/${issue._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(reporterDelete.statusCode).toBe(200);

      const remainingComments = await IssueComment.countDocuments({ issue: issue._id });
      expect(remainingComments).toBe(0);
    });
  });
});
