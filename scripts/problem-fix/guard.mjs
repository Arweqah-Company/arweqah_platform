// The guards of «Solve with Claude» (plan section 3). Pure functions: the workflow gives them what changed, they say whether it may be merged
// on its own. Reasons name paths and rules, never the text of a ticket (the repository and its logs are public).
import { LOG_FILE, ENTRIES_DIR, entryPath, run8Of } from './entry.mjs';

export const MARK_PREFIX = '🤖 عبر workflow «حلّ بـ Claude»';
export const PLACEHOLDER = '#<x>';

/** The mark every added line of a plan, a decision or the README ends with. `pr` is a number, or null while the pull request does not exist yet (`#<x>`). */
export const markFor = ({ ticketNumber, runId, pr }) => `${MARK_PREFIX} — تذكرة #${ticketNumber} · تشغيل ${run8Of(runId)} · PR ${pr ? `#${pr}` : PLACEHOLDER}`;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const markPattern = ({ ticketNumber, runId }) => new RegExp(`${escape(MARK_PREFIX)} — تذكرة #${ticketNumber} · تشغيل ${run8Of(runId)} · PR #(?:<x>|\\d+)`);

/** Replaces the placeholder with the pull request's number in a text (the marks and the header of the entry). */
export const fillPlaceholder = (text, pr) => text.split(PLACEHOLDER).join(`#${pr}`);

// Paths the workflow may never change: its own machinery, dependencies, deployment, the rules and the database's history.
const FORBIDDEN = [
  /^\.github\//,
  /^scripts\//,
  /^CLAUDE\.md$/,
  /^AGENTS\.md$/,
  /^SECURITY\.md$/,
  /^\.claude\//,
  /^\.agents\//,
  /^\.zap\//,
  /^\.npmrc$/,
  /^\.gitignore$/,
  /^\.gitleaks\.toml$/,
  /^\.jscpd\.json$/,
  /^\.env/,
  /^turbo\.json$/,
  /(^|\/)package(-lock)?\.json$/,
  /(^|\/)tsconfig[^/]*\.json$/,
  /^docker[^/]*/,
  /(^|\/)Dockerfile[^/]*$/,
  /^apps\/api\/src\/database\/migrations\//,
];
const CODE_ROOTS = /^(apps|packages|e2e)\//;
const ALLOWED_DOCS = [/^docs\/problem-fixes\//, /^docs\/problem-fixes-log\.md$/, /^docs\/plans\//, /^docs\/decisions\.md$/, /^README\.md$/, /^docs\/user-manual\/sections\//];
/** The documents whose every added line carries the mark (the owner reads them as written by people). */
const MARKED = [/^docs\/plans\//, /^docs\/decisions\.md$/, /^README\.md$/];
const TEST_FILE = /(\.(spec|test)\.tsx?$|\.e2e-spec\.ts$|^e2e\/.*\.spec\.ts$)/;

export const isForbidden = (path) => FORBIDDEN.some((rule) => rule.test(path));
export const isTestFile = (path) => TEST_FILE.test(path);
const isRunDoc = (path) => path.startsWith(`${ENTRIES_DIR}/`) || path === LOG_FILE;

// Strong secrets are refused anywhere; an e-mail address is refused in documents and texts (tests and seeds hold made-up ones).
const SECRET_RULES = [
  { name: 'a GitHub token', test: /\b(ghp_|gho_|ghs_|ghu_|github_pat_)[A-Za-z0-9_]{20,}/ },
  { name: 'an Anthropic key', test: /\bsk-ant-[A-Za-z0-9_-]{10,}/ },
  { name: 'an AWS key', test: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'a private key', test: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'a 64-character hex secret', test: /\b[0-9a-f]{64}\b/i },
  { name: 'a bearer token', test: /\bBearer [A-Za-z0-9._~+/-]{20,}/ },
  { name: 'a JSON web token', test: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\./ },
];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

export function secretFindings(text, { emails = false } = {}) {
  const found = SECRET_RULES.filter((rule) => rule.test.test(text)).map((rule) => rule.name);
  if (emails && EMAIL.test(text)) found.push('an e-mail address');
  return found;
}

/** What of a ticket is the employees' own writing: the title they kept, the note and the replies on the ticket; never the screen details the platform adds (page, browser, failed requests, errors). */
export function sensitiveOf({ title = '', details = '', comments = [], isReport = true }) {
  const lines = String(details).split('\n');
  // Only a problem report carries the screen details the platform adds; in an ordinary ticket the same line is the employee's own typing.
  const cut = isReport ? lines.findIndex((l) => /^(معلومات الشاشة|Screen details):\s*$/.test(l.trim())) : -1;
  const note = (cut < 0 ? lines : lines.slice(0, cut)).filter((l) => !/^(ما كتبه المرسل|What the sender wrote):\s*$/.test(l.trim())).join(' ');
  const generated = /^(بلاغ من صفحة|Report from page) «.*»$/.test(String(title).trim());
  return [generated ? '' : title, note, ...comments.map(String)].filter(Boolean).join(' ');
}

const normalize = (text) => String(text).replace(/\s+/g, ' ').trim().toLowerCase();
const WINDOW = 40;
const MIN_SOURCE = 20;

/** True when a stretch of 40 characters (the whole text, if it is shorter than that but not trivial) of the source appears in the haystack. The whole source is checked (the brief is bounded already), through the haystack's windows, so a long source costs one pass. */
export function copiesSource(source, haystack) {
  const s = normalize(source);
  const h = normalize(haystack);
  if (s.length < MIN_SOURCE || !h) return false;
  if (s.length <= WINDOW) return h.includes(s);
  const windows = new Set();
  for (let i = 0; i + WINDOW <= h.length; i += 1) windows.add(h.slice(i, i + WINDOW));
  for (let i = 0; i + WINDOW <= s.length; i += 1) if (windows.has(s.slice(i, i + WINDOW))) return true;
  return false;
}

/** `git diff --numstat --no-renames` -> [{path, added, deleted, binary}] */
export function parseNumstat(text) {
  return String(text)
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [added, deleted, ...rest] = line.split('\t');
      const binary = added === '-' || deleted === '-';
      return { path: rest.join('\t'), added: binary ? 0 : Number(added), deleted: binary ? 0 : Number(deleted), binary };
    });
}

