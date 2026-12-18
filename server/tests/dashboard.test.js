const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_milestone_5';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');
const { Project } = require('../src/models/Project.model');
const { Task } = require('../src/models/Task.model');
const { Issue } = require('../src/models/Issue.model');
const { Milestone } = require('../src/models/Milestone.model');
const { ProjectRisk } = require('../src/models/ProjectRisk.model');
const { TimeEntry } = require('../src/models/TimeEntry.model');
const { Timesheet } = require('../src/models/Timesheet.model');
const { Activity } = require('../src/models/Activity.model');

function signUserToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Dashboard & Analytics API Integration Tests', () => {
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
        TimeEntry.deleteMany({}),
        Timesheet.deleteMany({}),
        ProjectRisk.deleteMany({}),
        Milestone.deleteMany({}),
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

  test('requires JWT authentication on all dashboard endpoints', async () => {
    const endpoints = [
      '/api/dashboard/overview',
      '/api/dashboard/projects',
      '/api/dashboard/tasks',
      '/api/dashboard/issues',
      '/api/dashboard/activity',
    ];

    for (const endpoint of endpoints) {
      const res = await request(app).get(endpoint);
      expect(res.statusCode).toBe(401);
      expect(res.body.error.code).toBe('AUTH_TOKEN_MISSING');
    }
  });

  test('handles empty collections gracefully without errors', async () => {
    const [overviewRes, projectsRes, tasksRes, issuesRes, activityRes] = await Promise.all([
      request(app).get('/api/dashboard/overview').set('Authorization', `Bearer ${ownerToken}`),
      request(app).get('/api/dashboard/projects').set('Authorization', `Bearer ${ownerToken}`),
      request(app).get('/api/dashboard/tasks').set('Authorization', `Bearer ${ownerToken}`),
      request(app).get('/api/dashboard/issues').set('Authorization', `Bearer ${ownerToken}`),
      request(app).get('/api/dashboard/activity').set('Authorization', `Bearer ${ownerToken}`),
    ]);

    expect(overviewRes.statusCode).toBe(200);
    expect(overviewRes.body.data.overview).toEqual({
      totalProjects: 0,
      activeProjects: 0,
      completedProjects: 0,
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
      totalIssues: 0,
      openIssues: 0,
      criticalIssues: 0,
      taskCompletionPercentage: 0,
    });

    expect(projectsRes.statusCode).toBe(200);
    expect(projectsRes.body.data.projects).toEqual([]);
    expect(projectsRes.body.data.projectsByStatus).toEqual({
      planning: 0,
      active: 0,
      'on-hold': 0,
      completed: 0,
    });

    expect(tasksRes.statusCode).toBe(200);
    expect(tasksRes.body.data.overdueTasks).toEqual([]);
    expect(tasksRes.body.data.dueSoonTasks).toEqual([]);

    expect(issuesRes.statusCode).toBe(200);
    expect(issuesRes.body.data.resolutionSummary).toEqual({ resolved: 0, unresolved: 0 });

    expect(activityRes.statusCode).toBe(200);
    expect(activityRes.body.data.activities).toEqual([]);
  });

  test('computes overview, project progress, task deadlines, issue summaries, and isolates user data', async () => {
    const activeProject = await Project.create({
      name: 'Core Platform',
      status: 'active',
      owner: ownerUser._id,
      members: [memberUser._id],
    });

    const emptyCompletedProject = await Project.create({
      name: 'Legacy Docs',
      status: 'completed',
      owner: ownerUser._id,
      members: [],
    });

    const outsiderProject = await Project.create({
      name: 'Outsider Private',
      status: 'active',
      owner: outsiderUser._id,
      members: [],
    });

    const now = new Date();
    const yesterday = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
    const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    await Task.create([
      {
        title: 'Completed setup',
        project: activeProject._id,
        createdBy: ownerUser._id,
        assignee: ownerUser._id,
        status: 'done',
        priority: 'medium',
      },
      {
        title: 'Overdue migration',
        project: activeProject._id,
        createdBy: ownerUser._id,
        assignee: memberUser._id,
        status: 'in-progress',
        priority: 'high',
        dueDate: yesterday,
      },
      {
        title: 'Upcoming release check',
        project: activeProject._id,
        createdBy: memberUser._id,
        assignee: ownerUser._id,
        status: 'todo',
        priority: 'urgent',
        dueDate: inThreeDays,
      },
      {
        title: 'Outsider task',
        project: outsiderProject._id,
        createdBy: outsiderUser._id,
        status: 'done',
        priority: 'low',
      },
    ]);

    await Issue.create([
      {
        title: 'Critical auth crash',
        description: 'Immediate fix required',
        project: activeProject._id,
        reporter: memberUser._id,
        severity: 'critical',
        status: 'open',
      },
      {
        title: 'Resolved UI bug',
        description: 'Fixed spacing',
        project: activeProject._id,
        reporter: ownerUser._id,
        severity: 'low',
        status: 'resolved',
      },
      {
        title: 'Outsider critical issue',
        description: 'Should not appear in owner stats',
        project: outsiderProject._id,
        reporter: outsiderUser._id,
        severity: 'critical',
        status: 'open',
      },
    ]);

    // Overview check for owner
    const overviewRes = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(overviewRes.statusCode).toBe(200);
    expect(overviewRes.body.data.overview).toEqual({
      totalProjects: 2,
      activeProjects: 1,
      completedProjects: 1,
      totalTasks: 3,
      completedTasks: 1,
      pendingTasks: 2,
      inProgressTasks: 1,
      totalIssues: 2,
      openIssues: 1,
      criticalIssues: 1,
      taskCompletionPercentage: 33,
    });

    // Member only sees activeProject (shared with them)
    const memberOverviewRes = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(memberOverviewRes.body.data.overview.totalProjects).toBe(1);

    // Project progress check (1/3 = 33%, 0/0 = 0%)
    const projectsRes = await request(app)
      .get('/api/dashboard/projects')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(projectsRes.statusCode).toBe(200);
    expect(projectsRes.body.data.projectsByStatus).toEqual({
      planning: 0,
      active: 1,
      'on-hold': 0,
      completed: 1,
    });

    const coreStats = projectsRes.body.data.projects.find(
      (p) => p.id === activeProject._id.toString()
    );
    const emptyStats = projectsRes.body.data.projects.find(
      (p) => p.id === emptyCompletedProject._id.toString()
    );
    expect(coreStats).toEqual(
      expect.objectContaining({
        totalTasks: 3,
        completedTasks: 1,
        pendingTasks: 2,
        progressPercentage: 33,
      })
    );
    expect(emptyStats).toEqual(
      expect.objectContaining({
        totalTasks: 0,
        completedTasks: 0,
        pendingTasks: 0,
        progressPercentage: 0,
      })
    );

    // Task stats check (status, priority, overdue, due soon, assigned to me)
    const tasksRes = await request(app)
      .get('/api/dashboard/tasks')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(tasksRes.statusCode).toBe(200);
    expect(tasksRes.body.data.tasksByStatus).toEqual({
      todo: 1,
      'in-progress': 1,
      'in-review': 0,
      done: 1,
    });
    expect(tasksRes.body.data.tasksByPriority).toEqual({
      low: 0,
      medium: 1,
      high: 1,
      urgent: 1,
    });
    expect(tasksRes.body.data.overdueTasks.map((t) => t.title)).toEqual(['Overdue migration']);
    expect(tasksRes.body.data.dueSoonTasks.map((t) => t.title)).toEqual(['Upcoming release check']);
    expect(tasksRes.body.data.assignedToMe.map((t) => t.title)).toEqual(['Upcoming release check']);
    expect(tasksRes.body.data.recentlyCompleted.map((t) => t.title)).toEqual(['Completed setup']);

    // Issue stats check
    const issuesRes = await request(app)
      .get('/api/dashboard/issues')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(issuesRes.statusCode).toBe(200);
    expect(issuesRes.body.data.issuesBySeverity).toEqual({
      low: 1,
      medium: 0,
      high: 0,
      critical: 1,
    });
    expect(issuesRes.body.data.resolutionSummary).toEqual({
      resolved: 1,
      unresolved: 1,
    });
    expect(issuesRes.body.data.criticalAndHighIssues).toHaveLength(1);
    expect(issuesRes.body.data.criticalAndHighIssues[0].title).toBe('Critical auth crash');
  });

  test('records and filters recent activity strictly by accessible projects', async () => {
    // Owner creates project, task, and resolves an issue via API
    const createProjRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Shared Tracker', status: 'active' });
    const sharedProjectId = createProjRes.body.data.project.id;

    await request(app)
      .post(`/api/projects/${sharedProjectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ userId: memberUser._id.toString() });

    const createTaskRes = await request(app)
      .post(`/api/projects/${sharedProjectId}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Verify webhook signature', assignee: memberUser._id.toString() });
    const taskId = createTaskRes.body.data.task.id;

    await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ status: 'done' });

    // Outsider creates private project + issue
    const outsiderProjRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ name: 'Hidden Project' });
    const outsiderProjectId = outsiderProjRes.body.data.project.id;

    await request(app)
      .post(`/api/projects/${outsiderProjectId}/issues`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ title: 'Private bug', description: 'Hidden from others' });

    const memberActivityRes = await request(app)
      .get('/api/dashboard/activity')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(memberActivityRes.statusCode).toBe(200);
    const descriptions = memberActivityRes.body.data.activities.map((a) => a.description);
    expect(descriptions).toContain('Created project "Shared Tracker"');
    expect(descriptions).toContain('Created task "Verify webhook signature"');
    expect(descriptions).toContain('Completed task "Verify webhook signature"');
    expect(descriptions.some((d) => d.includes('Hidden Project') || d.includes('Private bug'))).toBe(
      false
    );
    expect(memberActivityRes.body.data.activities[0].user.password).toBeUndefined();
  });

  test('computes Phase 2 manager and employee operational dashboard metrics', async () => {
    const project = await Project.create({
      name: 'Ops Delivery',
      status: 'active',
      owner: ownerUser._id,
      members: [memberUser._id],
    });

    const todayStr = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    // Log 120m today via API for memberUser and submit timesheet
    await request(app)
      .post('/api/timesheets/entries')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        project: project._id.toString(),
        description: 'Phase 2 dashboard aggregation work',
        date: todayStr,
        durationMinutes: 120,
      });
    await request(app)
      .post('/api/timesheets/submit')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({});

    // Create 1 upcoming milestone (owned by member) + 1 overdue milestone
    await Milestone.create([
      {
        project: project._id,
        name: 'Release RC1',
        dueDate: tomorrow,
        status: 'in-progress',
        owner: memberUser._id,
      },
      {
        project: project._id,
        name: 'Late Audit',
        dueDate: yesterday,
        status: 'overdue',
        owner: ownerUser._id,
      },
    ]);

    // Create 1 critical blocker assigned to member
    await ProjectRisk.create({
      project: project._id,
      title: 'Production cluster block',
      description: 'Need network whitelist',
      type: 'blocker',
      probability: 'high',
      impact: 'critical',
      owner: memberUser._id,
      reportedBy: memberUser._id,
    });

    const mgrRes = await request(app)
      .get('/api/dashboard/manager')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(mgrRes.statusCode).toBe(200);
    expect(mgrRes.body.data.metrics.pendingTimesheetApprovals).toBe(1);
    expect(mgrRes.body.data.metrics.upcomingMilestonesCount).toBe(1);
    expect(mgrRes.body.data.metrics.overdueMilestonesCount).toBe(1);
    expect(mgrRes.body.data.metrics.openCriticalRisks).toBe(1);
    expect(mgrRes.body.data.metrics.unresolvedBlockers).toBe(1);

    const empRes = await request(app)
      .get('/api/dashboard/employee')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(empRes.statusCode).toBe(200);
    expect(empRes.body.data.metrics.todayLoggedHours).toBe(2);
    expect(empRes.body.data.metrics.weeklyLoggedHours).toBe(2);
    expect(empRes.body.data.metrics.timesheetSubmissionStatus).toBe('submitted');
    expect(empRes.body.data.metrics.assignedMilestonesCount).toBe(1);
    expect(empRes.body.data.metrics.openBlockersCount).toBe(1);
  });
});
