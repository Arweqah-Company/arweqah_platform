// Usage: node scripts/build-problem-fixes-log.mjs [--check]
// Writes docs/problem-fixes-log.md from docs/problem-fixes/entries/*.md; with --check it only compares (CI) and fails when the file is out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOG_FILE } from './problem-fix/entry.mjs';
import { buildLog, readEntries } from './problem-fix/log.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const check = process.argv.includes('--check');
const { entries, broken } = readEntries(ROOT);
if (broken.length) {
  console.error(`These entries are not in the format of docs/problem-fixes/TEMPLATE.md: ${broken.join(', ')}`);
  process.exit(1);
}
const next = buildLog(entries);
const path = join(ROOT, LOG_FILE);
let current = null;
try {
  current = readFileSync(path, 'utf8');
} catch {
  current = null;
}
if (check) {
  if (current !== next) {
    console.error(`${LOG_FILE} is out of date: run «npm run docs:fixes» and commit the result (it is generated, never edited by hand).`);
    process.exit(1);
  }
  console.log('problem fixes log is up to date');
} else {
  if (current !== next) writeFileSync(path, next);
  console.log(`${LOG_FILE}: ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}`);
}
