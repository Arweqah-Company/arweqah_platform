import { Injectable } from '@nestjs/common';
import { addDays, MIN_REPORT_SUMMARY, projectKeyOf, type ReportCreateInput, type ReportDetailDto, type ReportDraftInput, type ReportSettingsDto, type ReportsDto } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { ProjectReportRepository } from '../../domain/contracts/project-report.repository';
import { ProjectReportCorrectionOpenError, ProjectReportIssuedError, ProjectReportNotIssuedError, ProjectReportSummaryError } from '../../domain/errors/project.errors';
import type { ReportView } from '../../domain/types/project-report.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { toOwnerDetail, toReportDetail, toReportRow } from '../transformers/project-report.transformer';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectReportFiguresService } from './project-report-figures.service';

const key = (action: string) => projectKeyOf('reports', action);
const VIEW = key('view');

/** The reports tab of a project: periodic status reports, draft then issued. Every method starts with `ProjectAccessService.guard`. */
@Injectable()
export class ProjectReportsService {
  constructor(
    private readonly repo: ProjectReportRepository,
    private readonly figures: ProjectReportFiguresService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
  ) {}

  async list(projectId: string, actorId: string): Promise<ReportsDto> {
    await this.access.guard(projectId, actorId, VIEW);
    const all = await this.repo.list(projectId);
    const numberOf = new Map(all.map((r) => [r.id, r.number]));
    const last = all.find((r) => r.state === 'issued') ?? all[0];
    return { rows: all.map((r) => toReportRow(r, r.correctsReportId ? (numberOf.get(r.correctsReportId) ?? null) : null)), next: { number: (all[0]?.number ?? 0) + 1, periodFrom: last ? addDays(last.periodTo, 1) : todayInRiyadh() } };
  }

  /** One report. The internal copy needs `view_internal`, the owner party's copy `view_owner`; the owner party's copy is built here, never trimmed by the screen. */
  async get(projectId: string, id: string, version: 'internal' | 'owner', actorId: string): Promise<ReportDetailDto> {
    await this.access.guard(projectId, actorId, VIEW);
    await this.access.assertKey(actorId, projectId, key(version === 'owner' ? 'view_owner' : 'view_internal'));
    return this.detail(projectId, await this.require(projectId, id), version);
  }

  async create(projectId: string, input: ReportCreateInput, actorId: string): Promise<ReportDetailDto> {
    await this.access.guard(projectId, actorId, key('create'));
    const figures = await this.figures.of(projectId, (await this.repo.settings(projectId)).thresholds);
    const id = await this.make(projectId, { ...input, declaredStatus: figures.computedStatus, summary: '', sharedWithOwner: false, sections: { on: [], comments: {}, extra: [] } }, actorId);
    return this.detail(projectId, await this.require(projectId, id), 'internal');
  }

