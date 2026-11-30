import type { ProblemFixMode, ProblemFixRunDto, ProblemFixStatus } from '@arweqah-platform/shared';

/** The steps of a run in the order they happen; a run of a mode shows only the steps that mode reaches, then «done». */
export type FixStep = 'dispatched' | 'fixing' | 'dev_pr_open' | 'dev_merged' | 'live_pr_open' | 'live_merged' | 'completed';

const BY_MODE: Record<ProblemFixMode, FixStep[]> = {
  dry_run: ['dispatched', 'fixing', 'dev_pr_open', 'completed'],
  dev_only: ['dispatched', 'fixing', 'dev_pr_open', 'dev_merged', 'completed'],
  dev_and_live: ['dispatched', 'fixing', 'dev_pr_open', 'dev_merged', 'live_pr_open', 'live_merged', 'completed'],
};

export const stepsOf = (mode: ProblemFixMode): FixStep[] => BY_MODE[mode];

const ACTIVE: ProblemFixStatus[] = ['queued', 'dispatched', 'fixing', 'dev_pr_open', 'dev_merged', 'live_pr_open', 'live_merged'];
const DONE: ProblemFixStatus[] = ['completed', 'completed_with_warning'];

export const isActive = (status: ProblemFixStatus): boolean => ACTIVE.includes(status);

/** How far a run got, as a step: its own status while it works, the end when it finished, and (for a run that stopped) the last thing it left behind (a pull request). */
export function reachedStep(run: ProblemFixRunDto): FixStep {
  if (DONE.includes(run.status)) return 'completed';
  if (run.status === 'queued') return 'dispatched';
  if (isActive(run.status)) return run.status as FixStep;
  if (run.livePrNumber) return 'live_pr_open';
  if (run.devPrNumber) return 'dev_pr_open';
  return run.outcome ? 'fixing' : 'dispatched';
}

export type StepState = 'done' | 'current' | 'upcoming' | 'stopped';

/** The state of each step of the run's mode: before the reached one done; the reached one current (still working), done (the run is over well) or stopped (it ended badly there). */
export function stepStates(run: ProblemFixRunDto): { step: FixStep; state: StepState }[] {
  const steps = stepsOf(run.mode);
  const found = steps.indexOf(reachedStep(run));
  const reached = found >= 0 ? found : steps.length - 1;
  const over = !isActive(run.status);
  const good = DONE.includes(run.status);
  return steps.map((step, i) => {
    if (i < reached || (i === reached && good)) return { step, state: 'done' };
    if (i === reached) return { step, state: over ? 'stopped' : 'current' };
    return { step, state: 'upcoming' };
  });
}

const BEFORE_DEV_MERGE: ProblemFixStatus[] = ['queued', 'dispatched', 'fixing', 'dev_pr_open'];

/** The repository's address (`https://github.com/owner/repo`) as the pull request's address shows it; nothing for another host. */
function repositoryOf(pullRequestUrl: string): string | null {
  try {
    const url = new URL(pullRequestUrl);
    const [owner, repo] = url.pathname.split('/').filter(Boolean);
    return url.hostname === 'github.com' && owner && repo ? `${url.origin}/${owner}/${repo}` : null;
  } catch {
    return null;
  }
}

/** The path of the run's entry as a GitHub address, only when it can be known: the pull request's address gives the repository, and the entry is on `dev` once that merge happened. */
export function logEntryUrl(run: ProblemFixRunDto): string | null {
  if (!run.logEntry || !run.devPrUrl || run.mode === 'dry_run' || BEFORE_DEV_MERGE.includes(run.status)) return null;
  const repository = repositoryOf(run.devPrUrl);
  return repository ? `${repository}/blob/dev/${run.logEntry}` : null;
}
