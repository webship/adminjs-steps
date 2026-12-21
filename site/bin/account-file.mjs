// The accounts of the test app: DATA/accounts.json holds each account's email, full name, role and a scrypt hash of
// its password, never the password itself.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function accountsFile(dataDir) {
  return path.join(dataDir, 'accounts.json');
}

export function readAccounts(dataDir) {
  try {
    return JSON.parse(fs.readFileSync(accountsFile(dataDir), 'utf8'));
  } catch {
    return [];
  }
}

export function writeAccounts(dataDir, accounts) {
  fs.mkdirSync(dataDir, { recursive: true });
  const file = accountsFile(dataDir);
  fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(accounts, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(`${file}.tmp`, file);
}

export function hash(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt:${salt}:${crypto.scryptSync(String(password), salt, 32).toString('hex')}`;
}

export function verify(password, stored) {
  const [kind, salt, want] = String(stored || '').split(':');
  if (kind !== 'scrypt' || !salt || !want) return false;
  const have = crypto.scryptSync(String(password || ''), salt, 32);
  const wanted = Buffer.from(want, 'hex');
  return have.length === wanted.length && crypto.timingSafeEqual(have, wanted);
}
