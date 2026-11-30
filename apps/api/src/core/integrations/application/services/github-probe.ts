import { Injectable, OnModuleInit } from '@nestjs/common';
import type { ProviderKey, ProviderValues, TestProviderInput, TestResultDto } from '@arweqah-platform/shared';
import { GithubActionsClient } from '../../domain/contracts/github-actions.client';
import { ProviderProbe } from '../../domain/contracts/provider-probe';
import { ProbeRegistry } from './probe-registry';
import { toTarget } from './github.service';

/** Trying the GitHub connection asks GitHub for the repository and for the workflow file on `main` with the data in the form; nothing is started. */
@Injectable()
export class GithubProbe extends ProviderProbe implements OnModuleInit {
  readonly kind = 'github' as const;

  constructor(
    private readonly client: GithubActionsClient,
    private readonly registry: ProbeRegistry,
  ) {
    super();
  }

  onModuleInit(): void {
    this.registry.register(this);
  }

  async run(_providerKey: ProviderKey, values: ProviderValues, _input: TestProviderInput): Promise<TestResultDto> {
    const answer = await this.client.check(toTarget(values));
    return answer.ok ? { ok: true, message: null, text: String(values.repository) } : { ok: false, message: answer.message, text: null };
  }
}
