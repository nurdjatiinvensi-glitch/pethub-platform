import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const PASSWORD_KEY_LENGTH = 64;
export const ADMIN_PASSWORD_MIN_LENGTH = 8;

export function getAdminPasswordRequirements(password: string) {
  return {
    minLength: password.length >= ADMIN_PASSWORD_MIN_LENGTH,
    hasNumber: /\d/.test(password),
    hasSpecialCharacter: /[^A-Za-z0-9\s]/.test(password),
  };
}

export function isAdminPasswordValid(password: string) {
  const requirements = getAdminPasswordRequirements(password);
  return Object.values(requirements).every(Boolean);
}

export function hashAdminPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, PASSWORD_KEY_LENGTH).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyAdminPassword(password: string, storedHash: string) {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex || !/^[a-f0-9]{128}$/i.test(expectedHex)) {
    return false;
  }

  const expected = Buffer.from(expectedHex, 'hex');
  const actual = scryptSync(password, salt, PASSWORD_KEY_LENGTH);
  return timingSafeEqual(actual, expected);
}
