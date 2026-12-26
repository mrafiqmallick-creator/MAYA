import type { AuthUserRecord, UserAccount } from '../types';
import { isValidEmail, normalizeEmail } from '../config/billing';
import { sha256Hex } from './billing';

export const SECURITY_QUESTIONS = [
  'What is the name of your first school?',
  'What is your favorite city?',
  'What was the name of your first pet or childhood nickname?',
  'What is your mother’s middle name or favorite dish?',
] as const;

function makeSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(12);
    crypto.getRandomValues(buf);
    return Array.from(buf)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

async function hashWithSalt(salt: string, secret: string): Promise<string> {
  return sha256Hex(`${salt}:${secret}`);
}

export async function registerUser(
  users: AuthUserRecord[],
  input: {
    name: string;
    email: string;
    password: string;
    securityQuestion: string;
    securityAnswer: string;
  },
): Promise<{ ok: true; record: AuthUserRecord; account: UserAccount } | { ok: false; error: string }> {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const password = input.password;
  const answer = input.securityAnswer.trim().toLowerCase();

  if (!name || name.length < 2) {
    return { ok: false, error: 'Please enter your full name (at least 2 characters).' };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters long.' };
  }
  if (!answer || answer.length < 2) {
    return { ok: false, error: 'Please provide a security answer for password recovery.' };
  }
  if (users.some((u) => normalizeEmail(u.email) === email)) {
    return { ok: false, error: 'An account with this email already exists. Please sign in.' };
  }

  const salt = makeSalt();
  const passwordHash = await hashWithSalt(salt, password);
  const securityAnswerHash = await hashWithSalt(salt, answer);

  const record: AuthUserRecord = {
    email,
    name,
    salt,
    passwordHash,
    securityQuestion: input.securityQuestion || SECURITY_QUESTIONS[0],
    securityAnswerHash,
    createdAt: Date.now(),
  };

  return {
    ok: true,
    record,
    account: { email, name, signedInAt: Date.now() },
  };
}

export async function loginUser(
  users: AuthUserRecord[],
  input: { email: string; password: string },
): Promise<{ ok: true; account: UserAccount } | { ok: false; error: string }> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!input.password) {
    return { ok: false, error: 'Please enter your password.' };
  }

  const user = users.find((u) => normalizeEmail(u.email) === email);
  if (!user) {
    return { ok: false, error: 'No account found for this email. Please register first.' };
  }

  const hash = await hashWithSalt(user.salt, input.password);
  if (hash !== user.passwordHash) {
    return { ok: false, error: 'Incorrect password. Use Forgot Password if needed.' };
  }

  return {
    ok: true,
    account: { email: user.email, name: user.name, signedInAt: Date.now() },
  };
}

export function findUserByEmail(
  users: AuthUserRecord[],
  email: string,
): AuthUserRecord | null {
  const clean = normalizeEmail(email);
  return users.find((u) => normalizeEmail(u.email) === clean) ?? null;
}

export async function resetPasswordWithAnswer(
  users: AuthUserRecord[],
  input: { email: string; securityAnswer: string; newPassword: string },
): Promise<{ ok: true; updatedUser: AuthUserRecord } | { ok: false; error: string }> {
  const email = normalizeEmail(input.email);
  const user = users.find((u) => normalizeEmail(u.email) === email);
  if (!user) {
    return { ok: false, error: 'No account found with this email.' };
  }
  if (input.newPassword.length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters.' };
  }
  const ansHash = await hashWithSalt(user.salt, input.securityAnswer.trim().toLowerCase());
  if (ansHash !== user.securityAnswerHash) {
    return { ok: false, error: 'Security answer does not match our record.' };
  }

  const newSalt = makeSalt();
  const newPasswordHash = await hashWithSalt(newSalt, input.newPassword);
  const newSecurityAnswerHash = await hashWithSalt(newSalt, input.securityAnswer.trim().toLowerCase());

  return {
    ok: true,
    updatedUser: {
      ...user,
      salt: newSalt,
      passwordHash: newPasswordHash,
      securityAnswerHash: newSecurityAnswerHash,
    },
  };
}

export async function changePasswordForUser(
  users: AuthUserRecord[],
  input: { email: string; currentPassword: string; newPassword: string },
): Promise<{ ok: true; updatedUser: AuthUserRecord } | { ok: false; error: string }> {
  const email = normalizeEmail(input.email);
  const user = users.find((u) => normalizeEmail(u.email) === email);
  if (!user) {
    return { ok: false, error: 'Account record not found.' };
  }
  const curHash = await hashWithSalt(user.salt, input.currentPassword);
  if (curHash !== user.passwordHash) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  if (input.newPassword.length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters.' };
  }
  const newSalt = makeSalt();
  const newPasswordHash = await hashWithSalt(newSalt, input.newPassword);
  return {
    ok: true,
    updatedUser: { ...user, salt: newSalt, passwordHash: newPasswordHash },
  };
}
