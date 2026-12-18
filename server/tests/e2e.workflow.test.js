const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_e2e_qa';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');
const { Project } = require('../src/models/Project.model');
const { Task } = require('../src/models/Task.model');
const { Issue } = require('../src/models/Issue.model');
const { IssueComment } = require('../src/models/IssueComment.model');
const { Activity } = require('../src/models/Activity.model');

describe('DevTrack Complete End-to-End Workflow', () => {
  let mongoServer;
  const app = createApp();

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  }, 180000);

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

  test('executes full 15-step workflow with multi-user authorization and dashboard verification', async () => {
    process.env.BOOTSTRAP_MANAGER_EMAIL = 'alice@devtrack.test';

    // 1. Register first user (bootstrapped as MANAGER)
    const regUser1 = await request(app).post('/api/auth/register').send({
      name: 'Alice Owner',
      email: 'alice@devtrack.test',
      password: 'Password123!',
    });
    expect(regUser1.statusCode).toBe(201);
    expect(regUser1.body.data.user.role).toBe('MANAGER');
    const user1Id = regUser1.body.data.user.id;
    delete process.env.BOOTSTRAP_MANAGER_EMAIL;

    // 2. Log in first user
    const loginUser1 = await request(app).post('/api/auth/login').send({
      email: 'alice@devtrack.test',
      password: 'Password123!',
    });
    expect(loginUser1.statusCode).toBe(200);
    const user1Token = loginUser1.body.data.token;

    // 3. Create a project
    const createProj = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        name: 'DevTrack Release v1',
        description: 'End-to-end delivery workspace',
        status: 'active',
      });
    expect(createProj.statusCode).toBe(201);
    const projectId = createProj.body.data.project.id;

    // 4. Create a second user
    const regUser2 = await request(app).post('/api/auth/register').send({
      name: 'Bob Collaborator',
      email: 'bob@devtrack.test',
      password: 'Password123!',
    });
    expect(regUser2.statusCode).toBe(201);
    const user2Id = regUser2.body.data.user.id;
    const user2Token = regUser2.body.data.token;

    // Verify User 2 cannot access Project before membership
    const preMemberAccess = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${user2Token}`);
    expect(preMemberAccess.statusCode).toBe(403);

    // 5. Add second user to the project
    const addMember = await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ email: 'bob@devtrack.test' });
    expect(addMember.statusCode).toBe(200);
    expect(addMember.body.data.project.members).toHaveLength(1);

    // Verify non-owner User 2 can view project but cannot update project metadata
    const memberProjectGet = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${user2Token}`);
    expect(memberProjectGet.statusCode).toBe(200);

    const memberProjectPatch = await request(app)
      .patch(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ name: 'Hijacked Name' });
    expect(memberProjectPatch.statusCode).toBe(403);

    // 6. Create a task
    const createTask = await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Implement production health monitor',
        description: 'Verify /api/health returns database connectivity status',
        priority: 'high',
      });
    expect(createTask.statusCode).toBe(201);
    const taskId = createTask.body.data.task.id;

    // 7. Assign task to second user
    const assignTask = await request(app)
      .patch(`/api/tasks/${taskId}/assign`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ assignee: user2Id });
    expect(assignTask.statusCode).toBe(200);
    expect(assignTask.body.data.task.assignee.id).toBe(user2Id);

    // 8. Change task status to In Progress (as assigned member User 2)
    const inProgressTask = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ status: 'in-progress' });
    expect(inProgressTask.statusCode).toBe(200);
    expect(inProgressTask.body.data.task.status).toBe('in-progress');

    // 9. Complete the task
    const completeTask = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ status: 'done' });
    expect(completeTask.statusCode).toBe(200);
    expect(completeTask.body.data.task.status).toBe('done');

    // 10. Report a bug (as User 2)
    const reportBug = await request(app)
      .post(`/api/projects/${projectId}/issues`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({
        title: 'CORS trailing slash rejection',
        description: 'Production origin with trailing slash fails CORS check',
        type: 'bug',
        severity: 'critical',
      });
    expect(reportBug.statusCode).toBe(201);
    const issueId = reportBug.body.data.issue.id;

    // 11. Assign the issue (as Manager User 1)
    const assignIssue = await request(app)
      .patch(`/api/issues/${issueId}/assign`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ assignee: user1Id });
    expect(assignIssue.statusCode).toBe(200);
    expect(assignIssue.body.data.issue.assignee.id).toBe(user1Id);

    // 12. Add an issue comment
    const addComment = await request(app)
      .post(`/api/issues/${issueId}/comments`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ content: 'Normalized origin trailing slashes in app.js.' });
    expect(addComment.statusCode).toBe(201);

    const listComments = await request(app)
      .get(`/api/issues/${issueId}/comments`)
      .set('Authorization', `Bearer ${user2Token}`);
    expect(listComments.statusCode).toBe(200);
    expect(listComments.body.data.comments).toHaveLength(1);

    // 13. Resolve the issue
    const resolveIssue = await request(app)
      .patch(`/api/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ status: 'resolved' });
    expect(resolveIssue.statusCode).toBe(200);
    expect(resolveIssue.body.data.issue.status).toBe('resolved');

    // 14 & 15. Open dashboard and verify statistics match persisted records for both users
    const [overview1, projects1, tasks1, issues1, activity1] = await Promise.all([
      request(app).get('/api/dashboard/overview').set('Authorization', `Bearer ${user1Token}`),
      request(app).get('/api/dashboard/projects').set('Authorization', `Bearer ${user1Token}`),
      request(app).get('/api/dashboard/tasks').set('Authorization', `Bearer ${user1Token}`),
      request(app).get('/api/dashboard/issues').set('Authorization', `Bearer ${user1Token}`),
      request(app).get('/api/dashboard/activity').set('Authorization', `Bearer ${user1Token}`),
    ]);

    expect(overview1.body.data.overview).toEqual({
      totalProjects: 1,
      activeProjects: 1,
      completedProjects: 0,
      totalTasks: 1,
      completedTasks: 1,
      pendingTasks: 0,
      inProgressTasks: 0,
      totalIssues: 1,
      openIssues: 0,
      criticalIssues: 1,
      taskCompletionPercentage: 100,
    });

    expect(projects1.body.data.projects[0]).toEqual(
      expect.objectContaining({
        id: projectId,
        totalTasks: 1,
        completedTasks: 1,
        pendingTasks: 0,
        progressPercentage: 100,
      })
    );

    expect(tasks1.body.data.tasksByStatus.done).toBe(1);
    expect(issues1.body.data.resolutionSummary).toEqual({ resolved: 1, unresolved: 0 });
    expect(activity1.body.data.activities.length).toBeGreaterThanOrEqual(7);

    // User 2 sees the same shared project dashboard metrics
    const overview2 = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${user2Token}`);
    expect(overview2.body.data.overview).toEqual(overview1.body.data.overview);

    // Outsider user sees zero data
    const regOutsider = await request(app).post('/api/auth/register').send({
      name: 'Eve Outsider',
      email: 'eve@devtrack.test',
      password: 'Password123!',
    });
    const outsiderToken = regOutsider.body.data.token;

    const outsiderOverview = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(outsiderOverview.body.data.overview.totalProjects).toBe(0);
    expect(outsiderOverview.body.data.overview.totalTasks).toBe(0);
    expect(outsiderOverview.body.data.overview.totalIssues).toBe(0);
  });
});
