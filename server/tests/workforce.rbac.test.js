const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_phase_1_rbac';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');
const { Department } = require('../src/models/Department.model');
const { Team } = require('../src/models/Team.model');
const { Project } = require('../src/models/Project.model');
const { Task } = require('../src/models/Task.model');
const { TaskComment } = require('../src/models/TaskComment.model');
const { Issue } = require('../src/models/Issue.model');
const { Notification } = require('../src/models/Notification.model');
const { Activity } = require('../src/models/Activity.model');
const { migrateLegacyUsers } = require('../src/scripts/migrateRoles');
const { bootstrapFirstManager } = require('../src/scripts/bootstrapManager');

function signUserToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Phase 1 RBAC, Workforce, Organization, Notifications & Dashboards', () => {
  let mongoServer;
  const app = createApp();

  let managerUser;
  let employeeUser;
  let secondEmployeeUser;
  let managerToken;
  let employeeToken;
  let secondEmployeeToken;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  }, 180000);

  beforeEach(async () => {
    managerUser = await User.create({
      name: 'Grace Manager',
      email: 'grace@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
      designation: 'VP Engineering',
    });
    employeeUser = await User.create({
      name: 'Alan Employee',
      email: 'alan@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
      designation: 'Backend Engineer',
    });
    secondEmployeeUser = await User.create({
      name: 'Linus Employee',
      email: 'linus@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
      designation: 'QA Engineer',
    });

    managerToken = signUserToken(managerUser);
    employeeToken = signUserToken(employeeUser);
    secondEmployeeToken = signUserToken(secondEmployeeUser);
  });

  afterEach(async () => {
    delete process.env.BOOTSTRAP_MANAGER_EMAIL;
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Activity.deleteMany({}),
        Notification.deleteMany({}),
        Issue.deleteMany({}),
        TaskComment.deleteMany({}),
        Task.deleteMany({}),
        Project.deleteMany({}),
        Team.deleteMany({}),
        Department.deleteMany({}),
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

  describe('Manager Bootstrap, Role Migration, and Public Registration', () => {
    test('migrates legacy roles safely to EMPLOYEE unless promoted', async () => {
      await User.deleteMany({});
      await User.collection.insertMany([
        {
          name: 'Legacy User',
          email: 'legacy1@devtrack.test',
          password: 'hashed_placeholder_value',
          role: 'user',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          name: 'Legacy Admin',
          email: 'legacy2@devtrack.test',
          password: 'hashed_placeholder_value',
          role: 'admin',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const summary = await migrateLegacyUsers({ promoteEmail: 'legacy2@devtrack.test' });
      expect(summary.migratedToEmployee).toBe(1);
      expect(summary.promotedToManager).toBe(1);

      const u1 = await User.findOne({ email: 'legacy1@devtrack.test' });
      const u2 = await User.findOne({ email: 'legacy2@devtrack.test' });
      expect(u1.role).toBe('EMPLOYEE');
      expect(u1.employeeId).toMatch(/^EMP-/);
      expect(u2.role).toBe('MANAGER');
    });

    test('bootstraps first manager securely and blocks creating or promoting second manager via bootstrap', async () => {
      await User.deleteMany({});
      const created = await bootstrapFirstManager({
        email: 'first.mgr@devtrack.test',
        password: 'StrongPassword123!',
        name: 'First Manager',
      });
      expect(created.action).toBe('created');
      expect(created.user.role).toBe('MANAGER');

      await expect(
        bootstrapFirstManager({
          email: 'second.mgr@devtrack.test',
          password: 'StrongPassword123!',
        })
      ).rejects.toThrow(/already exists/i);

      const existingEmployee = await User.create({
        name: 'Existing Emp',
        email: 'existing.emp@devtrack.test',
        password: 'Password123!',
        role: 'EMPLOYEE',
      });

      await expect(
        bootstrapFirstManager({
          email: existingEmployee.email,
        })
      ).rejects.toThrow(/already exists/i);
    });

    test('forces public registration to EMPLOYEE when a manager already exists', async () => {
      process.env.BOOTSTRAP_MANAGER_EMAIL = 'escalate@devtrack.test';
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'escalate@devtrack.test',
        password: 'Password123!',
        role: 'MANAGER',
      });

      expect(res.statusCode).toBe(201);
      expect(res.body.data.user.role).toBe('EMPLOYEE');
    });
  });

  describe('Employee Management & Invitation Activation Flow', () => {
    test('allows manager to invite employee, keeps token hashed, activates account, and logs in', async () => {
      const inviteRes = await request(app)
        .post('/api/employees/invite')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          name: 'Margaret Invited',
          email: 'margaret@devtrack.test',
          designation: 'Staff Engineer',
          skills: ['Node.js', 'MongoDB'],
        });

      expect(inviteRes.statusCode).toBe(201);
      const { employee, invitation } = inviteRes.body.data;
      expect(employee.accountStatus).toBe('invited');
      expect(employee.password).toBeUndefined();
      expect(employee.inviteTokenHash).toBeUndefined();
      expect(invitation.activationToken).toEqual(expect.any(String));

      // Invited user cannot log in before activation (generic 401 prevents account-state enumeration)
      const preLogin = await request(app).post('/api/auth/login').send({
        email: 'margaret@devtrack.test',
        password: 'AnyPassword123!',
      });
      expect(preLogin.statusCode).toBe(401);
      expect(preLogin.body.error.code).toBe('INVALID_CREDENTIALS');

      // Activate account with token
      const activateRes = await request(app).post('/api/auth/activate').send({
        token: invitation.activationToken,
        password: 'NewSecurePassword123!',
      });
      expect(activateRes.statusCode).toBe(200);
      expect(activateRes.body.data.token).toEqual(expect.any(String));
      expect(activateRes.body.data.user.accountStatus).toBe('active');

      // Verify login works with new password
      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'margaret@devtrack.test',
        password: 'NewSecurePassword123!',
      });
      expect(loginRes.statusCode).toBe(200);

      // Re-using the same activation token fails
      const reuseRes = await request(app).post('/api/auth/activate').send({
        token: invitation.activationToken,
        password: 'AnotherPassword123!',
      });
      expect(reuseRes.statusCode).toBe(400);
      expect(reuseRes.body.error.code).toBe('INVALID_INVITE_TOKEN');
    });

    test('rejects expired invitation tokens during activation', async () => {
      const inviteRes = await request(app)
        .post('/api/employees/invite')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          name: 'Expired Invite User',
          email: 'expired.invite@devtrack.test',
        });
      expect(inviteRes.statusCode).toBe(201);

      const { employee, invitation } = inviteRes.body.data;
      await User.updateOne(
        { _id: employee.id },
        { $set: { inviteExpiresAt: new Date(Date.now() - 60 * 1000) } }
      );

      const activateRes = await request(app).post('/api/auth/activate').send({
        token: invitation.activationToken,
        password: 'StrongPassword123!',
      });
      expect(activateRes.statusCode).toBe(400);
      expect(activateRes.body.error.code).toBe('INVALID_INVITE_TOKEN');
    });

    test('blocks employees from inviting, changing roles, or deactivating accounts', async () => {
      const inviteAttempt = await request(app)
        .post('/api/employees/invite')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ name: 'Unauthorized Invite', email: 'unauth@devtrack.test' });
      expect(inviteAttempt.statusCode).toBe(403);

      const roleAttempt = await request(app)
        .patch(`/api/employees/${employeeUser._id}/role`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ role: 'MANAGER' });
      expect(roleAttempt.statusCode).toBe(403);

      const statusAttempt = await request(app)
        .patch(`/api/employees/${secondEmployeeUser._id}/status`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ employmentStatus: 'inactive' });
      expect(statusAttempt.statusCode).toBe(403);

      // Employee cannot edit another employee's profile or elevate own designation
      const selfEscalation = await request(app)
        .patch(`/api/employees/${employeeUser._id}`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ designation: 'CEO' });
      expect(selfEscalation.statusCode).toBe(403);

      // Employee CAN update own skills & phone
      const selfUpdate = await request(app)
        .patch(`/api/employees/${employeeUser._id}`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ skills: ['React', 'Tailwind'], phoneNumber: '+1-555-0100' });
      expect(selfUpdate.statusCode).toBe(200);
      expect(selfUpdate.body.data.employee.skills).toEqual(['React', 'Tailwind']);
    });

    test('deactivating an employee blocks their JWT access and manager can search directory', async () => {
      const dirRes = await request(app)
        .get(`/api/employees?search=${employeeUser.employeeId}`)
        .set('Authorization', `Bearer ${employeeToken}`);
      expect(dirRes.statusCode).toBe(200);
      expect(dirRes.body.data.employees).toHaveLength(1);

      const deactivateRes = await request(app)
        .patch(`/api/employees/${secondEmployeeUser._id}/status`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ employmentStatus: 'inactive' });
      expect(deactivateRes.statusCode).toBe(200);

      const blockedRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${secondEmployeeToken}`);
      expect(blockedRes.statusCode).toBe(403);
      expect(blockedRes.body.error.code).toBe('ACCOUNT_INACTIVE');
    });
  });

  describe('Departments & Teams RBAC and Consistency', () => {
    test('allows managers to manage departments and teams while blocking employees', async () => {
      const empDeptAttempt = await request(app)
        .post('/api/departments')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ name: 'Platform' });
      expect(empDeptAttempt.statusCode).toBe(403);

      const deptRes = await request(app)
        .post('/api/departments')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          name: 'Platform Engineering',
          description: 'Core infrastructure and APIs',
          head: managerUser._id.toString(),
        });
      expect(deptRes.statusCode).toBe(201);
      const deptId = deptRes.body.data.department.id;

      const empTeamAttempt = await request(app)
        .post('/api/teams')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ name: 'API Squad', department: deptId });
      expect(empTeamAttempt.statusCode).toBe(403);

      const teamRes = await request(app)
        .post('/api/teams')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          name: 'Core API Squad',
          department: deptId,
          lead: employeeUser._id.toString(),
          members: [employeeUser._id.toString()],
        });
      expect(teamRes.statusCode).toBe(201);
      const teamId = teamRes.body.data.team.id;

      // Duplicate team member rejected
      const dupMember = await request(app)
        .post(`/api/teams/${teamId}/members`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ userId: employeeUser._id.toString() });
      expect(dupMember.statusCode).toBe(409);

      // Add second employee
      const addMember = await request(app)
        .post(`/api/teams/${teamId}/members`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ userId: secondEmployeeUser._id.toString() });
      expect(addMember.statusCode).toBe(200);
      expect(addMember.body.data.team.members).toHaveLength(2);

      // Employee can view teams and department overview
      const listTeams = await request(app)
        .get('/api/teams')
        .set('Authorization', `Bearer ${employeeToken}`);
      expect(listTeams.statusCode).toBe(200);
      expect(listTeams.body.data.teams).toHaveLength(1);
    });
  });

  describe('RBAC Enforcement on Projects, Tasks, Issues, Notifications, Audit & Dashboards', () => {
    test('enforces strict manager vs employee permissions and notification/audit workflows', async () => {
      // Employee cannot create project
      const empCreateProj = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ name: 'Unauthorized Project' });
      expect(empCreateProj.statusCode).toBe(403);

      // Manager creates project and adds employee
      const projRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ name: 'Enterprise Ops', status: 'active' });
      const projectId = projRes.body.data.project.id;

      await request(app)
        .post(`/api/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ userId: employeeUser._id.toString() });

      // Employee project member CAN create an unassigned or self-assigned task in accessible project
      const empCreateSelfTask = await request(app)
        .post(`/api/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          title: 'Employee self-tracked task',
          assignee: employeeUser._id.toString(),
        });
      expect(empCreateSelfTask.statusCode).toBe(201);
      expect(empCreateSelfTask.body.data.task.createdBy.id).toBe(employeeUser._id.toString());

      const empCreateUnassignedTask = await request(app)
        .post(`/api/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          title: 'Employee personal draft task',
        });
      expect(empCreateUnassignedTask.statusCode).toBe(201);

      const empTrackOwnDraft = await request(app)
        .patch(`/api/tasks/${empCreateUnassignedTask.body.data.task.id}/status`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ status: 'in-progress' });
      expect(empTrackOwnDraft.statusCode).toBe(200);

      // Employee CANNOT assign a task to another employee during creation
      const empAssignOtherOnCreate = await request(app)
        .post(`/api/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          title: 'Unauthorized delegation task',
          assignee: secondEmployeeUser._id.toString(),
        });
      expect(empAssignOtherOnCreate.statusCode).toBe(403);

      // Non-member employee CANNOT create tasks in the project
      const outsiderTaskAttempt = await request(app)
        .post(`/api/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${secondEmployeeToken}`)
        .send({ title: 'Non-member task attempt' });
      expect(outsiderTaskAttempt.statusCode).toBe(403);

      // Manager creates and assigns task to employeeUser
      const taskRes = await request(app)
        .post(`/api/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          title: 'Deploy RBAC guards',
          priority: 'high',
          assignee: employeeUser._id.toString(),
        });
      expect(taskRes.statusCode).toBe(201);
      const taskId = taskRes.body.data.task.id;

      // Employee can comment on task and update assigned task status
      const commentRes = await request(app)
        .post(`/api/tasks/${taskId}/comments`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ content: 'Starting RBAC implementation.' });
      expect(commentRes.statusCode).toBe(201);

      const statusRes = await request(app)
        .patch(`/api/tasks/${taskId}/status`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ status: 'in-progress' });
      expect(statusRes.statusCode).toBe(200);

      // Employee received project_assigned & task_assigned notifications
      const notifRes = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${employeeToken}`);
      expect(notifRes.statusCode).toBe(200);
      expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(2);

      const firstNotifId = notifRes.body.data.notifications[0].id;
      // Another user cannot mark employeeUser's notification as read
      const crossUserNotifRead = await request(app)
        .patch(`/api/notifications/${firstNotifId}/read`)
        .set('Authorization', `Bearer ${secondEmployeeToken}`);
      expect(crossUserNotifRead.statusCode).toBe(403);

      const markOneRes = await request(app)
        .patch(`/api/notifications/${firstNotifId}/read`)
        .set('Authorization', `Bearer ${employeeToken}`);
      expect(markOneRes.statusCode).toBe(200);
      expect(markOneRes.body.data.notification.isRead).toBe(true);

      // Manager dashboard allowed for MANAGER, blocked for EMPLOYEE
      const empMgrDash = await request(app)
        .get('/api/dashboard/manager')
        .set('Authorization', `Bearer ${employeeToken}`);
      expect(empMgrDash.statusCode).toBe(403);

      const mgrDash = await request(app)
        .get('/api/dashboard/manager')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(mgrDash.statusCode).toBe(200);
      expect(mgrDash.body.data.metrics.totalEmployees).toBe(3);
      expect(mgrDash.body.data.metrics.activeProjects).toBe(1);

      // Employee dashboard works for employee
      const empDash = await request(app)
        .get('/api/dashboard/employee')
        .set('Authorization', `Bearer ${employeeToken}`);
      expect(empDash.statusCode).toBe(200);
      expect(empDash.body.data.metrics.assignedTasksCount).toBe(2);

      // Audit logs Manager-only and include member, task, and comment events
      const empAudit = await request(app)
        .get('/api/audit-logs')
        .set('Authorization', `Bearer ${employeeToken}`);
      expect(empAudit.statusCode).toBe(403);

      const mgrAudit = await request(app)
        .get('/api/audit-logs')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(mgrAudit.statusCode).toBe(200);
      const actions = mgrAudit.body.data.logs.map((entry) => entry.action);
      expect(actions).toEqual(
        expect.arrayContaining(['PROJECT_CREATED', 'PROJECT_MEMBER_ADDED', 'TASK_CREATED', 'TASK_COMMENTED'])
      );
    });
  });
});
