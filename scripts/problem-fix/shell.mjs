// `git` and `gh` for the workflow. Tokens come from the environment, are never put in an error message, and are hidden from any text this module returns.
import { spawnSync } from 'node:child_process';

export class ShellError extends Error {
  constructor(message, status = 1) {
    super(message);
    this.name = 'ShellError';
    this.status = status;
  }
}

const SECRET_NAMES = ['GH_TOKEN', 'GH_READ_TOKEN', 'PROBLEM_FIX_CALLBACK_SECRET', 'ANTHROPIC_API_KEY'];

/** The word that names a command in an error: the first argument that is not an option or the value of `-c`. */
export function labelOf(args) {
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '-c') i += 1;
    else if (!args[i].startsWith('-')) return args[i];
  }
  return '';
}

export function createShell({ env = process.env, cwd = process.cwd(), spawn = spawnSync } = {}) {
  const hidden = () => [...SECRET_NAMES.map((n) => env[n]), env.GH_TOKEN ? Buffer.from(`x-access-token:${env.GH_TOKEN}`).toString('base64') : ''].filter(Boolean);
  const redact = (text) => hidden().reduce((t, s) => String(t).split(s).join('***'), String(text ?? ''));

  /** Runs a command; throws a ShellError (without the arguments) unless `allowFail`. */
  function run(cmd, args, { allowFail = false, input, token, timeout = 15 * 60_000 } = {}) {
    const result = spawn(cmd, args, { cwd, env: { ...env, ...(token ? { GH_TOKEN: token } : {}) }, input, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 });
    const out = { status: result.status ?? 1, stdout: redact(result.stdout), stderr: redact(result.stderr) };
    if (out.status !== 0 && !allowFail) throw new ShellError(`${cmd} ${labelOf(args)} failed (${out.status}): ${out.stderr.trim().slice(0, 300)}`, out.status);
    return out;
  }

  const write = env.GH_TOKEN;
  const read = env.GH_READ_TOKEN || env.GH_TOKEN;
  const authHeader = () => `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${write}`).toString('base64')}`;

  return {
    run,
    redact,
    /** A local git command. */
    git: (args, opts) => run('git', args, opts),
    /** A git command that talks to GitHub (fetch, push): the token travels as a one-off header, never stored in the repository's configuration. */
    net: (args, opts) => run('git', ['-c', `http.https://github.com/.extraheader=${authHeader()}`, ...args], opts),
    /** `gh` with the token that may write (pull requests, merges). */
    gh: (args, opts) => run('gh', args, { token: write, ...opts }),
    /** `gh` with the workflow's own read-only token (checks, runs, review threads). */
    ghRead: (args, opts) => run('gh', args, { token: read, ...opts }),
  };
}
