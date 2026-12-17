import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { AuditRecord, UserProfile } from '../src/types/audit';

interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
  recoveryCodeHash?: string;
  recoveryCodeExpiresAt?: string;
}

interface StoredSession {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  audits: AuditRecord[];
}

const DATA_ROOT = path.resolve(process.cwd(), '.data');
const DB_FILE = path.resolve(DATA_ROOT, 'db.json');
const UPLOADS_ROOT = path.resolve(DATA_ROOT, 'uploads');

function ensureStorageDirs() {
  if (!fs.existsSync(DATA_ROOT)) {
    fs.mkdirSync(DATA_ROOT, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_ROOT)) {
    fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial: DatabaseSchema = { users: [], sessions: [], audits: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
  }
}

function readDb(): DatabaseSchema {
  ensureStorageDirs();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      audits: Array.isArray(parsed.audits) ? parsed.audits : [],
    };
  } catch {
    return { users: [], sessions: [], audits: [] };
  }
}

function writeDb(db: DatabaseSchema) {
  ensureStorageDirs();
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function sanitizeUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    city: user.city,
    insurerName: user.insurerName,
    policyType: user.policyType,
    consentDataProcessing: user.consentDataProcessing,
    consentAiTraining: user.consentAiTraining,
    createdAt: user.createdAt,
  };
}

export function registerUser(params: {
  name: string;
  email: string;
  password: string;
  consentDataProcessing: boolean;
}): { user: UserProfile; token: string } {
  const db = readDb();
  const normalizedEmail = params.email.trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const { hash, salt } = hashPassword(params.password);
  const newUser: StoredUser = {
    id: `usr_${crypto.randomUUID()}`,
    name: params.name.trim(),
    email: normalizedEmail,
    consentDataProcessing: Boolean(params.consentDataProcessing),
    consentAiTraining: false,
    createdAt: new Date().toISOString(),
    passwordHash: hash,
    passwordSalt: salt,
  };

  db.users.push(newUser);
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.sessions.push({
    token,
    userId: newUser.id,
    createdAt: new Date().toISOString(),
    expiresAt,
  });

  writeDb(db);
  return { user: sanitizeUser(newUser), token };
}

export function loginUser(email: string, password: string): { user: UserProfile; token: string } {
  const db = readDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    throw new Error('Invalid email or password.');
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > Date.now());
  db.sessions.push({
    token,
    userId: user.id,
    createdAt: new Date().toISOString(),
    expiresAt,
  });

  writeDb(db);
  return { user: sanitizeUser(user), token };
}

export function getUserByToken(token: string): UserProfile | null {
  const db = readDb();
  const session = db.sessions.find((s) => s.token === token);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    db.sessions = db.sessions.filter((s) => s.token !== token);
    writeDb(db);
    return null;
  }
  const user = db.users.find((u) => u.id === session.userId);
  return user ? sanitizeUser(user) : null;
}

export function logoutSession(token: string): void {
  const db = readDb();
  db.sessions = db.sessions.filter((s) => s.token !== token);
  writeDb(db);
}

export function requestPasswordReset(email: string): { issued: boolean; verificationCode?: string } {
  const db = readDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user) {
    return { issued: false };
  }
  const code = String(crypto.randomInt(100000, 999999));
  user.recoveryCodeHash = crypto.createHash('sha256').update(code).digest('hex');
  user.recoveryCodeExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  writeDb(db);
  // In an environment without SMTP, return the verification code to display in the secure reset verification step
  return { issued: true, verificationCode: code };
}

