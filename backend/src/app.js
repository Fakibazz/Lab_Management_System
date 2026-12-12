const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const helmet = require('helmet');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const app = express();
const FRONTEND_ROOT = path.resolve(__dirname, '../..');
const JWT_SECRET = process.env.JWT_SECRET || 'development-only-change-this-secret-before-deployment';
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.includes('replace-this'))) throw new Error('Set a strong JWT_SECRET of at least 32 characters before production.');
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';
const allowedRoles = ['student', 'teacher', 'assistant'];
const privilegedRoles = ['admin'];

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false }));
if (process.env.CORS_ORIGIN) {
  const cors = require('cors');
  app.use(cors({ origin: process.env.CORS_ORIGIN.split(',').map(x => x.trim()), credentials: true }));
}

const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (message, status = 400) => { const e = new Error(message); e.status = status; throw e; };
const required = (value, label) => { if (value === undefined || value === null || String(value).trim() === '') fail(`${label} is required.`); return String(value).trim(); };
const safeUser = u => ({ id: u.institutionalId, name: u.name, role: u.role.toLowerCase(), email: u.email, universityId: u.universityId, mustChangePassword: u.mustChangePassword });
const audit = async (tx, user, action, entityType, entityId, details = {}) => tx.auditLog.create({ data: { universityId: user.universityId, actorId: user.id, actorName: user.name, action, entityType, entityId: String(entityId), details } });
const userLabel = user => user.name || user.id;
const maskedEmail = email => { const [local, domain] = email.split('@'); return `${local.slice(0, 1)}${'*'.repeat(Math.max(2, local.length - 1))}@${domain}`; };

async function sendOtp(email, otp, purpose) {
  const host = process.env.SMTP_HOST;
  if (host && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: purpose === 'SIGNUP' ? 'Verify your Lab Management System account' : 'Lab Management System password reset',
      text: `Your verification code is ${otp}. It expires in 10 minutes. If you did not request this, ignore this email.`,
      html: `<p>Your verification code is:</p><h2 style="letter-spacing:5px">${otp}</h2><p>It expires in 10 minutes.</p>`,
    });
  } else if (process.env.NODE_ENV !== 'production') {
    console.log(`\n[LMS DEVELOPMENT OTP] ${purpose} for ${email}: ${otp}\n`);
  } else {
    fail('Email delivery is not configured. Contact the university administrator.', 503);
  }
}

function makeToken(user) {
  return jwt.sign({ sub: user.id, universityId: user.universityId, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

const auth = asyncRoute(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return fail('Please log in to continue.', 401);
  let decoded;
  try { decoded = jwt.verify(token, JWT_SECRET); } catch { return fail('Your session has expired. Please log in again.', 401); }
  const user = await prisma.user.findFirst({ where: { id: decoded.sub, universityId: decoded.universityId, status: 'ACTIVE' } });
  if (!user) return fail('Your account is inactive or no longer exists.', 401);
  req.user = { id: user.institutionalId, dbId: user.id, name: user.name, email: user.email, role: user.role.toLowerCase(), universityId: user.universityId };
  next();
});
const roles = (...allowed) => (req, res, next) => {
  if (!req.user || !allowed.includes(req.user.role)) return next(Object.assign(new Error('You do not have permission to perform this action.'), { status: 403 }));
  next();
};
const adminOnly = roles('admin');
const staff = roles('assistant', 'admin');
const getUniversity = async universityId => {
  const u = await prisma.university.findUnique({ where: { id: universityId } });
  if (!u || !u.active) fail('University is inactive.', 403);
  return u;
};
const nextRef = async (model, where, prefix, year = false) => {
  const count = await model.count({ where });
  return `${prefix}${year ? `${new Date().getFullYear()}-` : ''}${String(count + 1).padStart(5, '0')}`;
};
const assetPrefix = type => ({ PC: 'PC', Monitor: 'MON', Mouse: 'MOU', Keyboard: 'KEY' }[type] || 'AST');
async function newAssetTag(tx, university, type) {
  const seq = await tx.assetSequence.upsert({
    where: { universityId_type: { universityId: university.id, type } },
    update: { nextNumber: { increment: 1 } },
    create: { universityId: university.id, type, nextNumber: 1 },
  });
  return `${university.code}_${assetPrefix(type)}_${String(seq.nextNumber).padStart(6, '0')}`;
}
async function roomExists(universityId, code) {
  const room = await prisma.room.findFirst({ where: { universityId, code, active: true } });
  if (!room) fail('Choose an active laboratory room.');
  return room;
}
async function getAssetOrFail(universityId, tag) {
  const asset = await prisma.asset.findFirst({ where: { universityId, tag } });
  if (!asset) fail('No approved device found with this asset ID.', 404);
  return asset;
}
async function issueLogs(issueIds) {
  if (!issueIds.length) return {};
  const rows = await prisma.issueLog.findMany({ where: { issueId: { in: issueIds } }, orderBy: { at: 'asc' } });
  return rows.reduce((acc, row) => { (acc[row.issueId] ||= []).push({ at: row.at, by: row.by, status: row.status, note: row.note }); return acc; }, {});
}
async function issueView(rows) {
  const logs = await issueLogs(rows.map(x => x.id));
  return rows.map(x => ({ ...x, log: logs[x.id] || [], files: Array.isArray(x.files) ? x.files : [] }));
}
async function assetView(universityId, asset) {
  const issues = await prisma.issue.findMany({ where: { universityId, tag: asset.tag, status: { in: ['Awaiting verification', 'In progress', 'Reopened', 'Resolved'] } }, orderBy: { createdAt: 'desc' } });
  let status = asset.lifecycle || 'Working';
  if (!asset.lifecycle && issues.some(i => ['In progress', 'Reopened'].includes(i.status))) status = 'In process';
  else if (!asset.lifecycle && issues.some(i => ['Awaiting verification', 'Resolved'].includes(i.status))) status = 'Reported';
  return { ...asset, status, openIssues: issues };
}
async function roomViews(universityId) {
  const rooms = await prisma.room.findMany({ where: { universityId }, orderBy: { code: 'asc' } });
  const assets = await prisma.asset.findMany({ where: { universityId, type: 'PC' } });
  const issues = await prisma.issue.findMany({ where: { universityId, status: { in: ['Awaiting verification', 'In progress', 'Reopened', 'Resolved'] } } });
  return rooms.map(r => {
    const pcs = assets.filter(a => a.room === r.code && a.lifecycle !== 'Disposed');
    const usable = pcs.filter(a => {
      if (['In maintenance', 'Not working', 'In transit', 'Disposed'].includes(a.lifecycle)) return false;
      const open = issues.filter(i => i.tag === a.tag);
      return !open.some(i => ['In progress', 'Reopened'].includes(i.status));
    }).length;
    return { ...r, id: r.code, total: pcs.length, usable };
  });
}
function overlaps(a, b) { return a.room === b.room && a.date === b.date && a.start < b.end && b.start < a.end; }
async function freeSeat(tx, universityId, room, type) {
  const rows = await tx.asset.findMany({ where: { universityId, room, type, lifecycle: { not: 'Disposed' } }, select: { seat: true } });
  const pending = await tx.assetRegistrationSubmission.findMany({ where: { universityId, room, type, status: 'PENDING' }, select: { seat: true } });
  const used = new Set([...rows, ...pending].map(x => x.seat));
  let n = 1; while (used.has(n)) n++;
  return n;
}

// Public endpoints
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'Lab Management System API', version: '1.0.0' }));
app.get('/api/universities', asyncRoute(async (req, res) => {
  const rows = await prisma.university.findMany({ where: { active: true }, select: { id: true, code: true, name: true }, orderBy: { name: 'asc' } });
  res.json(rows);
}));

const signupLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many registration attempts. Please try again later.' } });
app.post('/api/auth/signup', signupLimiter, asyncRoute(async (req, res) => {
  const universityCode = required(req.body.universityCode, 'University');
  const registrationId = required(req.body.registrationId, 'Registration ID');
  const name = required(req.body.name, 'Name');
  const password = required(req.body.password, 'Password');
  if (password.length < 8) fail('Password must contain at least 8 characters.');
  const university = await prisma.university.findFirst({ where: { code: universityCode, active: true } });
  if (!university) fail('Select a valid university.');
  const authorized = await prisma.authorizedRegistration.findFirst({ where: { universityId: university.id, registrationId, status: 'AVAILABLE' } });
  if (!authorized) fail('This registration ID is not available for registration. Check the ID or contact your university administrator.', 403);
  const existing = await prisma.user.findFirst({ where: { universityId: university.id, institutionalId: registrationId } });
  if (existing) fail('An account has already been registered with this ID.', 409);
  const recent = await prisma.emailVerification.count({ where: { universityId: university.id, registrationId, purpose: 'SIGNUP', usedAt: null, expiresAt: { gt: new Date() } } });
  if (recent >= 3) fail('A verification code has already been requested. Please wait before trying again.', 429);
  const otp = String(crypto.randomInt(100000, 1000000));
  const passwordHash = await bcrypt.hash(password, 12);
  const otpHash = await bcrypt.hash(otp, 10);
  const challenge = await prisma.emailVerification.create({ data: {
    universityId: university.id, registrationId, name, passwordHash,
    email: authorized.institutionalEmail, otpHash,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  } });
  await sendOtp(authorized.institutionalEmail, otp, 'SIGNUP');
  res.status(202).json({ challengeId: challenge.id, maskedEmail: maskedEmail(authorized.institutionalEmail), message: 'A verification code has been sent to the institutional email registered by the university.' });
}));

app.post('/api/auth/verify-otp', signupLimiter, asyncRoute(async (req, res) => {
  const challengeId = required(req.body.challengeId, 'Verification request');
  const otp = required(req.body.otp, 'OTP');
  const challenge = await prisma.emailVerification.findUnique({ where: { id: challengeId } });
  if (!challenge || challenge.purpose !== 'SIGNUP' || challenge.usedAt) fail('This verification request is invalid or has already been used.', 400);
  if (challenge.expiresAt < new Date()) fail('The OTP has expired. Please register again.', 410);
  if (challenge.attempts >= 5) fail('Too many incorrect OTP attempts. Please register again.', 429);
  const valid = await bcrypt.compare(otp, challenge.otpHash);
  if (!valid) {
    await prisma.emailVerification.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
    fail('Incorrect OTP. Please check the code and try again.');
  }
  const authorized = await prisma.authorizedRegistration.findFirst({ where: { universityId: challenge.universityId, registrationId: challenge.registrationId, status: 'AVAILABLE' } });
  if (!authorized) fail('This registration authorization is no longer available.', 409);
  if (authorized.institutionalEmail.toLowerCase() !== challenge.email.toLowerCase()) fail('The university registration record changed. Please restart registration.', 409);
  const result = await prisma.$transaction(async tx => {
    const user = await tx.user.create({ data: {
      universityId: challenge.universityId,
      institutionalId: challenge.registrationId,
      name: authorized.displayName || challenge.name,
      email: challenge.email,
      role: authorized.role,
      passwordHash: challenge.passwordHash,
    } });
    await tx.authorizedRegistration.update({ where: { id: authorized.id }, data: { status: 'USED', usedAt: new Date() } });
    await tx.emailVerification.update({ where: { id: challenge.id }, data: { usedAt: new Date() } });
    await tx.auditLog.create({ data: { universityId: user.universityId, actorId: user.institutionalId, actorName: user.name, action: 'ACCOUNT_REGISTERED', entityType: 'USER', entityId: user.id, details: { role: user.role } } });
    return user;
  });
  const user = safeUser(result);
  res.status(201).json({ user, token: makeToken(result), message: 'Account verified and activated.' });
}));

app.post('/api/auth/login', signupLimiter, asyncRoute(async (req, res) => {
  const id = required(req.body.id, 'ID or email');
  const password = required(req.body.password, 'Password');
  const universityCode = required(req.body.universityCode, 'University');
  const university = await prisma.university.findUnique({ where: { code: universityCode } });
  if (!university || !university.active) fail('Select a valid active university.', 400);
  const user = await prisma.user.findFirst({ where: {
    universityId: university.id,
    OR: [{ institutionalId: { equals: id, mode: 'insensitive' } }, { email: { equals: id, mode: 'insensitive' } }],
    status: 'ACTIVE',
  } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) fail('Wrong ID or password.', 401);
  res.json({ user: safeUser(user), token: makeToken(user) });
}));
app.post('/api/auth/change-password', auth, asyncRoute(async (req, res) => {
  const currentPassword = required(req.body.currentPassword, 'Current password');
  const newPassword = required(req.body.newPassword, 'New password');
  if (newPassword.length < 10) fail('New password must contain at least 10 characters.');
  const user = await prisma.user.findFirst({ where: { universityId: req.user.universityId, institutionalId: req.user.id } });
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) fail('Current password is incorrect.', 401);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 12), mustChangePassword: false } });
  res.json({ message: 'Password updated successfully.' });
}));

