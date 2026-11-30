import { Injectable } from '@nestjs/common';
import type { ProviderValues } from '@arweqah-platform/shared';
import { GithubActionsClient, type GithubAnswer, type GithubTarget } from '../../domain/contracts/github-actions.client';
import { ActiveProviders } from './active-providers.service';

/** What other modules ask of GitHub: is the connection on, start the fixing workflow, stop a run. The data comes from the active `github` provider. */
@Injectable()
export class GithubService {
  constructor(
    private readonly active: ActiveProviders,
    private readonly client: GithubActionsClient,
  ) {}

  async isReady(): Promise<boolean> {
    return (await this.active.of('github')) !== null;
  }

  /** The shared secret the workflow proves itself with; null while the connection is off. */
  async callbackSecret(): Promise<string | null> {
    const values = (await this.active.of('github'))?.values;
    return values ? String(values.callbackSecret) : null;
  }

  async dispatch(inputs: Record<string, string>): Promise<GithubAnswer> {
    const target = await this.target();
    return target ? this.client.dispatch(target, inputs) : { ok: false, message: 'The GitHub connection is not switched on' };
  }

  async cancelRun(githubRunId: number): Promise<GithubAnswer> {
    const target = await this.target();
    return target ? this.client.cancelRun(target, githubRunId) : { ok: false, message: 'The GitHub connection is not switched on' };
  }

  private async target(): Promise<GithubTarget | null> {
    const values = (await this.active.of('github'))?.values;
    return values ? toTarget(values) : null;
  }
}

export function toTarget(values: ProviderValues): GithubTarget {
  return { repository: String(values.repository).trim(), workflowFile: String(values.workflowFile).trim(), token: String(values.token) };
}
