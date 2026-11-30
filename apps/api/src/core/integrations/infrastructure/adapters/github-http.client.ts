import { Injectable } from '@nestjs/common';
import { GithubActionsClient, type GithubAnswer, type GithubTarget } from '../../domain/contracts/github-actions.client';

const API = 'https://api.github.com';
const TIMEOUT_MS = 12_000;
const MAIN = 'main';

/** GitHub's REST API over `fetch`. The address is built from values already checked by the provider's format rules and encoded again here. */
@Injectable()
export class GithubHttpClient extends GithubActionsClient {
  async dispatch(target: GithubTarget, inputs: Record<string, string>): Promise<GithubAnswer> {
    const response = await this.call(target, 'POST', `${this.repo(target)}/actions/workflows/${encodeURIComponent(target.workflowFile)}/dispatches`, { ref: MAIN, inputs });
    return response.status === 204 ? { ok: true, message: null } : this.failure(response);
  }

  async cancelRun(target: GithubTarget, githubRunId: number): Promise<GithubAnswer> {
    const response = await this.call(target, 'POST', `${this.repo(target)}/actions/runs/${Math.trunc(githubRunId)}/cancel`);
    return response.status === 202 || response.status === 409 ? { ok: true, message: null } : this.failure(response);
  }

  async check(target: GithubTarget): Promise<GithubAnswer> {
    const repo = await this.call(target, 'GET', this.repo(target));
    if (repo.status !== 200) return this.failure(repo);
    const file = await this.call(target, 'GET', `${this.repo(target)}/contents/.github/workflows/${encodeURIComponent(target.workflowFile)}?ref=${MAIN}`);
    return file.status === 200 ? { ok: true, message: null } : { ok: false, message: file.status === 404 ? `The workflow file ${target.workflowFile} is not on the ${MAIN} branch yet` : this.failure(file).message };
  }

  private repo(target: GithubTarget): string {
    const [owner = '', name = ''] = target.repository.split('/');
    return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  }

  private async call(target: GithubTarget, method: 'GET' | 'POST', path: string, body?: Record<string, unknown>): Promise<{ status: number; text: string }> {
    try {
      const response = await fetch(`${API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${target.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'platform-client', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: 'error',
      });
      return { status: response.status, text: (await response.text()).slice(0, 500) };
    } catch {
      return { status: 0, text: '' };
    }
  }

  /** GitHub's own `message` is plain text about the request (no secret in it); the token is never echoed. */
  private failure(response: { status: number; text: string }): GithubAnswer {
    if (response.status === 0) return { ok: false, message: 'GitHub did not answer' };
    const reason = this.reason(response.text);
    return { ok: false, message: `GitHub answered ${response.status}${reason ? `: ${reason}` : ''}` };
  }

  private reason(text: string): string {
    try {
      const parsed = JSON.parse(text) as { message?: unknown };
      return typeof parsed.message === 'string' ? parsed.message.slice(0, 200) : '';
    } catch {
      return '';
    }
  }
}