app.post('/api/auth/forgot-password', signupLimiter, asyncRoute(async (req, res) => {
  const email = required(req.body.email || req.body.id, 'Institutional email');
  const user = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, status: 'ACTIVE' } });
  if (user) {
    const otp = String(crypto.randomInt(100000, 1000000));
    await prisma.emailVerification.create({ data: {
      universityId: user.universityId, registrationId: user.institutionalId, name: user.name,
      passwordHash: user.passwordHash, email: user.email, otpHash: await bcrypt.hash(otp, 10),
      purpose: 'RESET', expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    } });
    await sendOtp(user.email, otp, 'RESET');
  }
  res.json({ message: 'If an active account matches that institutional email, a verification code will be sent.' });
}));
app.post('/api/auth/reset-password', signupLimiter, asyncRoute(async (req, res) => {
  const email = required(req.body.email, 'Institutional email');
  const otp = required(req.body.otp, 'OTP');
  const newPassword = required(req.body.newPassword, 'New password');
  if (newPassword.length < 10) fail('New password must contain at least 10 characters.');
  const challenge = await prisma.emailVerification.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, purpose: 'RESET', usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } });
  if (!challenge || challenge.attempts >= 5) fail('The reset request is invalid or expired. Request a new code.', 400);
  if (!(await bcrypt.compare(otp, challenge.otpHash))) {
    await prisma.emailVerification.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
    fail('Incorrect OTP.');
  }
  await prisma.$transaction(async tx => {
    await tx.user.updateMany({ where: { universityId: challenge.universityId, institutionalId: challenge.registrationId }, data: { passwordHash: await bcrypt.hash(newPassword, 12), mustChangePassword: false } });
    await tx.emailVerification.update({ where: { id: challenge.id }, data: { usedAt: new Date() } });
  });
  res.json({ message: 'Password reset successfully. You can now log in.' });
}));

// Authenticated room endpoints
app.get('/api/rooms', auth, asyncRoute(async (req, res) => res.json(await roomViews(req.user.universityId))));
app.get('/api/rooms/:id', auth, asyncRoute(async (req, res) => {
  const room = await prisma.room.findFirst({ where: { universityId: req.user.universityId, code: req.params.id } });
  if (!room) fail('Room not found.', 404);
  res.json((await roomViews(req.user.universityId)).find(x => x.id === room.code));
}));
app.post('/api/rooms', auth, adminOnly, asyncRoute(async (req, res) => {
  const code = required(req.body.code, 'Room code');
  const room = await prisma.room.create({ data: { universityId: req.user.universityId, code, name: required(req.body.name, 'Room name'), seats: Number(req.body.seats || 0), bestFor: req.body.bestFor || '', type: req.body.type || 'Computer lab', os: req.body.os || 'Windows', active: req.body.active !== false, special: Boolean(req.body.special) } });
  await prisma.auditLog.create({ data: { universityId: req.user.universityId, actorId: req.user.id, actorName: req.user.name, action: 'ROOM_CREATED', entityType: 'ROOM', entityId: room.code, details: {} } });
  res.status(201).json({ ...room, id: room.code });
}));
app.patch('/api/rooms/:id', auth, adminOnly, asyncRoute(async (req, res) => {
  const room = await prisma.room.findFirst({ where: { universityId: req.user.universityId, code: req.params.id } });
  if (!room) fail('Room not found.', 404);
  const updated = await prisma.room.update({ where: { id: room.id }, data: {
    ...(req.body.name !== undefined ? { name: req.body.name } : {}),
    ...(req.body.seats !== undefined ? { seats: Number(req.body.seats) } : {}),
    ...(req.body.bestFor !== undefined ? { bestFor: req.body.bestFor } : {}),
    ...(req.body.active !== undefined ? { active: Boolean(req.body.active) } : {}),
  } });
  res.json({ ...updated, id: updated.code });
}));

