const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_phase_2_milestones';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');
const { Project } = require('../src/models/Project.model');
const { Task } = require('../src/models/Task.model');
const { Milestone } = require('../src/models/Milestone.model');
const { Notification } = require('../src/models/Notification.model');
const { Activity } = require('../src/models/Activity.model');

function signUserToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Module B: Project Milestones API Integration Tests', () => {
  let mongoServer;
  const app = createApp();

  let managerUser;
  let employeeUser;
  let outsiderUser;
  let managerToken;
  let employeeToken;
  let outsiderToken;
  let projectA;
  let projectB;
  let taskDone;
  let taskTodo;
  let taskOtherProject;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  }, 180000);

  beforeEach(async () => {
    managerUser = await User.create({
      name: 'Grace Manager',
      email: 'mgr.ms@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
    });
    employeeUser = await User.create({
      name: 'Ada Employee',
      email: 'ada.ms@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });
    outsiderUser = await User.create({
      name: 'Bob Outsider',
      email: 'bob.ms@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
    });

    managerToken = signUserToken(managerUser);
    employeeToken = signUserToken(employeeUser);
    outsiderToken = signUserToken(outsiderUser);

    projectA = await Project.create({
      name: 'Milestone Core',
      owner: managerUser._id,
      members: [employeeUser._id],
      status: 'active',
    });
    projectB = await Project.create({
      name: 'Private Other',
      owner: outsiderUser._id,
      members: [],
      status: 'active',
    });

    taskDone = await Task.create({
      title: 'Auth complete',
      project: projectA._id,
      createdBy: managerUser._id,
      status: 'done',
    });
    taskTodo = await Task.create({
      title: 'Deploy docs',
      project: projectA._id,
      createdBy: managerUser._id,
      status: 'todo',
    });
    taskOtherProject = await Task.create({
      title: 'Other task',
      project: projectB._id,
      createdBy: outsiderUser._id,
      status: 'todo',
    });
  });

  afterEach(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Activity.deleteMany({}),
        Notification.deleteMany({}),
        Milestone.deleteMany({}),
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

  test('enforces RBAC, rejects cross-project tasks, and computes progress percentages cleanly', async () => {
    const tomorrow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    // Employee cannot create milestone
    const empAttempt = await request(app)
      .post(`/api/projects/${projectA._id}/milestones`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ name: 'Beta Launch', dueDate: tomorrow });
    expect(empAttempt.statusCode).toBe(403);

    // Rejects cross-project linked task
    const crossTask = await request(app)
      .post(`/api/projects/${projectA._id}/milestones`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Beta Launch',
        dueDate: tomorrow,
        linkedTasks: [taskOtherProject._id.toString()],
      });
    expect(crossTask.statusCode).toBe(400);
    expect(crossTask.body.error.code).toBe('CROSS_PROJECT_TASK');

    // Manager creates milestone with 1 done + 1 todo task -> 50% progress
    const createRes = await request(app)
      .post(`/api/projects/${projectA._id}/milestones`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Phase 2 Beta',
        description: 'Deliver core milestones',
        dueDate: tomorrow,
        owner: employeeUser._id.toString(),
        linkedTasks: [taskDone._id.toString(), taskTodo._id.toString()],
      });
    expect(createRes.statusCode).toBe(201);
    const milestone = createRes.body.data.milestone;
    expect(milestone.totalTasksCount).toBe(2);
    expect(milestone.completedTasksCount).toBe(1);
    expect(milestone.incompleteTasksCount).toBe(1);
    expect(milestone.progressPercentage).toBe(50);
    expect(milestone.status).toBe('in-progress');

    // Employee member can view project milestones; outsider gets 403
    const memberList = await request(app)
      .get(`/api/projects/${projectA._id}/milestones`)
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(memberList.statusCode).toBe(200);
    expect(memberList.body.data.milestones).toHaveLength(1);

    const outsiderView = await request(app)
      .get(`/api/milestones/${milestone.id}`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(outsiderView.statusCode).toBe(403);

    // Approaching deadline notification emitted once without duplicates on repeated reads
    await request(app)
      .get(`/api/milestones/${milestone.id}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    const notifCount = await Notification.countDocuments({
      recipient: employeeUser._id,
      type: 'milestone_approaching',
    });
    expect(notifCount).toBe(1);

    // Mark second task done -> milestone transitions to completed (100%)
    await Task.updateOne({ _id: taskTodo._id }, { $set: { status: 'done' } });
    const detailAfterDone = await request(app)
      .get(`/api/milestones/${milestone.id}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(detailAfterDone.statusCode).toBe(200);
    expect(detailAfterDone.body.data.milestone.progressPercentage).toBe(100);
    expect(detailAfterDone.body.data.milestone.status).toBe('completed');
  });

  test('detects overdue milestones, prevents duplicate overdue alerts, and restricts updates/deletes to MANAGER', async () => {
    const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const createRes = await request(app)
      .post(`/api/projects/${projectA._id}/milestones`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Overdue Checkpoint',
        dueDate: yesterday,
        owner: employeeUser._id.toString(),
        linkedTasks: [taskTodo._id.toString()],
      });
    expect(createRes.statusCode).toBe(201);
    const msId = createRes.body.data.milestone.id;
    expect(createRes.body.data.milestone.status).toBe('overdue');

    // Repeated list should not duplicate milestone_overdue notifications
    await request(app).get('/api/milestones').set('Authorization', `Bearer ${employeeToken}`);
    const overdueAlerts = await Notification.countDocuments({
      recipient: employeeUser._id,
      type: 'milestone_overdue',
    });
    expect(overdueAlerts).toBe(1);

    // Employee cannot update tasks or delete milestone
    const empTasks = await request(app)
      .patch(`/api/milestones/${msId}/tasks`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ linkedTasks: [] });
    expect(empTasks.statusCode).toBe(403);

    const empDel = await request(app)
      .delete(`/api/milestones/${msId}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(empDel.statusCode).toBe(403);

    // Manager can update tasks and delete
    const mgrTasks = await request(app)
      .patch(`/api/milestones/${msId}/tasks`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ linkedTasks: [taskDone._id.toString()] });
    expect(mgrTasks.statusCode).toBe(200);
    expect(mgrTasks.body.data.milestone.status).toBe('completed');

    const mgrDel = await request(app)
      .delete(`/api/milestones/${msId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(mgrDel.statusCode).toBe(200);
  });
});
