// Writes or removes the accounts of the test app.
//
//   node bin/accounts.mjs add <file>          the file (only its owner may read it) holds
//                                             {"password": "...", "accounts": [{"email", "fullName", "role"}, ...]};
//                                             it is deleted once read
//   node bin/accounts.mjs remove <email>...   removes those accounts
//   node bin/accounts.mjs list                prints the email and role of each account
//
// DATA: the data folder (default ../data, beside bin/).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAccounts, writeAccounts, hash } from './account-file.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(process.env.DATA || path.join(here, '..', 'data'));
const [command, ...args] = process.argv.slice(2);

if (command === 'add') {
  const file = args[0];
  if (!file) throw new Error('Give the file of the accounts: node bin/accounts.mjs add <file>');
  const given = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.rmSync(file, { force: true });
  const accounts = readAccounts(DATA).filter((a) => !given.accounts.some((g) => g.email.toLowerCase() === a.email.toLowerCase()));
  for (const a of given.accounts) {
    accounts.push({ email: a.email, fullName: a.fullName, role: a.role, hash: hash(a.password || given.password) });
  }
  writeAccounts(DATA, accounts);
  console.log(`Accounts written: ${given.accounts.map((a) => a.email).join(', ')}`);
} else if (command === 'remove') {
  const gone = args.map((e) => e.toLowerCase());
  const accounts = readAccounts(DATA);
  writeAccounts(DATA, accounts.filter((a) => !gone.includes(a.email.toLowerCase())));
  console.log(`Accounts removed: ${args.join(', ') || 'none'}`);
} else if (command === 'list') {
  for (const a of readAccounts(DATA)) console.log(`${a.email} ${a.role}`);
} else {
  console.error('Usage: node bin/accounts.mjs add <file> | remove <email>... | list');
  process.exit(2);
}