/** `git diff -U0` -> { path: [added lines] }. A `+++ ` line is a file header only before the first hunk of a file; inside a hunk every `+` line is content. */
export function parseAddedLines(diff) {
  const byPath = {};
  let current = null;
  let inHunk = false;
  for (const line of String(diff).split('\n')) {
    if (line.startsWith('diff --git ')) {
      inHunk = false;
      current = null;
    } else if (!inHunk && line.startsWith('+++ ')) {
      const path = line.slice(4).replace(/^b\//, '');
      current = path === '/dev/null' ? null : path;
      if (current) byPath[current] ??= [];
    } else if (line.startsWith('@@')) inHunk = true;
    else if (inHunk && current && line.startsWith('+')) byPath[current].push(line.slice(1));
  }
  return byPath;
}

function pathReasons(files, kind, run) {
  const reasons = [];
  const entry = entryPath(run);
  for (const { path, binary } of files) {
    if (isForbidden(path)) reasons.push(`The path ${path} may not be changed by the workflow`);
    else if (kind === 'docs' && path !== entry && path !== LOG_FILE) reasons.push(`A documents-only change may carry only the run's entry and the log, not ${path}`);
    else if (!CODE_ROOTS.test(path) && !ALLOWED_DOCS.some((rule) => rule.test(path))) reasons.push(`The path ${path} is outside the places the workflow may change`);
    if (binary) reasons.push(`The file ${path} is binary`);
  }
  return reasons;
}

function sizeReasons(files, limits) {
  const counted = files.filter((f) => !isRunDoc(f.path));
  const lines = counted.reduce((sum, f) => sum + f.added + f.deleted, 0);
  return [...(counted.length > limits.maxFiles ? [`${counted.length} files changed; the limit is ${limits.maxFiles}`] : []), ...(lines > limits.maxLines ? [`${lines} lines changed; the limit is ${limits.maxLines}`] : [])];
}

function fixReasons(files, run) {
  const reasons = [];
  if (!files.some((f) => isTestFile(f.path) && f.added > 0)) reasons.push('A code fix must add or change a test');
  if (!files.some((f) => f.path === entryPath(run) && f.added > 0)) reasons.push(`The entry of the run (${entryPath(run)}) is missing`);
  return reasons;
}

function markReasons(addedLines, run) {
  const pattern = markPattern(run);
  const reasons = [];
  for (const [path, lines] of Object.entries(addedLines)) {
    if (!MARKED.some((rule) => rule.test(path))) continue;
    const bare = lines.filter((l) => l.trim() && !pattern.test(l)).length;
    if (bare) reasons.push(`${bare} added line(s) in ${path} lack the mark «via the Solve-with-Claude workflow»`);
  }
  return reasons;
}

function leakAndSecretReasons({ addedLines, texts, sensitive }) {
  const reasons = [];
  const places = [...Object.entries(addedLines).map(([path, lines]) => ({ label: path, text: lines.join(' '), emails: /\.md$/.test(path) })), ...texts.map((t) => ({ label: t.label, text: t.text, emails: true }))];
  for (const place of places) {
    if (sensitive && copiesSource(sensitive, place.text)) reasons.push(`Text written by the employee appears in ${place.label}`);
    for (const finding of secretFindings(place.text, { emails: place.emails })) reasons.push(`${place.label} contains ${finding}`);
  }
  return reasons;
}

/** The pull request's title and body and the commit message: nothing the employee wrote, no secret, no e-mail address. */
export function checkTexts({ texts, sensitive = '' }) {
  const reasons = leakAndSecretReasons({ addedLines: {}, texts, sensitive });
  return { ok: reasons.length === 0, reasons: [...new Set(reasons)] };
}

/**
 * kind: 'fix' (a code fix against `dev` or `main`) or 'docs' (only the run's entry and the log).
 * files: parseNumstat(); addedLines: parseAddedLines(); limits: { maxFiles, maxLines }; run: { ticketNumber, runId, moment };
 * texts: [{ label, text }] (the pull request's title and body, the commit message); sensitive: sensitiveOf(brief).
 */
export function checkChanges({ kind, files, addedLines = {}, limits, run, texts = [], sensitive = '' }) {
  const reasons = [
    ...(files.length ? [] : ['Nothing changed']),
    ...pathReasons(files, kind, run),
    ...(kind === 'fix' ? [...sizeReasons(files, limits), ...fixReasons(files, run), ...markReasons(addedLines, run)] : []),
    ...leakAndSecretReasons({ addedLines, texts, sensitive }),
  ];
  return { ok: reasons.length === 0, reasons: [...new Set(reasons)] };
}
