const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_phase_2_timesheets';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');
const { Department } = require('../src/models/Department.model');
const { Project } = require('../src/models/Project.model');
const { Task } = require('../src/models/Task.model');
const { TimeEntry } = require('../src/models/TimeEntry.model');
const { Timesheet } = require('../src/models/Timesheet.model');
const { Notification } = require('../src/models/Notification.model');
const { Activity } = require('../src/models/Activity.model');

function signUserToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Module A: Timesheets & Time Tracking API Integration Tests', () => {
  let mongoServer;
  const app = createApp();

  let managerUser;
  let employeeUser;
  let outsiderUser;
  let managerToken;
  let employeeToken;
  let outsiderToken;
  let dept;
  let projectA;
  let projectB;
  let taskA;
  let taskB;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  }, 180000);

  beforeEach(async () => {
    dept = await Department.create({ name: 'Product Engineering' });
    managerUser = await User.create({
      name: 'Grace Manager',
      email: 'mgr.ts@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
      department: dept._id,
    });
    employeeUser = await User.create({
      name: 'Ada Employee',
      email: 'ada.ts@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
      department: dept._id,
      reportingManager: managerUser._id,
    });
    outsiderUser = await User.create({
      name: 'Bob Outsider',
      email: 'bob.ts@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });

    managerToken = signUserToken(managerUser);
    employeeToken = signUserToken(employeeUser);
    outsiderToken = signUserToken(outsiderUser);

    projectA = await Project.create({
      name: 'Timesheet Core',
      owner: managerUser._id,
      members: [employeeUser._id],
      status: 'active',
    });
    projectB = await Project.create({
      name: 'Secret Project',
      owner: outsiderUser._id,
      members: [],
      status: 'active',
    });

    taskA = await Task.create({
      title: 'Implement time calculation',
      project: projectA._id,
      createdBy: managerUser._id,
      assignee: employeeUser._id,
    });
    taskB = await Task.create({
      title: 'Unrelated project task',
      project: projectB._id,
      createdBy: outsiderUser._id,
    });
  });

  afterEach(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Activity.deleteMany({}),
        Notification.deleteMany({}),
        TimeEntry.deleteMany({}),
        Timesheet.deleteMany({}),
        Task.deleteMany({}),
        Project.deleteMany({}),
        User.deleteMany({}),
        Department.deleteMany({}),
      ]);
    }
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  test('validates project/task membership, computes totals server-side, and rejects negative/overlapping entries', async () => {
    // Non-member cannot log time to projectB
    const outsiderRes = await request(app)
      .post('/api/timesheets/entries')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        project: projectB._id.toString(),
        description: 'Unauthorized work',
        date: '2026-12-16',
        durationMinutes: 60,
      });
    expect(outsiderRes.statusCode).toBe(403);

    // Task from another project rejected
    const crossTaskRes = await request(app)
      .post('/api/timesheets/entries')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        project: projectA._id.toString(),
        task: taskB._id.toString(),
        description: 'Cross project task',
        date: '2026-12-16',
        durationMinutes: 60,
      });
    expect(crossTaskRes.statusCode).toBe(400);
    expect(crossTaskRes.body.error.code).toBe('TASK_PROJECT_MISMATCH');

    // Negative duration rejected
    const negativeRes = await request(app)
      .post('/api/timesheets/entries')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        project: projectA._id.toString(),
        description: 'Invalid negative',
        date: '2026-12-16',
        durationMinutes: -30,
      });
    expect(negativeRes.statusCode).toBe(400);

    // Valid time-range entry computes backend durationMinutes = 120
    const firstRange = await request(app)
      .post('/api/timesheets/entries')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        project: projectA._id.toString(),
        task: taskA._id.toString(),
        description: 'API design and Mongoose models',
        date: '2026-12-16',
        startTime: '2026-12-16T09:00:00.000Z',
        endTime: '2026-12-16T11:00:00.000Z',
        durationMinutes: 999, // Backend ignores client duration when startTime+endTime given
      });
    expect(firstRange.statusCode).toBe(201);
    expect(firstRange.body.data.entry.durationMinutes).toBe(120);

    // Overlapping entry rejected with 409
    const overlapRes = await request(app)
      .post('/api/timesheets/entries')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        project: projectA._id.toString(),
        description: 'Overlapping standup',
        date: '2026-12-16',
        startTime: '2026-12-16T10:30:00.000Z',
        endTime: '2026-12-16T11:30:00.000Z',
      });
    expect(overlapRes.statusCode).toBe(409);
    expect(overlapRes.body.error.code).toBe('OVERLAPPING_TIME_ENTRY');

    // Second manual entry + verify GET /api/timesheets/my totals
    const secondManual = await request(app)
      .post('/api/timesheets/entries')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        project: projectA._id.toString(),
        description: 'Unit tests and validators',
        date: '2026-12-17',
        durationMinutes: 90,
      });
    expect(secondManual.statusCode).toBe(201);

    const myRes = await request(app)
      .get('/api/timesheets/my?weekStart=2026-12-16')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(myRes.statusCode).toBe(200);
    expect(myRes.body.data.timesheet.totalMinutes).toBe(210);
    expect(myRes.body.data.dailyTotals['2026-12-16']).toBe(120);
    expect(myRes.body.data.dailyTotals['2026-12-17']).toBe(90);
  });

  test('supports start/stop timer, editing/deleting draft entries, and blocks modifying approved timesheets', async () => {
    // Start timer
    const startRes = await request(app)
      .post('/api/timesheets/entries')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        mode: 'timer',
        project: projectA._id.toString(),
        task: taskA._id.toString(),
        description: 'Live coding session',
      });
    expect(startRes.statusCode).toBe(201);
    expect(startRes.body.data.entry.status).toBe('running');
    const timerId = startRes.body.data.entry.id;

    // Starting second timer while running returns 409
    const dupTimer = await request(app)
      .post('/api/timesheets/entries')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        mode: 'timer',
        project: projectA._id.toString(),
        description: 'Parallel timer attempt',
      });
    expect(dupTimer.statusCode).toBe(409);

    // Submitting with active timer fails
    const earlySubmit = await request(app)
      .post('/api/timesheets/submit')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({});
    expect(earlySubmit.statusCode).toBe(400);
    expect(earlySubmit.body.error.code).toBe('TIMER_STILL_RUNNING');

    // Stop timer
    const stopRes = await request(app)
      .patch(`/api/timesheets/entries/${timerId}`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ stopTimer: true });
    expect(stopRes.statusCode).toBe(200);
    expect(stopRes.body.data.entry.status).toBe('draft');
    expect(stopRes.body.data.entry.durationMinutes).toBeGreaterThanOrEqual(1);

    // Outsider cannot edit or delete employee's entry
    const outsiderEdit = await request(app)
      .patch(`/api/timesheets/entries/${timerId}`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ description: 'Tamper' });
    expect(outsiderEdit.statusCode).toBe(403);

    // Submit weekly timesheet
    const submitRes = await request(app)
      .post('/api/timesheets/submit')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({});
    expect(submitRes.statusCode).toBe(200);
    expect(submitRes.body.data.timesheet.status).toBe('submitted');
    const sheetId = submitRes.body.data.timesheet.id;

    // Employee cannot view manager endpoint or approve own timesheet
    const empMgrList = await request(app)
      .get('/api/timesheets/manager')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(empMgrList.statusCode).toBe(403);

    const empSelfApprove = await request(app)
      .patch(`/api/timesheets/${sheetId}/approve`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({});
    expect(empSelfApprove.statusCode).toBe(403);

    // Manager sees submitted timesheet with filters and rejects it
    const mgrList = await request(app)
      .get(`/api/timesheets/manager?status=submitted&department=${dept._id}&project=${projectA._id}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(mgrList.statusCode).toBe(200);
    expect(mgrList.body.data.timesheets).toHaveLength(1);
    expect(mgrList.body.data.summary.pendingApprovalsCount).toBe(1);

    const rejectRes = await request(app)
      .patch(`/api/timesheets/${sheetId}/reject`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reviewComment: 'Please include ticket reference in notes.' });
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.body.data.timesheet.status).toBe('rejected');

    // Employee edits entry (reopens rejected sheet to draft) and resubmits
    const fixRes = await request(app)
      .patch(`/api/timesheets/entries/${timerId}`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ description: 'DT-104: Live coding session completed' });
    expect(fixRes.statusCode).toBe(200);

    const resubmitRes = await request(app)
      .post('/api/timesheets/submit')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({});
    expect(resubmitRes.statusCode).toBe(200);

    // Manager approves timesheet
    const approveRes = await request(app)
      .patch(`/api/timesheets/${sheetId}/approve`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reviewComment: 'Verified hours.' });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.body.data.timesheet.status).toBe('approved');

    // Cannot edit or delete entry once timesheet is approved
    const lockedEdit = await request(app)
      .patch(`/api/timesheets/entries/${timerId}`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ description: 'Post-approval tamper' });
    expect(lockedEdit.statusCode).toBe(400);
    expect(lockedEdit.body.error.code).toBe('TIMESHEET_LOCKED');

    const lockedDelete = await request(app)
      .delete(`/api/timesheets/entries/${timerId}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(lockedDelete.statusCode).toBe(400);
    expect(lockedDelete.body.error.code).toBe('TIMESHEET_LOCKED');

    // Manager cannot self-approve their own timesheet
    await request(app)
      .post('/api/timesheets/entries')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        project: projectA._id.toString(),
        description: 'Manager review',
        durationMinutes: 45,
      });
    const mgrSubmit = await request(app)
      .post('/api/timesheets/submit')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({});
    expect(mgrSubmit.statusCode).toBe(200);

    const mgrSelfApprove = await request(app)
      .patch(`/api/timesheets/${mgrSubmit.body.data.timesheet.id}/approve`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({});
    expect(mgrSelfApprove.statusCode).toBe(403);
    expect(mgrSelfApprove.body.error.code).toBe('CANNOT_SELF_APPROVE');
  });
});