// Asset inventory. New registrations are submissions until the Main Admin approves them.
app.get('/api/assets', auth, asyncRoute(async (req, res) => {
  const where = { universityId: req.user.universityId, ...(req.query.room ? { room: String(req.query.room) } : {}), ...(req.query.type ? { type: String(req.query.type) } : {}) };
  const rows = await prisma.asset.findMany({ where, orderBy: [{ room: 'asc' }, { seat: 'asc' }] });
  res.json(await Promise.all(rows.map(a => assetView(req.user.universityId, a))));
}));
app.get('/api/assets/:tag', auth, asyncRoute(async (req, res) => {
  const a = await getAssetOrFail(req.user.universityId, req.params.tag);
  res.json(await assetView(req.user.universityId, a));
}));
app.post('/api/assets', auth, roles('assistant', 'admin'), asyncRoute(async (req, res) => {
  const university = await getUniversity(req.user.universityId);
  const type = required(req.body.type, 'Device type');
  if (!['PC', 'Monitor', 'Mouse', 'Keyboard'].includes(type)) fail('Unsupported device type.');
  const room = await roomExists(req.user.universityId, required(req.body.room, 'Room'));
  const rawInfo = req.body.info && typeof req.body.info === 'object' ? req.body.info : {};
  const serial = req.body.serial || rawInfo.serial || null;
  const manufacturer = req.body.manufacturer || rawInfo.manufacturer || null;
  const model = req.body.model || rawInfo.model || null;
  const info = { ...rawInfo, ...(serial ? { serial } : {}), ...(manufacturer ? { manufacturer } : {}), ...(model ? { model } : {}) };
  const tag = await prisma.$transaction(async tx => {
    const generated = await newAssetTag(tx, university, type);
    const seat = await freeSeat(tx, req.user.universityId, room.code, type);
    if (seat > room.seats) fail('This room has no free workstation position for another device.');
    await tx.assetRegistrationSubmission.create({ data: {
      universityId: req.user.universityId, tag: generated, type, room: room.code, seat,
      info, serial, manufacturer, model,
      submittedBy: req.user.id, submittedByName: req.user.name,
    } });
    await tx.auditLog.create({ data: { universityId: req.user.universityId, actorId: req.user.id, actorName: req.user.name, action: 'ASSET_REGISTRATION_SUBMITTED', entityType: 'ASSET_SUBMISSION', entityId: generated, details: { type, room: room.code } } });
    return generated;
  });
  res.status(202).json({ tag, status: 'Pending Approval', message: 'Computer information submitted. It will appear in the official inventory after Main Admin approval.' });
}));
app.patch('/api/assets/:tag', auth, roles('assistant', 'admin'), asyncRoute(async (req, res) => {
  const asset = await getAssetOrFail(req.user.universityId, req.params.tag);
  const info = req.body.info && typeof req.body.info === 'object' ? req.body.info : {};
  const connections = req.body.connections && typeof req.body.connections === 'object' ? req.body.connections : {};
  const software = req.body.software;
  const mergedInfo = { ...(asset.info || {}), ...info };
  const mergedConnections = { ...(asset.connections || {}), ...connections };
  const updated = await prisma.asset.update({ where: { id: asset.id }, data: {
    info: mergedInfo,
    connections: mergedConnections,
    ...(Object.prototype.hasOwnProperty.call(info, 'serial') ? { serial: info.serial || null } : {}),
    ...(Object.prototype.hasOwnProperty.call(info, 'manufacturer') ? { manufacturer: info.manufacturer || null } : {}),
    ...(Object.prototype.hasOwnProperty.call(info, 'model') ? { model: info.model || null } : {}),
    ...(software ? { software: [...(Array.isArray(asset.software) ? asset.software : []), software] } : {}),
  } });
  await prisma.assetHistory.create({ data: { universityId: req.user.universityId, tag: asset.tag, by: userLabel(req.user), action: `Updated ${req.body.section || 'asset information'}`, note: 'Updated by lab staff.' } });
  res.json(await assetView(req.user.universityId, updated));
}));
app.post('/api/assets/:tag/actions', auth, staff, asyncRoute(async (req, res) => {
  const asset = await getAssetOrFail(req.user.universityId, req.params.tag);
  const { action } = req.body;
  const note = required(req.body.note, 'Note');
  const map = { maintenance: 'In maintenance', release: null, notWorking: 'Not working', dispose: 'Disposed' };
  if (!Object.prototype.hasOwnProperty.call(map, action)) fail('Unknown asset action.');
  if (asset.lifecycle === 'Disposed') fail('This device has already been retired.');
  if (asset.lifecycle === 'In transit') fail('This device is being moved. Confirm its arrival first.');
  const updated = await prisma.asset.update({ where: { id: asset.id }, data: { lifecycle: map[action] } });
  await prisma.assetHistory.create({ data: { universityId: req.user.universityId, tag: asset.tag, by: userLabel(req.user), action: ({ maintenance: 'Sent to maintenance', release: 'Released back to service', notWorking: 'Marked not working', dispose: 'Retired from service' })[action], note } });
  await prisma.auditLog.create({ data: { universityId: req.user.universityId, actorId: req.user.id, actorName: req.user.name, action: `ASSET_${action.toUpperCase()}`, entityType: 'ASSET', entityId: asset.tag, details: { note } } });
  res.json(await assetView(req.user.universityId, updated));
}));
app.get('/api/history', auth, asyncRoute(async (req, res) => {
  const rows = await prisma.assetHistory.findMany({ where: { universityId: req.user.universityId, ...(req.query.tag ? { tag: String(req.query.tag) } : {}) }, orderBy: { at: 'desc' }, take: 500 });
  res.json(rows);
}));

// Private issue attachments. Files are stored outside the public frontend and can only be downloaded by an authenticated user from the same university.
const uploadRoot = path.resolve(__dirname, '../uploads');
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(uploadRoot, req.user.universityId);
    try { fs.mkdirSync(dir, { recursive: true }); cb(null, dir); } catch (error) { cb(error); }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 10);
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});
const issueUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!allowed.includes(file.mimetype)) return cb(new Error('Only JPG, PNG and PDF attachments are allowed.'));
    cb(null, true);
  },
});
app.post('/api/uploads/issues', auth, issueUpload.array('files', 5), asyncRoute(async (req, res) => {
  const uploaded = [];
  for (const file of (req.files || [])) {
    const record = await prisma.fileUpload.create({ data: {
      universityId: req.user.universityId, storedName: file.filename,
      originalName: path.basename(file.originalname).slice(0, 180), mimeType: file.mimetype,
      size: file.size, uploadedBy: req.user.id,
    } });
    uploaded.push({ id: record.id, originalName: record.originalName, mimeType: record.mimeType, size: record.size });
  }
  res.status(201).json({ files: uploaded });
}));
app.get('/api/files/:id', auth, asyncRoute(async (req, res) => {
  const file = await prisma.fileUpload.findFirst({ where: { id: req.params.id, universityId: req.user.universityId } });
  if (!file) fail('Attachment not found.', 404);
  if (file.issueId) {
    const issue = await prisma.issue.findFirst({ where: { id: file.issueId, universityId: req.user.universityId } });
    if (!issue || (issue.reporter !== req.user.id && !['assistant', 'admin'].includes(req.user.role))) fail('You do not have permission to download this attachment.', 403);
  } else if (file.uploadedBy !== req.user.id && !['assistant', 'admin'].includes(req.user.role)) {
    fail('You do not have permission to download this attachment.', 403);
  }
  const fullPath = path.join(uploadRoot, req.user.universityId, file.storedName);
  if (!fs.existsSync(fullPath)) fail('Attachment file is missing from storage.', 404);
  res.download(fullPath, file.originalName);
}));

