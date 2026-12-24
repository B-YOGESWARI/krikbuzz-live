import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import * as Users from '../models/userModel.js';
import { AppError, unauthorized } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

const BCRYPT_ROUNDS = env.isTest ? 4 : 10;
// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-password', BCRYPT_ROUNDS);

export function signToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role, name: user.name }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw unauthorized('Invalid or expired token');
  }
}

export async function signup({ email, password, name }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await Users.createUser({ email, passwordHash, name, role: 'fan' }); // role is never client-controlled
  if (!user) throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
  return { token: signToken(user), user: Users.toPublicUser(user) };
}

export async function login({ email, password }) {
  const user = await Users.findByEmail(email);
  const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) throw unauthorized('Incorrect email or password');
  return { token: signToken(user), user: Users.toPublicUser(user) };
}

/** Create/promote the bootstrap admin from ADMIN_EMAIL / ADMIN_PASSWORD. */
export async function ensureAdmin(email = env.adminEmail, password = env.adminPassword, name = env.adminName) {
  if (!email || !password) {
    logger.warn('ADMIN_EMAIL/ADMIN_PASSWORD not set: no admin account bootstrapped');
    return null;
  }
  const existing = await Users.findByEmail(email);
  if (existing) {
    if (existing.role !== 'admin') await Users.setRole(existing.id, 'admin');
    return existing.id;
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await Users.createUser({ email: email.toLowerCase(), passwordHash, name, role: 'admin' });
  logger.info('admin account created', { email });
  return user?.id ?? null;
}