export function completePasswordReset(email: string, code: string, newPassword: string): void {
  const db = readDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user || !user.recoveryCodeHash || !user.recoveryCodeExpiresAt) {
    throw new Error('No active password reset request found for this email.');
  }
  if (new Date(user.recoveryCodeExpiresAt).getTime() <= Date.now()) {
    throw new Error('Reset code has expired. Please request a new code.');
  }
  const submittedHash = crypto.createHash('sha256').update(code.trim()).digest('hex');
  if (submittedHash !== user.recoveryCodeHash) {
    throw new Error('Invalid verification code.');
  }
  const { hash, salt } = hashPassword(newPassword);
  user.passwordHash = hash;
  user.passwordSalt = salt;
  delete user.recoveryCodeHash;
  delete user.recoveryCodeExpiresAt;
  // Invalidate all prior sessions on password reset
  db.sessions = db.sessions.filter((s) => s.userId !== user.id);
  writeDb(db);
}

export function updateUserProfile(
  userId: string,
  updates: Partial<Pick<UserProfile, 'name' | 'phone' | 'city' | 'insurerName' | 'policyType' | 'consentDataProcessing' | 'consentAiTraining'>>
): UserProfile {
  const db = readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error('User not found.');
  if (typeof updates.name === 'string' && updates.name.trim()) user.name = updates.name.trim();
  if (typeof updates.phone === 'string') user.phone = updates.phone.trim();
  if (typeof updates.city === 'string') user.city = updates.city.trim();
  if (typeof updates.insurerName === 'string') user.insurerName = updates.insurerName.trim();
  if (typeof updates.policyType === 'string') user.policyType = updates.policyType.trim();
  if (typeof updates.consentDataProcessing === 'boolean') {
    user.consentDataProcessing = updates.consentDataProcessing;
  }
  if (typeof updates.consentAiTraining === 'boolean') {
    user.consentAiTraining = updates.consentAiTraining;
  }
  writeDb(db);
  return sanitizeUser(user);
}

export function listUserAudits(userId: string): AuditRecord[] {
  const db = readDb();
  return db.audits
    .filter((a) => a.userId === userId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getUserAudit(userId: string, auditId: string): AuditRecord | null {
  const db = readDb();
  const audit = db.audits.find((a) => a.id === auditId && a.userId === userId);
  return audit ?? null;
}

export function saveUserAudit(audit: AuditRecord): AuditRecord {
  const db = readDb();
  const idx = db.audits.findIndex((a) => a.id === audit.id && a.userId === audit.userId);
  if (idx >= 0) {
    db.audits[idx] = audit;
  } else {
    db.audits.push(audit);
  }
  writeDb(db);
  return audit;
}

export function resolveSafeUserUploadPath(userId: string, fileName: string): string {
  ensureStorageDirs();
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeFile = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const userDir = path.resolve(UPLOADS_ROOT, safeUserId);
  if (!userDir.startsWith(UPLOADS_ROOT + path.sep)) {
    throw new Error('Invalid user upload directory.');
  }
  if (!fs.existsSync(userDir)) {
    fs.mkdirSync(userDir, { recursive: true });
  }
  const resolvedPath = path.resolve(userDir, safeFile);
  if (!resolvedPath.startsWith(userDir + path.sep)) {
    throw new Error('Path traversal attempt blocked.');
  }
  return resolvedPath;
}

export function deleteUserAudit(userId: string, auditId: string): boolean {
  const db = readDb();
  const audit = db.audits.find((a) => a.id === auditId && a.userId === userId);
  if (!audit) return false;
  for (const doc of audit.documents) {
    if (doc.storageFileName) {
      try {
        const filePath = resolveSafeUserUploadPath(userId, doc.storageFileName);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {
        // Ignore missing file cleanup error
      }
    }
  }
  db.audits = db.audits.filter((a) => !(a.id === auditId && a.userId === userId));
  writeDb(db);
  return true;
}

export function deleteAllUserData(userId: string): void {
  const db = readDb();
  const userAudits = db.audits.filter((a) => a.userId === userId);
  for (const audit of userAudits) {
    for (const doc of audit.documents) {
      if (doc.storageFileName) {
        try {
          const filePath = resolveSafeUserUploadPath(userId, doc.storageFileName);
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        } catch {
          // ignore
        }
      }
    }
  }
  db.audits = db.audits.filter((a) => a.userId !== userId);
  writeDb(db);
}