  async saveDraft(projectId: string, id: string, input: ReportDraftInput, actorId: string): Promise<ReportDetailDto> {
    await this.access.guard(projectId, actorId, key('edit'));
    const report = await this.requireDraft(projectId, id);
    if (input.declaredStatus !== report.declaredStatus) await this.access.assertKey(actorId, projectId, key('set_status'));
    if (input.sharedWithOwner !== report.sharedWithOwner) await this.access.assertKey(actorId, projectId, key('share'));
    await this.tx.run(async (tx) => {
      await this.repo.update(id, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.reportChanged, params: { number: String(report.number) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.reportChanged, projectId, { reportId: id });
    return this.detail(projectId, await this.require(projectId, id), 'internal');
  }

  async remove(projectId: string, id: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, key('delete'));
    const report = await this.requireDraft(projectId, id);
    await this.tx.run(async (tx) => {
      await this.repo.remove(id, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.reportDeleted, params: { number: String(report.number) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.reportDeleted, projectId, { reportId: id });
  }

  /** Issues a draft: needs the summary, freezes the figures it shows now. */
  async issue(projectId: string, id: string, actorId: string): Promise<ReportDetailDto> {
    await this.access.guard(projectId, actorId, key('issue'));
    const report = await this.requireDraft(projectId, id);
    if (report.summary.trim().length < MIN_REPORT_SUMMARY) throw new ProjectReportSummaryError();
    const figures = await this.figures.of(projectId, (await this.repo.settings(projectId)).thresholds);
    await this.tx.run(async (tx) => {
      await this.repo.update(id, { state: 'issued', snapshot: figures, issuedAt: new Date(), issuedBy: actorId }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.reportIssued, params: { number: String(report.number) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.reportIssued, projectId, { reportId: id, number: report.number });
    return this.detail(projectId, await this.require(projectId, id), 'internal');
  }

  /** A corrected report: a new draft with the same period and text, pointing at the issued one. */
  async correct(projectId: string, id: string, actorId: string): Promise<ReportDetailDto> {
    await this.access.guard(projectId, actorId, key('create'));
    const original = await this.require(projectId, id);
    if (original.state !== 'issued') throw new ProjectReportNotIssuedError();
    if ((await this.repo.list(projectId)).some((r) => r.correctsReportId === id && r.state === 'draft')) throw new ProjectReportCorrectionOpenError();
    const { periodFrom, periodTo, declaredStatus, summary, sections } = original;
    const created = await this.make(projectId, { periodFrom, periodTo, declaredStatus, summary, sections, sharedWithOwner: false, correctsReportId: id }, actorId);
    return this.detail(projectId, await this.require(projectId, created), 'internal');
  }

  /** Shows an issued report to the owner party in its portal, or withdraws it. */
  async setShared(projectId: string, id: string, shared: boolean, actorId: string): Promise<ReportDetailDto> {
    await this.access.guard(projectId, actorId, key('share'));
    const report = await this.require(projectId, id);
    if (report.state !== 'issued') throw new ProjectReportNotIssuedError();
    await this.tx.run(async (tx) => {
      await this.repo.update(id, { sharedWithOwner: shared }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.reportShared, params: { number: String(report.number), shared: shared ? '1' : '0' } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.reportShared, projectId, { reportId: id, shared });
    return this.detail(projectId, await this.require(projectId, id), 'internal');
  }

  /** The issued reports shared with the owner party, newest first, as its copy. Built from the frozen figures; the portal's guard decides who may ask, and its section switch whether. */
  async ownerCopies(projectId: string): Promise<ReportDetailDto[]> {
    const [all, settings] = await Promise.all([this.repo.list(projectId), this.repo.settings(projectId)]);
    const numberOf = new Map(all.map((r) => [r.id, r.number]));
    return all.flatMap((r) => (r.state === 'issued' && r.sharedWithOwner && r.snapshot ? [toOwnerDetail(toReportDetail(r, r.correctsReportId ? (numberOf.get(r.correctsReportId) ?? null) : null, r.snapshot), settings)] : []));
  }

  async settings(projectId: string, actorId: string): Promise<ReportSettingsDto> {
    await this.access.guard(projectId, actorId, VIEW);
    return this.repo.settings(projectId);
  }

  async saveSettings(projectId: string, input: ReportSettingsDto, actorId: string): Promise<ReportSettingsDto> {
    await this.access.guard(projectId, actorId, key('settings'));
    await this.tx.run(async (tx) => {
      await this.repo.saveSettings(projectId, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.reportSettings, params: {} }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.reportSettings, projectId, { frequency: input.frequency });
    return this.repo.settings(projectId);
  }

  private async make(projectId: string, write: Omit<Parameters<ProjectReportRepository['insert']>[1], 'createdBy'>, actorId: string): Promise<string> {
    const id = await this.tx.run(async (tx) => {
      const created = await this.repo.insert(projectId, { ...write, createdBy: actorId }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.reportCreated, params: { period: `${write.periodFrom} → ${write.periodTo}` } }, tx);
      return created;
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.reportCreated, projectId, { reportId: id });
    return id;
  }

  private async require(projectId: string, id: string): Promise<ReportView> {
    const report = await this.repo.find(projectId, id);
    if (!report) throw new NotFoundError('ProjectReport', id);
    return report;
  }

  private async requireDraft(projectId: string, id: string): Promise<ReportView> {
    const report = await this.require(projectId, id);
    if (report.state !== 'draft') throw new ProjectReportIssuedError();
    return report;
  }

  private async detail(projectId: string, report: ReportView, version: 'internal' | 'owner'): Promise<ReportDetailDto> {
    const [settings, all] = await Promise.all([this.repo.settings(projectId), this.repo.list(projectId)]);
    const figures = await this.figures.of(projectId, settings.thresholds);
    const correctsNumber = all.find((r) => r.id === report.correctsReportId)?.number ?? null;
    const full = toReportDetail(report, correctsNumber, figures);
    return version === 'internal' ? full : toOwnerDetail(full, settings);
  }
}
