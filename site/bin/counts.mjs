// What the test app holds, one line each, to compare two runs of a suite: the accounts, then the number of records of
// each collection and a hash of them (a run must leave the data as it found it).
// DATA: the data folder (default ../data, beside bin/).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readAccounts } from './account-file.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(process.env.DATA || path.join(here, '..', 'data'));
for (const a of readAccounts(DATA).slice().sort((x, y) => x.email.localeCompare(y.email))) {
  console.log(`account ${a.email} ${a.role}`);
}
const dbFile = path.join(DATA, 'db.json');
// Before the first start of the app, the data is the seed.
const db = JSON.parse(fs.readFileSync(fs.existsSync(dbFile) ? dbFile : path.join(here, '..', 'seed.json'), 'utf8'));
for (const name of Object.keys(db).sort()) {
  const rows = db[name].slice().sort((x, y) => Number(x.id) - Number(y.id)).map(({ id, ...rest }) => rest);
  const digest = crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 16);
  console.log(`${name} ${rows.length} ${digest}`);
}
