import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { ProblemFixSettingsDto, ProblemFixSettingsInput } from '@arweqah-platform/shared';
import { AppConfig } from '../../../../config/app-config.service';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { ProblemFixRepository } from '../../domain/contracts/problem-fix.repository';
import { effectiveMode } from '../../domain/rules/problem-fix.rules';
import { TICKET_AUDIT } from '../messages/ticket.messages';

/** The settings of the automatic fixing. The mode saved is the administrator's choice; the mode a run gets is capped by what this server allows. */
@Injectable()
export class ProblemFixSettingsService {
  constructor(
    private readonly repo: ProblemFixRepository,
    private readonly config: AppConfig,
    private readonly events: EventEmitter2,
  ) {}

  get(): Promise<ProblemFixSettingsDto> {
    return this.repo.settings();
  }

  /** Whether this server may merge into `main` (production only). */
  get liveAllowed(): boolean {
    return this.config.get('PROBLEM_FIX_LIVE_ALLOWED');
  }

  /** The mode a run begun now gets. */
  runMode(settings: ProblemFixSettingsDto): ProblemFixSettingsDto['mode'] {
    return effectiveMode(settings.mode, this.liveAllowed);
  }

  async update(input: ProblemFixSettingsInput, actorId: string): Promise<ProblemFixSettingsDto> {
    await this.repo.saveSettings(input, actorId);
    const event: AuditEvent = { actorId, action: TICKET_AUDIT.problemFixSettingsUpdated, entityType: 'problem_fix_settings', entityId: 'problem-fix', changes: input };
    this.events.emit(AUDIT_EVENT, event);
    return this.repo.settings();
  }
}
