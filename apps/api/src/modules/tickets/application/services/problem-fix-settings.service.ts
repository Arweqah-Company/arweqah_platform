import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { ProblemFixSettingsDto, ProblemFixSettingsInput, ProblemFixTypeOptionDto } from '@arweqah-platform/shared';
import { AppConfig } from '../../../../config/app-config.service';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { OrgDirectoryService } from '../../../org/application/services/org-directory.service';
import { ProblemFixLiveForbiddenError, ProblemFixSettingsInvalidError } from '../../domain/errors/problem-fix.errors';
import { ProblemFixRepository } from '../../domain/contracts/problem-fix.repository';
import { effectiveMode } from '../../domain/rules/problem-fix.rules';
import { TICKET_AUDIT } from '../messages/ticket.messages';

/** The settings of the automatic fixing. The mode saved is the administrator's choice; the mode a run gets is capped by what this server allows. */
@Injectable()
export class ProblemFixSettingsService {
  constructor(
    private readonly repo: ProblemFixRepository,
    private readonly org: OrgDirectoryService,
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

  /** Every ticket type with its desk, for the list the administrator picks from. */
  async typeOptions(): Promise<ProblemFixTypeOptionDto[]> {
    const rows = await this.repo.typeRows();
    const desks = await this.org.describeNodes([...new Set(rows.map((r) => r.deskId))]);
    return rows.map((r) => ({ id: r.id, nameAr: r.nameAr, nameEn: r.nameEn, deskNameAr: desks.get(r.deskId)?.nameAr ?? '', deskNameEn: desks.get(r.deskId)?.nameEn ?? '', isActive: r.isActive }));
  }

  /** `canLive`: whether the person holds `tickets.fix_live`; choosing «dev and live» (a change to it) needs the key, saving other settings does not. */
  async update(input: ProblemFixSettingsInput, actorId: string, canLive: boolean): Promise<ProblemFixSettingsDto> {
    if (input.mode === 'dev_and_live' && !canLive && (await this.repo.settings()).mode !== 'dev_and_live') throw new ProblemFixLiveForbiddenError();
    const known = new Set(await this.repo.existingTypeIds(input.ticketTypeIds));
    if (input.ticketTypeIds.some((id) => !known.has(id))) throw new ProblemFixSettingsInvalidError('One of the ticket types does not exist');
    await this.repo.saveSettings(input, actorId);
    const event: AuditEvent = { actorId, action: TICKET_AUDIT.problemFixSettingsUpdated, entityType: 'problem_fix_settings', entityId: 'problem-fix', changes: input };
    this.events.emit(AUDIT_EVENT, event);
    return this.repo.settings();
  }
}
