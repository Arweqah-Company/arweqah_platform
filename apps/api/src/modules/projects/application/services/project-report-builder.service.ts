import { Injectable } from '@nestjs/common';
import { projectKeyOf, REPORT_SOURCES, REPORT_SOURCE_FIELDS, REPORT_SOURCE_KEY, type CustomReportResultDto, type ReportDefinition, type ReportSourceDto, type SavedReportDto, type SavedReportInput, type SavedReportsDto } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ProjectSavedReportRepository } from '../../domain/contracts/project-saved-report.repository';
import { ProjectKeyMissingError, ProjectReportDefinitionError, ProjectSavedReportNameTakenError } from '../../domain/errors/project.errors';
import { definitionProblem, runDefinition } from '../../domain/rules/report-builder';
import type { SavedReportView } from '../../domain/types/project-saved-report.types';
import { PROJECT_AUDIT } from '../messages/project.messages';
import { ReportBuilderSourcesService } from './report-builder-sources.service';
import { personNamesOf } from './project-person-names';
import { ProjectAccessService } from './project-access.service';
import { ProjectAuditService } from './project-audit.service';

const key = (action: string) => projectKeyOf('reports', action);
const BUILDER = key('builder');

/** The custom report builder (FR-278): which sources the caller may read, running a definition, and the reports saved by name. Every method starts with `ProjectAccessService.guard`; a source is read only when the caller's role holds the key of its page. */
@Injectable()
export class ProjectReportBuilderService {
  constructor(
    private readonly access: ProjectAccessService,
    private readonly sources: ReportBuilderSourcesService,
    private readonly repo: ProjectSavedReportRepository,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
    private readonly people: PeopleLookupService,
  ) {}

  async available(projectId: string, actorId: string): Promise<ReportSourceDto[]> {
    await this.access.guard(projectId, actorId, BUILDER);
    const keys = (await this.access.of(actorId, projectId)).keys;
    return REPORT_SOURCES.filter((s) => keys.includes(REPORT_SOURCE_KEY[s])).map((source) => ({ source, fields: REPORT_SOURCE_FIELDS[source] }));
  }

  async run(projectId: string, definition: ReportDefinition, actorId: string): Promise<CustomReportResultDto> {
    await this.access.guard(projectId, actorId, BUILDER);
    await this.checkRunnable(projectId, definition, actorId);
    return runDefinition(await this.sources.rowsOf(projectId, definition.source, actorId), definition);
  }

  async list(projectId: string, actorId: string): Promise<SavedReportsDto> {
    await this.access.guard(projectId, actorId, BUILDER);
    const keys = (await this.access.of(actorId, projectId)).keys;
    const seen = (await this.repo.list(projectId)).filter((r) => r.shared || r.createdBy === actorId);
    const nameOf = await personNamesOf(this.people, seen.map((r) => r.createdBy));
    return { reports: seen.map((r) => ({ id: r.id, name: r.name, definition: r.definition, shared: r.shared, mine: r.createdBy === actorId, createdByName: nameOf(r.createdBy)?.nameAr ?? '', updatedAt: r.updatedAt.toISOString(), runnable: keys.includes(REPORT_SOURCE_KEY[r.definition.source]) })) };
  }

  async create(projectId: string, input: SavedReportInput, actorId: string): Promise<SavedReportDto> {
    await this.access.guard(projectId, actorId, key('builder_save'));
    await this.checkWritable(projectId, input, null, actorId);
    const id = await this.tx.run((tx) => this.repo.insert(projectId, input, actorId, tx));
    this.auditor.emit(actorId, PROJECT_AUDIT.savedReportCreated, projectId, { reportId: id, name: input.name });
    return this.present(projectId, id, actorId);
  }

  async update(projectId: string, id: string, input: SavedReportInput, actorId: string): Promise<SavedReportDto> {
    await this.access.guard(projectId, actorId, key('builder_save'));
    const found = await this.visible(projectId, id, actorId);
    if (found.createdBy !== actorId) throw new ProjectKeyMissingError();
    await this.checkWritable(projectId, input, found, actorId);
    await this.tx.run((tx) => this.repo.update(id, input, tx));
    this.auditor.emit(actorId, PROJECT_AUDIT.savedReportChanged, projectId, { reportId: id, name: input.name });
    return this.present(projectId, id, actorId);
  }

  async remove(projectId: string, id: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, BUILDER);
    const found = await this.visible(projectId, id, actorId);
    if (found.createdBy !== actorId) await this.access.assertKey(actorId, projectId, key('builder_delete'));
    await this.tx.run((tx) => this.repo.remove(id, tx));
    this.auditor.emit(actorId, PROJECT_AUDIT.savedReportDeleted, projectId, { reportId: id, name: found.name });
  }

  /** The definition must make sense for its source and the caller must hold the key of that source. */
  private async checkRunnable(projectId: string, definition: ReportDefinition, actorId: string): Promise<void> {
    const problem = definitionProblem(definition);
    if (problem) throw new ProjectReportDefinitionError(problem);
    await this.access.assertKey(actorId, projectId, REPORT_SOURCE_KEY[definition.source]);
  }

  /** What saving also asks: a good definition of a readable source, a free name, and the sharing key when the report is shared (or its sharing changes). */
  private async checkWritable(projectId: string, input: SavedReportInput, current: SavedReportView | null, actorId: string): Promise<void> {
    await this.checkRunnable(projectId, input.definition, actorId);
    if (input.shared !== (current?.shared ?? false)) await this.access.assertKey(actorId, projectId, key('builder_share'));
    if (await this.repo.nameTaken(projectId, input.name, current?.id ?? null)) throw new ProjectSavedReportNameTakenError();
  }

  /** A saved report of this project that the caller may see: their own or a shared one. Anything else does not exist for them. */
  private async visible(projectId: string, id: string, actorId: string): Promise<SavedReportView> {
    const found = await this.repo.find(projectId, id);
    if (!found || (!found.shared && found.createdBy !== actorId)) throw new NotFoundError('SavedReport', id);
    return found;
  }

  private async present(projectId: string, id: string, actorId: string): Promise<SavedReportDto> {
    const found = (await this.list(projectId, actorId)).reports.find((r) => r.id === id);
    if (!found) throw new NotFoundError('SavedReport', id);
    return found;
  }
}
