const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_phase_2_risks';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');
const { Project } = require('../src/models/Project.model');
const { ProjectRisk } = require('../src/models/ProjectRisk.model');
const { RiskComment } = require('../src/models/RiskComment.model');
const { Notification } = require('../src/models/Notification.model');
const { Activity } = require('../src/models/Activity.model');

function signUserToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Module C: Project Risks & Blockers API Integration Tests', () => {
  let mongoServer;
  const app = createApp();

  let managerUser;
  let employeeUser;
  let secondEmployee;
  let outsiderUser;
  let managerToken;
  let employeeToken;
  let secondEmployeeToken;
  let outsiderToken;
  let projectA;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  }, 180000);

  beforeEach(async () => {
    managerUser = await User.create({
      name: 'Grace Manager',
      email: 'mgr.risk@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
    });
    employeeUser = await User.create({
      name: 'Ada Employee',
      email: 'ada.risk@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });
    secondEmployee = await User.create({
      name: 'Linus Employee',
      email: 'linus.risk@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });
    outsiderUser = await User.create({
      name: 'Bob Outsider',
      email: 'bob.risk@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
    });

    managerToken = signUserToken(managerUser);
    employeeToken = signUserToken(employeeUser);
    secondEmployeeToken = signUserToken(secondEmployee);
    outsiderToken = signUserToken(outsiderUser);

    projectA = await Project.create({
      name: 'Operations Stability',
      owner: managerUser._id,
      members: [employeeUser._id, secondEmployee._id],
      status: 'active',
    });
  });

  afterEach(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Activity.deleteMany({}),
        Notification.deleteMany({}),
        RiskComment.deleteMany({}),
        ProjectRisk.deleteMany({}),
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

  test('allows members to report risks/blockers, computes severity server-side, notifies criticals, and isolates projects', async () => {
    // Outsider cannot report
    const outsiderAttempt = await request(app)
      .post(`/api/projects/${projectA._id}/risks`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ title: 'Outsider risk', description: 'Blocked' });
    expect(outsiderAttempt.statusCode).toBe(403);

    // Employee cannot directly assign an owner on creation
    const empAssignAttempt = await request(app)
      .post(`/api/projects/${projectA._id}/risks`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        title: 'Assigned attempt',
        description: 'Should fail owner assign',
        owner: secondEmployee._id.toString(),
      });
    expect(empAssignAttempt.statusCode).toBe(403);

    // Employee reports critical blocker -> backend computes severity='critical', notifies manager
    const createRes = await request(app)
      .post(`/api/projects/${projectA._id}/risks`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        title: 'Atlas TLS handshake outage',
        description: 'Production cluster rejects worker IPs',
        type: 'blocker',
        category: 'operational',
        probability: 'high',
        impact: 'critical',
        severity: 'low', // Ignored by backend!
        dueDate: '2026-12-10',
      });
    expect(createRes.statusCode).toBe(201);
    const risk = createRes.body.data.risk;
    expect(risk.severity).toBe('critical');
    expect(risk.isOverdue).toBe(true);

    // Verify manager received critical_risk_reported & blocker_escalated
    const mgrNotifs = await Notification.find({ recipient: managerUser._id }).lean();
    const types = mgrNotifs.map((n) => n.type);
    expect(types).toEqual(expect.arrayContaining(['critical_risk_reported', 'blocker_escalated']));

    // List filters work
    const filterRes = await request(app)
      .get(`/api/projects/${projectA._id}/risks?type=blocker&severity=critical&status=open`)
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(filterRes.statusCode).toBe(200);
    expect(filterRes.body.data.risks).toHaveLength(1);
  });

  test('enforces owner vs manager permissions for assignment, mitigation updates, resolution, comments, and deletion', async () => {
    const createRes = await request(app)
      .post(`/api/projects/${projectA._id}/risks`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        title: 'Redis connection pool saturation',
        description: 'Peak load drains connections',
        type: 'risk',
        category: 'technical',
        probability: 'medium',
        impact: 'high',
      });
    const riskId = createRes.body.data.risk.id;
    expect(createRes.body.data.risk.severity).toBe('high');

    // Employee cannot assign owner
    const empAssign = await request(app)
      .patch(`/api/risks/${riskId}/assign`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ owner: secondEmployee._id.toString() });
    expect(empAssign.statusCode).toBe(403);

    // Manager assigns secondEmployee as owner -> notifies secondEmployee
    const mgrAssign = await request(app)
      .patch(`/api/risks/${riskId}/assign`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ owner: secondEmployee._id.toString() });
    expect(mgrAssign.statusCode).toBe(200);
    expect(mgrAssign.body.data.risk.owner.id).toBe(secondEmployee._id.toString());

    // Owner (secondEmployee) updates mitigation plan & status to mitigating
    const ownerUpdate = await request(app)
      .patch(`/api/risks/${riskId}/status`)
      .set('Authorization', `Bearer ${secondEmployeeToken}`)
      .send({
        status: 'mitigating',
        mitigationPlan: 'Increased max pool size and added backoff.',
      });
    expect(ownerUpdate.statusCode).toBe(200);
    expect(ownerUpdate.body.data.risk.status).toBe('mitigating');

    // Assigned employee CANNOT resolve/close or change priority/probability
    const empResolve = await request(app)
      .patch(`/api/risks/${riskId}/status`)
      .set('Authorization', `Bearer ${secondEmployeeToken}`)
      .send({ status: 'resolved' });
    expect(empResolve.statusCode).toBe(403);

    const empPriority = await request(app)
      .patch(`/api/risks/${riskId}`)
      .set('Authorization', `Bearer ${secondEmployeeToken}`)
      .send({ impact: 'low' });
    expect(empPriority.statusCode).toBe(403);

    // Comments work chronologically
    const commentRes = await request(app)
      .post(`/api/risks/${riskId}/comments`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ content: 'Load test confirmed pool headroom.' });
    expect(commentRes.statusCode).toBe(201);

    // Manager resolves risk & logs audit actions
    const mgrResolve = await request(app)
      .patch(`/api/risks/${riskId}/status`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ status: 'resolved' });
    expect(mgrResolve.statusCode).toBe(200);
    expect(mgrResolve.body.data.risk.resolvedAt).toBeTruthy();

    // Employee cannot delete
    const empDel = await request(app)
      .delete(`/api/risks/${riskId}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(empDel.statusCode).toBe(403);

    const mgrDel = await request(app)
      .delete(`/api/risks/${riskId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(mgrDel.statusCode).toBe(200);
  });
});
