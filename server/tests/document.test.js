const fs = require('fs');
const fsp = require('fs/promises');
const os = require('os');
const path = require('path');
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

const tempUploadRoot = path.join(os.tmpdir(), `devtrack-doc-tests-${Date.now()}`);
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_devtrack_phase_2_documents';
process.env.JWT_EXPIRES_IN = '1h';
process.env.STORAGE_PROVIDER = 'local';
process.env.LOCAL_UPLOAD_DIR = tempUploadRoot;

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User.model');
const { Project } = require('../src/models/Project.model');
const { Task } = require('../src/models/Task.model');
const { Issue } = require('../src/models/Issue.model');
const { ProjectDocument } = require('../src/models/ProjectDocument.model');
const { Notification } = require('../src/models/Notification.model');
const { Activity } = require('../src/models/Activity.model');
const { sanitizeStorageKey, resolveSafeLocalPath } = require('../src/services/storage.service');

function signUserToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Module D: Project Documents & Storage Security Tests', () => {
  let mongoServer;
  const app = createApp();

  let managerUser;
  let memberUser;
  let secondMember;
  let outsiderUser;
  let managerToken;
  let memberToken;
  let secondMemberToken;
  let outsiderToken;
  let projectA;
  let projectB;
  let taskA;
  let issueB;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  }, 180000);

  beforeEach(async () => {
    managerUser = await User.create({
      name: 'Grace Manager',
      email: 'mgr.doc@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
    });
    memberUser = await User.create({
      name: 'Ada Employee',
      email: 'ada.doc@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });
    secondMember = await User.create({
      name: 'Linus Employee',
      email: 'linus.doc@devtrack.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });
    outsiderUser = await User.create({
      name: 'Bob Outsider',
      email: 'bob.doc@devtrack.test',
      password: 'Password123!',
      role: 'MANAGER',
    });

    managerToken = signUserToken(managerUser);
    memberToken = signUserToken(memberUser);
    secondMemberToken = signUserToken(secondMember);
    outsiderToken = signUserToken(outsiderUser);

    projectA = await Project.create({
      name: 'Docs Alpha',
      owner: managerUser._id,
      members: [memberUser._id, secondMember._id],
      status: 'active',
    });
    projectB = await Project.create({
      name: 'Docs Beta',
      owner: outsiderUser._id,
      members: [],
      status: 'active',
    });

    taskA = await Task.create({
      title: 'Architecture Spec',
      project: projectA._id,
      createdBy: managerUser._id,
    });
    issueB = await Issue.create({
      title: 'Other project bug',
      description: 'Private bug',
      project: projectB._id,
      reporter: outsiderUser._id,
    });
  });

  afterEach(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Activity.deleteMany({}),
        Notification.deleteMany({}),
        ProjectDocument.deleteMany({}),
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
    await fsp.rm(tempUploadRoot, { recursive: true, force: true });
  });

  test('rejects dangerous executable files, spoofed MIME/signatures, and prevents path traversal', async () => {
    expect(() => sanitizeStorageKey('../secret.txt')).toThrow(/Path traversal/i);
    expect(() => resolveSafeLocalPath('../../etc/passwd')).toThrow(/Path traversal/i);

    // Executable file blocked
    const exeRes = await request(app)
      .post(`/api/projects/${projectA._id}/documents`)
      .set('Authorization', `Bearer ${memberToken}`)
      .field('name', 'Malicious binary')
      .attach('file', Buffer.from('MZfake-binary'), {
        filename: 'payload.exe',
        contentType: 'application/octet-stream',
      });
    expect(exeRes.statusCode).toBe(400);
    expect(exeRes.body.error.code).toBe('INVALID_FILE_TYPE');

    // Binary executable spoofed with .pdf + application/pdf MIME rejected via signature check
    const spoofedPdf = await request(app)
      .post(`/api/projects/${projectA._id}/documents`)
      .set('Authorization', `Bearer ${memberToken}`)
      .field('name', 'Spoofed PDF')
      .attach('file', Buffer.from('MZnot-a-real-pdf-header'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(spoofedPdf.statusCode).toBe(400);
    expect(spoofedPdf.body.error.code).toBe('INVALID_FILE_SIGNATURE');

    // Outsider cannot upload to projectA
    const outsiderUpload = await request(app)
      .post(`/api/projects/${projectA._id}/documents`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .field('name', 'Outsider doc')
      .attach('file', Buffer.from('%PDF-1.4\nhello'), {
        filename: 'spec.pdf',
        contentType: 'application/pdf',
      });
    expect(outsiderUpload.statusCode).toBe(403);

    // Linking an issue from another project is rejected
    const crossIssue = await request(app)
      .post(`/api/projects/${projectA._id}/documents`)
      .set('Authorization', `Bearer ${memberToken}`)
      .field('name', 'Cross project doc')
      .field('relatedIssue', issueB._id.toString())
      .attach('file', Buffer.from('%PDF-1.4\nhello'), {
        filename: 'spec.pdf',
        contentType: 'application/pdf',
      });
    expect(crossIssue.statusCode).toBe(400);
    expect(crossIssue.body.error.code).toBe('CROSS_PROJECT_ISSUE');
  });

  test('uploads, searches, downloads with safe headers, enforces delete RBAC, and cleans up disk file', async () => {
    const pdfPayload = Buffer.from('%PDF-1.4\n%DevTrack Phase 2 Spec');

    const uploadRes = await request(app)
      .post(`/api/projects/${projectA._id}/documents`)
      .set('Authorization', `Bearer ${memberToken}`)
      .field('name', 'API Requirements Spec')
      .field('category', 'requirements')
      .field('description', 'Core REST contract')
      .field('relatedTask', taskA._id.toString())
      .attach('file', pdfPayload, {
        filename: '../../tricky-name.pdf',
        contentType: 'application/pdf',
      });

    expect(uploadRes.statusCode).toBe(201);
    const doc = uploadRes.body.data.document;
    expect(doc.name).toBe('API Requirements Spec');
    expect(doc.originalFilename).toBe('tricky-name.pdf');
    expect(doc.storageKey).toMatch(new RegExp(`^${projectA._id}/.+\\.pdf$`));
    expect(doc.storageKey).not.toContain('..');

    const diskPath = resolveSafeLocalPath(doc.storageKey);
    expect(fs.existsSync(diskPath)).toBe(true);

    // Notification emitted to other project participants
    const mgrNotifCount = await Notification.countDocuments({
      recipient: managerUser._id,
      type: 'document_uploaded',
    });
    expect(mgrNotifCount).toBe(1);

    // Filtering by category & relatedTask
    const listRes = await request(app)
      .get(`/api/projects/${projectA._id}/documents?category=requirements&relatedTask=${taskA._id}`)
      .set('Authorization', `Bearer ${secondMemberToken}`);
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data.documents).toHaveLength(1);

    // Outsider cannot read metadata or download
    const outsiderGet = await request(app)
      .get(`/api/documents/${doc.id}`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(outsiderGet.statusCode).toBe(403);

    const outsiderDownload = await request(app)
      .get(`/api/documents/${doc.id}/download`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(outsiderDownload.statusCode).toBe(403);

    // Project member downloads safely with nosniff + Content-Disposition
    const downloadRes = await request(app)
      .get(`/api/documents/${doc.id}/download`)
      .set('Authorization', `Bearer ${secondMemberToken}`);
    expect(downloadRes.statusCode).toBe(200);
    expect(downloadRes.headers['x-content-type-options']).toBe('nosniff');
    expect(downloadRes.headers['content-disposition']).toContain('attachment; filename="tricky-name.pdf"');

    // Another non-uploader employee cannot delete
    const otherEmpDelete = await request(app)
      .delete(`/api/documents/${doc.id}`)
      .set('Authorization', `Bearer ${secondMemberToken}`);
    expect(otherEmpDelete.statusCode).toBe(403);

    // Uploader or manager can delete and file is removed from disk
    const mgrDelete = await request(app)
      .delete(`/api/documents/${doc.id}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(mgrDelete.statusCode).toBe(200);
    expect(fs.existsSync(diskPath)).toBe(false);
  });
});