// Issue and service ticket management.
app.get('/api/issues', auth, asyncRoute(async (req, res) => {
  const where = { universityId: req.user.universityId, ...(req.user.role === 'assistant' || req.user.role === 'admin' ? {} : { reporter: req.user.id }) };
  const rows = await prisma.issue.findMany({ where, orderBy: { createdAt: 'desc' } });
  res.json(await issueView(rows));
}));
app.post('/api/issues', auth, roles('student', 'teacher', 'assistant', 'admin'), asyncRoute(async (req, res) => {
  const asset = await getAssetOrFail(req.user.universityId, required(req.body.tag, 'Computer ID'));
  if (asset.lifecycle === 'Disposed') fail('This device has been retired and cannot receive new tickets.');
  const title = required(req.body.title, 'Issue title');
  const category = required(req.body.category, 'Category');
  const description = required(req.body.description, 'Description');
  const university = await getUniversity(req.user.universityId);
  const id = await nextRef(prisma.issue, { universityId: req.user.universityId }, `PBLM-${university.code}-`, true);
  const files = Array.isArray(req.body.files) ? req.body.files : [];
  const fileIds = files.filter(f => f && typeof f === 'object' && f.id).map(f => f.id);
  if (fileIds.length) {
    const ownedFiles = await prisma.fileUpload.findMany({ where: { id: { in: fileIds }, universityId: req.user.universityId, uploadedBy: req.user.id, issueId: null } });
    if (ownedFiles.length !== fileIds.length) fail('One or more attachments are invalid or have already been used.');
  }
  const issue = await prisma.$transaction(async tx => {
    const created = await tx.issue.create({ data: {
      id, universityId: req.user.universityId, tag: asset.tag, room: asset.room, seat: asset.seat,
      title, category, requestType: req.body.requestType === 'SERVICE_REQUEST' ? 'SERVICE_REQUEST' : 'INCIDENT', severity: req.body.severity || 'Medium', description,
      files, status: 'Awaiting verification', reporter: req.user.id, reporterName: req.user.name,
      logs: { create: { by: req.user.name, status: 'Awaiting verification', note: 'Ticket submitted.' } },
    }, include: { logs: true } });
    if (fileIds.length) await tx.fileUpload.updateMany({ where: { id: { in: fileIds }, universityId: req.user.universityId, uploadedBy: req.user.id }, data: { issueId: id } });
    return created;
  });
  await prisma.auditLog.create({ data: { universityId: req.user.universityId, actorId: req.user.id, actorName: req.user.name, action: 'ISSUE_CREATED', entityType: 'ISSUE', entityId: id, details: { tag: asset.tag } } });
  res.status(201).json({ ...issue, log: issue.logs, files: issue.files });
}));
app.post('/api/issues/:id/actions', auth, asyncRoute(async (req, res) => {
  const issue = await prisma.issue.findFirst({ where: { id: req.params.id, universityId: req.user.universityId } });
  if (!issue) fail('Issue not found.', 404);
  const { action } = req.body;
  const note = req.body.note ? String(req.body.note).trim() : '';
  let nextStatus;
  if (action === 'withdraw') {
    if (issue.reporter !== req.user.id || issue.status !== 'Awaiting verification') fail('Only the reporter can withdraw an unverified issue.', 403);
    nextStatus = 'Withdrawn';
  } else if (action === 'confirm') {
    if (issue.reporter !== req.user.id || issue.status !== 'Resolved') fail('Only the reporter can confirm a resolved issue.', 403);
    nextStatus = 'Closed';
  } else if (action === 'reopen') {
    if (issue.reporter !== req.user.id || issue.status !== 'Resolved') fail('Only the reporter can reopen a resolved issue.', 403);
    nextStatus = 'Reopened';
  } else {
    if (!['assistant', 'admin'].includes(req.user.role)) fail('Only laboratory staff can process tickets.', 403);
    const transitions = {
      accept: { from: ['Awaiting verification', 'Reopened'], to: 'In progress' },
      reject: { from: ['Awaiting verification'], to: 'Not accepted', note: true },
      resolve: { from: ['In progress'], to: 'Resolved', note: true },
    };
    const step = transitions[action];
    if (!step || !step.from.includes(issue.status)) fail('This ticket cannot move to that status. Refresh the page and try again.');
    if (step.note && !note) fail(action === 'reject' ? 'Give a reason for rejecting.' : 'Add a resolution note.');
    nextStatus = step.to;
  }
  const updated = await prisma.issue.update({ where: { id: issue.id }, data: { status: nextStatus, logs: { create: { by: req.user.name, status: nextStatus, note } } }, include: { logs: true } });
  await prisma.auditLog.create({ data: { universityId: req.user.universityId, actorId: req.user.id, actorName: req.user.name, action: `ISSUE_${action.toUpperCase()}`, entityType: 'ISSUE', entityId: issue.id, details: { note } } });
  if (action === 'resolve') await prisma.assetHistory.create({ data: { universityId: req.user.universityId, tag: issue.tag, by: req.user.name, action: `${issue.id}: Resolved`, note } });
  res.json({ ...updated, log: updated.logs, files: updated.files });
}));

// Reservations.
app.get('/api/reservations', auth, asyncRoute(async (req, res) => {
  const where = { universityId: req.user.universityId, ...(req.user.role === 'assistant' || req.user.role === 'admin' ? {} : { teacher: req.user.id }) };
  res.json(await prisma.reservation.findMany({ where, orderBy: [{ date: 'asc' }, { start: 'asc' }] }));
}));
app.post('/api/reservations', auth, roles('teacher'), asyncRoute(async (req, res) => {
  const room = await roomExists(req.user.universityId, required(req.body.room, 'Room'));
  const course = required(req.body.course, 'Course or exam name');
  const date = required(req.body.date, 'Date');
  const start = required(req.body.start, 'Start time');
  const end = required(req.body.end, 'End time');
  const needed = Number(req.body.needed);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < new Date().toISOString().slice(0, 10)) fail('Choose today or a later date.');
  if (!(start < end)) fail('End time must be after start time.');
  if (!Number.isInteger(needed) || needed < 1) fail('Enter a valid number of PCs.');
  const usable = (await roomViews(req.user.universityId)).find(r => r.id === room.code)?.usable || 0;
  if (needed > usable) fail(`Only ${usable} usable PCs are currently available in this room.`);
  const existing = await prisma.reservation.findMany({ where: { universityId: req.user.universityId, room: room.code, date, status: 'Confirmed' } });
  if (existing.some(r => overlaps(r, { room: room.code, date, start, end }))) fail('This room already has a confirmed reservation at that time.');
  const university = await getUniversity(req.user.universityId);
  const id = await nextRef(prisma.reservation, { universityId: req.user.universityId }, `RES-${university.code}-`);
  const row = await prisma.reservation.create({ data: { id, universityId: req.user.universityId, room: room.code, date, start, end, course, needed, note: req.body.note || '', teacher: req.user.id, teacherName: req.user.name, status: 'Pending' } });
  res.status(201).json(row);
}));
app.post('/api/reservations/:id/actions', auth, asyncRoute(async (req, res) => {
  const r = await prisma.reservation.findFirst({ where: { id: req.params.id, universityId: req.user.universityId } });
  if (!r) fail('Reservation not found.', 404);
  const { action } = req.body;
  if (action === 'cancel') {
    if (req.user.id !== r.teacher || !['Pending', 'Confirmed'].includes(r.status)) fail('You cannot cancel this reservation.', 403);
    return res.json(await prisma.reservation.update({ where: { id: r.id }, data: { status: 'Cancelled' } }));
  }
  if (!['assistant', 'admin'].includes(req.user.role)) fail('Only laboratory staff can approve reservations.', 403);
  if (r.status !== 'Pending') fail('This reservation has already been answered.');
  if (action === 'confirm') {
    const roomInfo = (await roomViews(req.user.universityId)).find(x => x.id === r.room);
    if (!roomInfo || roomInfo.usable < r.needed) fail('There are not enough usable PCs to confirm this reservation.');
    const others = await prisma.reservation.findMany({ where: { universityId: req.user.universityId, room: r.room, date: r.date, status: 'Confirmed', NOT: { id: r.id } } });
    if (others.some(x => overlaps(x, r))) fail('Another confirmed reservation overlaps this time.');
    return res.json(await prisma.reservation.update({ where: { id: r.id }, data: { status: 'Confirmed' } }));
  }
  if (action === 'reject') return res.json(await prisma.reservation.update({ where: { id: r.id }, data: { status: 'Rejected', reason: required(req.body.reason, 'Rejection reason') } }));
  fail('Unknown reservation action.');
}));

