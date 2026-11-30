import { GithubActionsClient, type GithubAnswer, type GithubTarget } from '../../src/core/integrations/domain/contracts/github-actions.client';

/** GitHub stand-in: remembers what was asked of it; a token «bad» is refused, and `failNext` makes the next dispatch fail. */
export class FakeGithubActionsClient extends GithubActionsClient {
  readonly dispatched: { target: GithubTarget; inputs: Record<string, string> }[] = [];
  readonly cancelled: number[] = [];
  failNext = false;

  async dispatch(target: GithubTarget, inputs: Record<string, string>): Promise<GithubAnswer> {
    if (this.failNext) {
      this.failNext = false;
      return { ok: false, message: 'GitHub answered 500' };
    }
    this.dispatched.push({ target, inputs });
    return { ok: true, message: null };
  }

  async cancelRun(_target: GithubTarget, githubRunId: number): Promise<GithubAnswer> {
    this.cancelled.push(githubRunId);
    return { ok: true, message: null };
  }

  async check(target: GithubTarget): Promise<GithubAnswer> {
    return target.token === 'bad' ? { ok: false, message: 'GitHub answered 401: Bad credentials' } : { ok: true, message: null };
  }
}
