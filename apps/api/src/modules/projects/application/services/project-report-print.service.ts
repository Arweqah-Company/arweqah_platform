import { Injectable } from '@nestjs/common';
import { projectKeyOf, type ReportPrintInput } from '@arweqah-platform/shared';
import { PdfRenderer } from '../../../../common/application/pdf-renderer';
import { formatRiyadhMoment } from '../../../../common/domain/riyadh-date';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { PROJECT_AUDIT } from '../messages/project.messages';
import { reportPdfWords } from '../messages/report-pdf.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectFilesService } from './project-files.service';

const key = (action: string) => projectKeyOf('reports', action);
/** The document type «Periodic reports» of the catalog (main section 9, item 3). */
const PERIODIC_REPORTS_DOC = '9.3';

/** The PDF of a table the screen shows (a detailed or a custom report), downloaded or filed under «Periodic reports». Every method starts with `ProjectAccessService.guard`. */
@Injectable()
export class ProjectReportPrintService {
  constructor(
    private readonly access: ProjectAccessService,
    private readonly projects: ProjectRepository,
    private readonly pdf: PdfRenderer,
    private readonly files: ProjectFilesService,
    private readonly auditor: ProjectAuditService,
  ) {}

  async pdfOf(projectId: string, input: ReportPrintInput, actorId: string): Promise<{ name: string; content: Buffer }> {
    await this.access.guard(projectId, actorId, key('pdf'));
    return this.render(projectId, input);
  }

  async saveToFiles(projectId: string, input: ReportPrintInput, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, key('save_to_docs'));
    await this.files.addGenerated(projectId, PERIODIC_REPORTS_DOC, await this.render(projectId, input), actorId);
    this.auditor.emit(actorId, PROJECT_AUDIT.reportSavedToFiles, projectId, { title: input.title, rows: input.rows.length });
  }

  private async render(projectId: string, input: ReportPrintInput): Promise<{ name: string; content: Buffer }> {
    const words = reportPdfWords(input.lang);
    const project = await this.projects.find(projectId);
    const width = input.headers.length;
    const fit = (cells: string[]) => Array.from({ length: width }, (_, i) => cells[i] ?? '');
    const content = await this.pdf.render({
      title: input.title,
      subtitle: project?.name,
      rtl: input.lang === 'ar',
      rows: [],
      table: { headers: input.headers, rows: input.rows.map(fit), ...(input.totals ? { totals: fit(input.totals) } : {}) },
      footer: words.printFooter(formatRiyadhMoment(new Date())),
    });
    return { name: words.printFileName(input.title.replace(/[\\/:*?"<>|]/g, ' ').trim()), content };
  }
}