// Equipment movement. Main Admin approves; receiving lab assistant confirms arrival.
app.get('/api/movements', auth, asyncRoute(async (req, res) => {
  const where = { universityId: req.user.universityId, ...(req.user.role === 'assistant' || req.user.role === 'admin' ? {} : { by: req.user.id }) };
  res.json(await prisma.movement.findMany({ where, orderBy: { createdAt: 'desc' } }));
}));
app.post('/api/movements', auth, roles('teacher', 'assistant', 'admin'), asyncRoute(async (req, res) => {
  const from = required(req.body.from, 'Source room');
  const to = required(req.body.to, 'Destination room');
  if (from === to) fail('Choose two different rooms.');
  await roomExists(req.user.universityId, from); await roomExists(req.user.universityId, to);
  const tags = Array.isArray(req.body.tags) ? [...new Set(req.body.tags.map(String))] : [];
  if (!tags.length) fail('Select at least one device.');
  const reason = required(req.body.reason, 'Reason');
  const date = required(req.body.date, 'Preferred date');
  const assets = await prisma.asset.findMany({ where: { universityId: req.user.universityId, tag: { in: tags } } });
  if (assets.length !== tags.length) fail('One or more selected devices could not be found.');
  for (const a of assets) {
    const currentView = await assetView(req.user.universityId, a);
    if (a.room !== from || currentView.status !== 'Working') fail(`${a.tag} is not available to move.`);
    const activeMoves = await prisma.movement.findMany({ where: { universityId: req.user.universityId, status: { in: ['Pending approval', 'In transit'] } } });
    if (activeMoves.some(m => Array.isArray(m.tags) && m.tags.includes(a.tag))) fail(`${a.tag} is already included in another movement request.`);
  }
  const university = await getUniversity(req.user.universityId);
  const id = await nextRef(prisma.movement, { universityId: req.user.universityId }, `MOV-${university.code}-`, true);
  const row = await prisma.movement.create({ data: { id, universityId: req.user.universityId, from, to, tags, reason, date, type: req.body.type || 'Permanent relocation', by: req.user.id, byName: req.user.name, status: 'Pending approval' } });
  res.status(201).json(row);
}));
app.post('/api/movements/:id/actions', auth, asyncRoute(async (req, res) => {
  const m = await prisma.movement.findFirst({ where: { id: req.params.id, universityId: req.user.universityId } });
  if (!m) fail('Movement request not found.', 404);
  const { action } = req.body;
  if (action === 'accept' || action === 'decline') {
    if (req.user.role !== 'admin') fail('Only the Main Admin can approve or decline permanent equipment movements.', 403);
    if (m.status !== 'Pending approval') fail('This request has already been answered.');
    if (action === 'decline') return res.json(await prisma.movement.update({ where: { id: m.id }, data: { status: 'Declined', note: required(req.body.note, 'Rejection reason') } }));
    const updated = await prisma.movement.update({ where: { id: m.id }, data: { status: 'Approved' } });
    return res.json(updated);
  }
  if (action === 'dispatch') {
    if (!['assistant', 'admin'].includes(req.user.role)) fail('Only lab staff can confirm physical dispatch.', 403);
    if (m.status !== 'Approved') fail('The Main Admin must approve this movement before dispatch.');
    const tags = Array.isArray(m.tags) ? m.tags : [];
    const assets = await prisma.asset.findMany({ where: { universityId: req.user.universityId, tag: { in: tags } } });
    if (assets.length !== tags.length || assets.some(a => a.room !== m.from || a.lifecycle)) fail('One or more devices are no longer available at the source room.');
    for (const a of assets) if ((await assetView(req.user.universityId, a)).status !== 'Working') fail(`${a.tag} has an open ticket and cannot be moved until it is checked.`);
    await prisma.$transaction(async tx => {
      const moving = [...assets];
      for (const pc of assets.filter(a => a.type === 'PC')) {
        const monitor = await tx.asset.findFirst({ where: { universityId: req.user.universityId, type: 'Monitor', room: m.from, seat: pc.seat, lifecycle: { not: 'Disposed' } } });
        if (monitor && !moving.some(x => x.tag === monitor.tag)) moving.push(monitor);
      }
      for (const a of moving) {
        await tx.asset.update({ where: { id: a.id }, data: { lifecycle: 'In transit' } });
        await tx.assetHistory.create({ data: { universityId: req.user.universityId, tag: a.tag, by: req.user.name, action: 'Dispatched; marked in transit', note: m.id } });
      }
      await tx.movement.update({ where: { id: m.id }, data: { status: 'In transit', sourceConfirmedAt: new Date() } });
    });
    return res.json({ ...m, status: 'In transit' });
  }
  if (action === 'arrive') {
    if (!['assistant', 'admin'].includes(req.user.role)) fail('Only the receiving lab assistant can confirm arrival.', 403);
    if (m.status !== 'In transit') fail('This equipment is not currently in transit.');
    const tags = Array.isArray(m.tags) ? m.tags : [];
    const selected = await prisma.asset.findMany({ where: { universityId: req.user.universityId, tag: { in: tags } } });
    await prisma.$transaction(async tx => {
      const moved = [...selected];
      const destinationRoom = await tx.room.findFirst({ where: { universityId: req.user.universityId, code: m.to, active: true } });
      if (!destinationRoom) fail('Destination room is no longer active.');
      // A monitor paired to a moved PC follows that PC to the same workstation.
      for (const pc of selected.filter(a => a.type === 'PC')) {
        const monitor = await tx.asset.findFirst({ where: { universityId: req.user.universityId, type: 'Monitor', room: m.from, seat: pc.seat, lifecycle: { not: 'Disposed' } } });
        if (monitor && !moved.some(x => x.tag === monitor.tag)) moved.push(monitor);
      }
      const seatMap = new Map();
      for (const a of moved) {
        let seat;
        const pairedPc = a.type === 'Monitor' ? moved.find(x => x.type === 'PC' && x.seat === a.seat) : null;
        if (pairedPc && seatMap.has(pairedPc.tag)) seat = seatMap.get(pairedPc.tag);
        else seat = await freeSeat(tx, req.user.universityId, m.to, a.type);
        if (seat > destinationRoom.seats) fail('The destination room does not have enough free workstation positions.');
        if (a.type === 'PC') seatMap.set(a.tag, seat);
        await tx.asset.update({ where: { id: a.id }, data: { room: m.to, seat, lifecycle: null } });
        await tx.assetHistory.create({ data: { universityId: req.user.universityId, tag: a.tag, by: req.user.name, action: `Moved from room ${m.from} to room ${m.to}`, note: m.id } });
      }
      await tx.movement.update({ where: { id: m.id }, data: { status: 'Completed', receivedConfirmedAt: new Date() } });
    });
    return res.json({ ...m, status: 'Completed' });
  }
  fail('Unknown movement action.');
}));

