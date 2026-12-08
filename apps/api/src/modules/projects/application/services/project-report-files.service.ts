import { Injectable } from '@nestjs/common';
import { projectKeyOf, type ReportSections } from '@arweqah-platform/shared';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { FilesService } from '../../../../core/files/application/files.service';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
import { ProjectReportRepository } from '../../domain/contracts/project-report.repository';
import { ownerSectionsOf } from '../../domain/rules/report-owner-copy';
import { ProjectAccessService } from './project-access.service';

const VIEW = projectKeyOf('reports', 'view');

/** The files uploaded in a report: checked when a draft is saved, opened by the team and, once the report is issued and shared with «attachments» on, by the owner party. */
@Injectable()
export class ProjectReportFilesService {
  constructor(
    private readonly repo: ProjectReportRepository,
    private readonly files: FilesService,
    private readonly access: ProjectAccessService,
  ) {}

  /** The sections to save: every file new to the report must be one the saver uploaded, and keeps the name it was stored under. */
  async checked(sections: ReportSections, saved: ReportSections, actorId: string): Promise<ReportSections> {
    const known = new Set((saved.files ?? []).map((f) => f.fileId));
    const files = await Promise.all(sections.files.map(async (f) => (known.has(f.fileId) ? f : { fileId: f.fileId, name: (await this.files.getOwned(f.fileId, actorId)).originalName })));
    return { ...sections, files };
  }

  /** A file of a report, for the team. */
  async forTeam(projectId: string, reportId: string, fileId: string, actorId: string): Promise<StoredFile> {
    await this.access.guard(projectId, actorId, VIEW);
    const report = await this.repo.find(projectId, reportId);
    return this.granted(report?.sections.files ?? [], fileId);
  }

  /** A file of a report, for the owner party: only of an issued, shared report that shows the section. */
  async forOwner(projectId: string, reportId: string, fileId: string): Promise<StoredFile> {
    const [report, settings] = await Promise.all([this.repo.find(projectId, reportId), this.repo.settings(projectId)]);
    const shown = !!report && report.state === 'issued' && report.sharedWithOwner && (ownerSectionsOf(report.sections, settings) as string[]).includes('attachments');
    return this.granted(shown ? report.sections.files ?? [] : [], fileId);
  }

  private async granted(files: { fileId: string }[], fileId: string): Promise<StoredFile> {
    if (!files.some((f) => f.fileId === fileId)) throw new NotFoundError('ReportFile', fileId);
    return this.files.getGranted(fileId);
  }
}
