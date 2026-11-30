/** Where the workflow lives and the token that may start it. */
export interface GithubTarget {
  /** `owner/name`. */
  repository: string;
  /** A file name in `.github/workflows`. */
  workflowFile: string;
  token: string;
}

export interface GithubAnswer {
  ok: boolean;
  /** Why not, in English, without any secret (shown to the administrator). */
  message: string | null;
}

/** Port to GitHub's Actions: start the fixing workflow, stop a run, and check that the connection is right. Never throws for GitHub's own failure. */
export abstract class GithubActionsClient {
  /** Starts the workflow on the `main` branch with these inputs (GitHub answers 204 and no run number). */
  abstract dispatch(target: GithubTarget, inputs: Record<string, string>): Promise<GithubAnswer>;
  abstract cancelRun(target: GithubTarget, githubRunId: number): Promise<GithubAnswer>;
  /** The repository answers to this token and the workflow file exists on `main`. */
  abstract check(target: GithubTarget): Promise<GithubAnswer>;
}