// Upgrade recommendations.
app.get('/api/recommendations', auth, asyncRoute(async (req, res) => {
  const rows = await prisma.recommendation.findMany({ where: { universityId: req.user.universityId }, include: { supports: true }, orderBy: { createdAt: 'desc' } });
  res.json(rows.map(r => ({ ...r, supporters: r.supports.map(s => s.userId) })));
}));
app.post('/api/recommendations', auth, roles('student', 'teacher', 'assistant', 'admin'), asyncRoute(async (req, res) => {
  const asset = await getAssetOrFail(req.user.universityId, required(req.body.tag, 'Computer ID'));
  const part = required(req.body.part, 'Component');
  const proposed = required(req.body.proposed, 'Proposed upgrade');
  const reason = required(req.body.reason, 'Reason');
  const university = await getUniversity(req.user.universityId);
  const id = await nextRef(prisma.recommendation, { universityId: req.user.universityId }, `REC-${university.code}-`);
  const row = await prisma.recommendation.create({ data: { id, universityId: req.user.universityId, tag: asset.tag, room: asset.room, part, proposed, specs: req.body.specs || '', compatibility: req.body.compatibility || '', quantity: Number(req.body.quantity || 1), urgency: String(req.body.urgency || '3'), reason, benefit: req.body.benefit || '', by: req.user.id, byName: req.user.name } });
  res.status(201).json({ ...row, supporters: [] });
}));
app.post('/api/recommendations/:id/support', auth, asyncRoute(async (req, res) => {
  const r = await prisma.recommendation.findFirst({ where: { id: req.params.id, universityId: req.user.universityId } });
  if (!r) fail('Recommendation not found.', 404);
  if (r.by === req.user.id) fail('You cannot support your own recommendation.');
  await prisma.recommendationSupport.upsert({ where: { recommendationId_userId: { recommendationId: r.id, userId: req.user.id } }, update: {}, create: { recommendationId: r.id, userId: req.user.id } });
  res.json({ success: true });
}));
app.post('/api/recommendations/:id/review', auth, staff, asyncRoute(async (req, res) => {
  const status = required(req.body.status, 'Decision');
  if (!['Endorsed', 'Declined'].includes(status)) fail('Invalid recommendation decision.');
  const response = required(req.body.response, 'Review note');
  const r = await prisma.recommendation.findFirst({ where: { id: req.params.id, universityId: req.user.universityId } });
  if (!r) fail('Recommendation not found.', 404);
  const updated = await prisma.recommendation.update({ where: { id: r.id }, data: { status, response } });
  res.json({ ...updated, supporters: (await prisma.recommendationSupport.findMany({ where: { recommendationId: r.id } })).map(x => x.userId) });
}));

