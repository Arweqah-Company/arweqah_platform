// The workflow's steps are separate processes; they hand over what they know in .problem-fix/state.json (never committed: it is in .gitignore).
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const DIR = '.problem-fix';
export const file = (root, name) => join(root, DIR, name);

export function loadState(root) {
  const path = file(root, 'state.json');
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}

export function saveState(root, state) {
  mkdirSync(join(root, DIR), { recursive: true });
  writeFileSync(file(root, 'state.json'), `${JSON.stringify(state, null, 2)}\n`);
}

export function readJson(root, name) {
  const path = file(root, name);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

export function writeJson(root, name, value) {
  mkdirSync(join(root, DIR), { recursive: true });
  writeFileSync(file(root, name), `${JSON.stringify(value, null, 2)}\n`);
}

/** A step's outputs for the workflow's `if:` conditions. */
export function setOutputs(env, outputs) {
  if (!env.GITHUB_OUTPUT) return;
  appendFileSync(env.GITHUB_OUTPUT, Object.entries(outputs).map(([k, v]) => `${k}=${v}\n`).join(''));
}
