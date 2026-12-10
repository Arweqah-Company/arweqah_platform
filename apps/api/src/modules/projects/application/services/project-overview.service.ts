import { Injectable } from '@nestjs/common';
import { OVERVIEW_DOCUMENT_CODES, projectKeyOf, type OverviewDocumentDto, type OverviewLastReportDto, type OverviewSummaryDto } from '@arweqah-platform/shared';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { ProjectRecordRepository } from '../../domain/contracts/project-record.repository';
import { lateOf, upcomingOf, type OverviewDecision, type OverviewSources } from '../transformers/project-overview.transformer';
import { ProjectAccessService } from './project-access.service';
import { whenAllowed } from './when-allowed';
import { ProjectCostsService } from './project-costs.service';
import { ProjectFilesService } from './project-files.service';
import { ProjectPaymentsService } from './project-payments.service';
import { ProjectPlanService } from './project-plan.service';
import { ProjectReportsService } from './project-reports.service';
import { ProjectRequestsService } from './project-requests.service';

const key = (action: string) => projectKeyOf('overview', action);
const KEY = { late: key('view_late'), next: key('view_next'), report: key('view_last_report'), documents: key('view_documents'), decisionView: projectKeyOf('records', 'dec_view'), recordsView: projectKeyOf('records', 'view') };

/** The summary tab of the overview: the cards that gather figures from the other pages of the project. Every card has its own key and every source is read with its page's own key, so a person never sees through the overview what the page itself hides. */
@Injectable()
export class ProjectOverviewService {
  constructor(
    private readonly access: ProjectAccessService,
    private readonly requests: ProjectRequestsService,
    private readonly payments: ProjectPaymentsService,
    private readonly plan: ProjectPlanService,
    private readonly costs: ProjectCostsService,
    private readonly records: ProjectRecordRepository,
    private readonly reports: ProjectReportsService,
    private readonly files: ProjectFilesService,
  ) {}

  async summary(projectId: string, actorId: string): Promise<OverviewSummaryDto> {
    await this.access.guard(projectId, actorId, projectKeyOf('overview', 'view'));
    const keys = (await this.access.of(actorId, projectId)).keys;
    const wantsDates = keys.includes(KEY.late) || keys.includes(KEY.next);
    const sources = wantsDates ? await this.sources(projectId, actorId, keys) : null;
    const today = todayInRiyadh();
    const [lastReport, documents] = await Promise.all([keys.includes(KEY.report) ? this.lastReport(projectId, actorId) : undefined, keys.includes(KEY.documents) ? this.documents(projectId, actorId) : undefined]);
    const dates = sources ? { ...(keys.includes(KEY.late) ? { late: lateOf(sources, today) } : {}), ...(keys.includes(KEY.next) ? { upcoming: upcomingOf(sources, today) } : {}) } : {};
    return { ...dates, ...(lastReport !== undefined ? { lastReport } : {}), ...(documents ? { documents } : {}) };
  }

  private async sources(projectId: string, actorId: string, keys: string[]): Promise<OverviewSources> {
    const [requests, payments, plan, costs, decisions] = await Promise.all([
      whenAllowed(() => this.requests.list(projectId, actorId), []),
      whenAllowed(async () => (await this.payments.page(projectId, actorId)).payments, []),
      whenAllowed(async () => (await this.plan.plan(projectId, actorId)).rows, []),
      whenAllowed(async () => (await this.costs.get(projectId, actorId)).lines, []),
      keys.includes(KEY.recordsView) && keys.includes(KEY.decisionView) ? this.openDecisions(projectId) : [],
    ]);
    return { requests, payments, plan, costs, decisions };
  }

  /** The decisions still open that carry a last day to answer. */
  private async openDecisions(projectId: string): Promise<OverviewDecision[]> {
    const rows = await this.records.list(projectId, { types: ['dec'], status: 'open' });
    return rows.map((r) => ({ id: r.id, title: r.title, replyBy: typeof r.data.replyBy === 'string' ? r.data.replyBy : null }));
  }

  /** The latest issued report: the highest number among the issued ones (a draft is not a report yet). */
  private async lastReport(projectId: string, actorId: string): Promise<OverviewLastReportDto | null | undefined> {
    const list = await whenAllowed(() => this.reports.list(projectId, actorId), null);
    if (!list) return undefined;
    const issued = list.rows.filter((r) => r.state === 'issued').sort((a, b) => b.number - a.number)[0];
    return issued ? { id: issued.id, number: issued.number, declaredStatus: issued.declaredStatus, periodFrom: issued.periodFrom, periodTo: issued.periodTo } : null;
  }

  /** The five main documents with how many files each holds (0 = missing). */
  private async documents(projectId: string, actorId: string): Promise<OverviewDocumentDto[] | undefined> {
    const page = await whenAllowed(() => this.files.list(projectId, actorId), null);
    if (!page) return undefined;
    return OVERVIEW_DOCUMENT_CODES.map((code) => ({ code, name: page.documents.find((d) => d.code === code)?.name ?? code, files: page.entries.filter((e) => e.docCode === code).length }));
  }
}