// Main Admin functions: institutional registration records, asset approval and system overview.
app.get('/api/admin/overview', auth, adminOnly, asyncRoute(async (req, res) => {
  const universityId = req.user.universityId;
  const [users, rooms, assets, pendingAssets, pendingMovements, openIssues, pendingReservations, authorized] = await Promise.all([
    prisma.user.count({ where: { universityId, status: 'ACTIVE' } }),
    prisma.room.count({ where: { universityId } }),
    prisma.asset.count({ where: { universityId } }),
    prisma.assetRegistrationSubmission.count({ where: { universityId, status: 'PENDING' } }),
    prisma.movement.count({ where: { universityId, status: 'Pending approval' } }),
    prisma.issue.count({ where: { universityId, status: { in: ['Awaiting verification', 'In progress', 'Reopened'] } } }),
    prisma.reservation.count({ where: { universityId, status: 'Pending' } }),
    prisma.authorizedRegistration.count({ where: { universityId, status: 'AVAILABLE' } }),
  ]);
  res.json({ users, rooms, assets, pendingAssets, pendingMovements, openIssues, pendingReservations, availableRegistrations: authorized });
}));
app.get('/api/admin/users', auth, adminOnly, asyncRoute(async (req, res) => {
  const rows = await prisma.user.findMany({ where: { universityId: req.user.universityId }, select: { id: true, institutionalId: true, name: true, email: true, role: true, status: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1000 });
  res.json(rows);
}));
app.patch('/api/admin/users/:id/status', auth, adminOnly, asyncRoute(async (req, res) => {
  if (req.params.id === req.user.dbId) fail('You cannot deactivate the currently signed-in Main Admin account.');
  const status = required(req.body.status, 'Status').toUpperCase();
  if (!['ACTIVE', 'INACTIVE'].includes(status)) fail('Status must be ACTIVE or INACTIVE.');
  const target = await prisma.user.findFirst({ where: { id: req.params.id, universityId: req.user.universityId } });
  if (!target) fail('User account not found.', 404);
  if (target.role === 'admin') fail('Main Admin accounts cannot be deactivated from this screen.');
  const updated = await prisma.user.update({ where: { id: target.id }, data: { status } });
  await prisma.auditLog.create({ data: { universityId: req.user.universityId, actorId: req.user.id, actorName: req.user.name, action: `USER_${status}`, entityType: 'USER', entityId: target.institutionalId, details: {} } });
  res.json({ id: updated.id, institutionalId: updated.institutionalId, status: updated.status });
}));

app.get('/api/admin/authorized-registrations', auth, adminOnly, asyncRoute(async (req, res) => {
  const rows = await prisma.authorizedRegistration.findMany({ where: { universityId: req.user.universityId }, orderBy: { createdAt: 'desc' }, take: 1000 });
  res.json(rows);
}));
app.post('/api/admin/authorized-registrations', auth, adminOnly, asyncRoute(async (req, res) => {
  const registrationId = required(req.body.registrationId, 'Registration ID');
  const role = required(req.body.role, 'Role').toLowerCase();
  if (!allowedRoles.includes(role)) fail('Only student, teacher and lab assistant records can be pre-authorized.');
  const email = required(req.body.institutionalEmail, 'Institutional email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Enter a valid institutional email.');
  const row = await prisma.authorizedRegistration.create({ data: { universityId: req.user.universityId, registrationId, role, institutionalEmail: email, displayName: req.body.displayName || null } });
  res.status(201).json(row);
}));
app.post('/api/admin/authorized-registrations/import', auth, adminOnly, asyncRoute(async (req, res) => {
  const records = Array.isArray(req.body.records) ? req.body.records : [];
  if (!records.length || records.length > 5000) fail('Provide between 1 and 5,000 CSV records.');
  let imported = 0; const errors = [];
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    try {
      const registrationId = required(r.registrationId, 'Registration ID');
      const role = required(r.role, 'Role').toLowerCase();
      const email = required(r.institutionalEmail, 'Institutional email').toLowerCase();
      if (!allowedRoles.includes(role)) throw new Error('Role must be student, teacher or assistant.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Invalid email.');
      await prisma.authorizedRegistration.create({ data: { universityId: req.user.universityId, registrationId, role, institutionalEmail: email, displayName: r.displayName || null } });
      imported++;
    } catch (e) { errors.push({ row: i + 2, message: e.code === 'P2002' ? 'Duplicate registration ID or email.' : e.message }); }
  }
  res.json({ imported, failed: errors.length, errors });
}));
app.patch('/api/admin/authorized-registrations/:id', auth, adminOnly, asyncRoute(async (req, res) => {
  const row = await prisma.authorizedRegistration.findFirst({ where: { id: req.params.id, universityId: req.user.universityId } });
  if (!row) fail('Registration record not found.', 404);
  const status = required(req.body.status, 'Status').toUpperCase();
  if (!['AVAILABLE', 'DISABLED'].includes(status)) fail('Status must be AVAILABLE or DISABLED.');
  res.json(await prisma.authorizedRegistration.update({ where: { id: row.id }, data: { status } }));
}));
app.get('/api/admin/asset-submissions', auth, adminOnly, asyncRoute(async (req, res) => {
  res.json(await prisma.assetRegistrationSubmission.findMany({ where: { universityId: req.user.universityId, ...(req.query.status ? { status: String(req.query.status).toUpperCase() } : {}) }, orderBy: { createdAt: 'desc' } }));
}));
app.post('/api/admin/asset-submissions/:id/review', auth, adminOnly, asyncRoute(async (req, res) => {
  const submission = await prisma.assetRegistrationSubmission.findFirst({ where: { id: req.params.id, universityId: req.user.universityId } });
  if (!submission) fail('Asset submission not found.', 404);
  if (submission.status !== 'PENDING') fail('This submission has already been reviewed.');
  const decision = required(req.body.decision, 'Decision').toUpperCase();
  const note = req.body.note ? String(req.body.note).trim() : '';
  if (decision === 'APPROVE') {
    await roomExists(req.user.universityId, submission.room);
    if (submission.serial && await prisma.asset.findFirst({ where: { universityId: req.user.universityId, serial: submission.serial } })) fail('Another registered device already uses this manufacturer serial number.');
  }
  if (!['APPROVE', 'REJECT', 'CORRECTION'].includes(decision)) fail('Choose approve, reject or request correction.');
  if (decision !== 'APPROVE' && !note) fail('Provide a reason or correction note.');
  const result = await prisma.$transaction(async tx => {
    let asset = null;
    if (decision === 'APPROVE') {
      asset = await tx.asset.create({ data: {
        universityId: submission.universityId, tag: submission.tag, type: submission.type,
        room: submission.room, seat: submission.seat, info: submission.info,
        serial: submission.serial, manufacturer: submission.manufacturer, model: submission.model,
        approvedBy: req.user.id,
      } });
      await tx.assetHistory.create({ data: { universityId: submission.universityId, tag: submission.tag, by: req.user.name, action: 'Registered and approved', note: `Submitted by ${submission.submittedByName}` } });
    }
    const updated = await tx.assetRegistrationSubmission.update({ where: { id: submission.id }, data: { status: decision === 'APPROVE' ? 'APPROVED' : decision === 'REJECT' ? 'REJECTED' : 'CORRECTION_REQUIRED', reviewNote: note, reviewedBy: req.user.id, reviewedAt: new Date() } });
    await tx.auditLog.create({ data: { universityId: req.user.universityId, actorId: req.user.id, actorName: req.user.name, action: `ASSET_SUBMISSION_${decision}`, entityType: 'ASSET_SUBMISSION', entityId: submission.tag, details: { note } } });
    return { submission: updated, asset };
  });
  res.json(result);
}));
app.get('/api/admin/asset-changes', auth, adminOnly, asyncRoute(async (req, res) => {
  res.json(await prisma.assetChangeRequest.findMany({ where: { universityId: req.user.universityId, status: 'PENDING' }, orderBy: { createdAt: 'desc' } }));
}));
app.get('/api/admin/audit-logs', auth, adminOnly, asyncRoute(async (req, res) => {
  res.json(await prisma.auditLog.findMany({ where: { universityId: req.user.universityId }, orderBy: { createdAt: 'desc' }, take: 200 }));
}));

// API 404 and error handler.
app.use('/api', (req, res) => res.status(404).json({ message: 'API endpoint not found.' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err instanceof multer.MulterError || /Only JPG, PNG and PDF/.test(err.message || '') ? 400 : (err.status || (err.code === 'P2002' ? 409 : 500));
  if (status >= 500) console.error('[LMS API ERROR]', err);
  const message = err.code === 'P2002' ? 'A record with the same ID or email already exists.' : (err.message || 'Unexpected server error.');
  res.status(status).json({ message });
});

// Serve the original HTML/CSS/JS frontend from the same Node.js process.
app.use('/backend', (req, res) => res.status(404).end());
app.use(express.static(FRONTEND_ROOT, { extensions: ['html'], dotfiles: 'ignore' }));
app.get('*', (req, res) => res.sendFile(path.join(FRONTEND_ROOT, 'index.html')));

module.exports = { app, prisma };
