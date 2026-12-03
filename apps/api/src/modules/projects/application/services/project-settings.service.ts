import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DEFAULT_INVOICE_ORDER, projectKeyOf, type DeletedItemDto, type DeletedItemKind, type InvoiceSettingsDto, type InvoiceSettingsInput, type ProjectSettingsInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { ProjectFileRepository } from '../../domain/contracts/project-file.repository';
import { ProjectInvoiceSettingsRepository } from '../../domain/contracts/project-invoice-settings.repository';
import { ProjectStakeholderRepository } from '../../domain/contracts/project-stakeholder.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectRestoreConflictError } from '../../domain/errors/project.errors';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';

const KEY = { details: projectKeyOf('psettings', 'plan_last_level'), sections: projectKeyOf('psettings', 'sections'), invoice: projectKeyOf('psettings', 'invoice_path'), deleted: projectKeyOf('psettings', 'tab_deleted'), restore: projectKeyOf('psettings', 'restore') };
const DEFAULT_INVOICE: InvoiceSettingsDto = { stageOrder: DEFAULT_INVOICE_ORDER, effectiveFrom: null, issueDays: 3, certAlertDays: 30 };

/** The project's own settings: the last plan level and the visible sections, the billing path, and the deleted items that can be brought back. Each is decided by the caller's team role in this project. */
@Injectable()
export class ProjectSettingsService {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly invoices: ProjectInvoiceSettingsRepository,
    private readonly stakeholders: ProjectStakeholderRepository,
    private readonly files: ProjectFileRepository,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly events: EventEmitter2,
  ) {}

  /** The last plan level needs `plan_last_level`, the visible sections need `sections`; a change to only one of them is allowed with only that key. */
  async saveSettings(projectId: string, input: ProjectSettingsInput, actorId: string): Promise<void> {
    const project = await this.require(projectId);
    const levelChanged = input.planLastLevel !== project.planLastLevel;
    const sectionsChanged = JSON.stringify([...input.hiddenSections].sort()) !== JSON.stringify([...project.hiddenSections].sort());
    if (levelChanged) await this.access.assertKey(actorId, projectId, KEY.details);
    if (sectionsChanged) await this.access.assertKey(actorId, projectId, KEY.sections);
    if (!levelChanged && !sectionsChanged) return;
    await this.tx.run(async (tx) => {
      await this.projects.setSettings(projectId, { planLastLevel: input.planLastLevel, hiddenSections: input.hiddenSections }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.settingsChanged, params: {} }, tx);
    });
    this.audit(actorId, PROJECT_AUDIT.settingsChanged, projectId, { levelChanged, sectionsChanged });
  }

  async invoice(projectId: string, actorId: string): Promise<InvoiceSettingsDto> {
    await this.require(projectId);
    await this.access.assertKey(actorId, projectId, KEY.invoice);
    return (await this.invoices.find(projectId)) ?? DEFAULT_INVOICE;
  }

  async saveInvoice(projectId: string, input: InvoiceSettingsInput, actorId: string): Promise<InvoiceSettingsDto> {
    await this.require(projectId);
    await this.access.assertKey(actorId, projectId, KEY.invoice);
    await this.tx.run(async (tx) => {
      await this.invoices.save(projectId, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.invoiceChanged, params: {} }, tx);
    });
    this.audit(actorId, PROJECT_AUDIT.invoiceChanged, projectId, {});
    return input;
  }

  async deleted(projectId: string, actorId: string): Promise<DeletedItemDto[]> {
    await this.require(projectId);
    await this.access.assertKey(actorId, projectId, KEY.deleted);
    const [holders, entries] = await Promise.all([this.stakeholders.deleted(projectId), this.files.deleted(projectId)]);
    const by = await this.people.describe([...holders, ...entries].flatMap((r) => (r.deletedBy ? [r.deletedBy] : [])));
    const row = (kind: DeletedItemKind, section: 'stake' | 'files', r: { id: string; name: string; deletedBy: string | null; deletedAt: Date }): DeletedItemDto => ({ kind, id: r.id, name: r.name, section, deletedByNameAr: by.get(r.deletedBy ?? '')?.nameAr ?? null, deletedByNameEn: by.get(r.deletedBy ?? '')?.nameEn ?? null, deletedAt: r.deletedAt.toISOString() });
    return [...holders.map((r) => row('stakeholder', 'stake', r)), ...entries.map((r) => row('file', 'files', r))].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
  }

  async restore(projectId: string, kind: DeletedItemKind, id: string, actorId: string): Promise<void> {
    await this.require(projectId);
    await this.access.assertKey(actorId, projectId, KEY.restore);
    const name = kind === 'stakeholder' ? await this.restoreStakeholder(projectId, id) : await this.restoreFile(projectId, id);
    await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.restored, params: { name } });
    this.audit(actorId, PROJECT_AUDIT.restored, projectId, { kind, id });
  }

  private async restoreStakeholder(projectId: string, id: string): Promise<string> {
    const row = await this.stakeholders.findDeleted(projectId, id);
    if (!row) throw new NotFoundError('DeletedItem', id);
    if (row.email && (await this.stakeholders.emailTaken(projectId, row.email))) throw new ProjectRestoreConflictError();
    await this.tx.run((tx) => this.stakeholders.restore(id, tx));
    return row.name;
  }

  private async restoreFile(projectId: string, id: string): Promise<string> {
    const row = await this.files.findDeleted(projectId, id);
    if (!row) throw new NotFoundError('DeletedItem', id);
    await this.tx.run((tx) => this.files.restore(id, tx));
    return row.name;
  }

  private async require(projectId: string) {
    const project = await this.projects.find(projectId);
    if (!project) throw new NotFoundError('Project', projectId);
    return project;
  }

  private audit(actorId: string, action: string, projectId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'project', entityId: projectId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
