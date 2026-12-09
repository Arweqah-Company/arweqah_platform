import { Injectable } from '@nestjs/common';
import { addDays, type OwnerShareSection, type PlanDto, type ProjectPaymentsPageDto, type PortalChangeDto, type PortalFilesDto, type PortalReportsDto, type PortalChatsDto, type PortalPaymentsDto, type PortalPlanDto, type PortalDecisionsDto, type PortalRisksDto, type PortalTargetsDto, type PortalSummaryDto, type PortalTab } from '@arweqah-platform/shared';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { ClientsService } from '../../../clients/application/services/clients.service';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
import { ProjectChangeRepository } from '../../domain/contracts/project-change.repository';
import { ProjectOwnerLinkRepository } from '../../domain/contracts/project-owner-link.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { holderOf } from '../../domain/rules/request-flow';
import type { RequestView } from '../../domain/types/project-request.types';
import { PortalRequestsReadService } from './portal-requests-read.service';
import { describeChanges } from './project-contract.service';
import { ProjectFilesService } from './project-files.service';
import { ProjectPaymentsService } from './project-payments.service';
import { ProjectPlanService } from './project-plan.service';
import { ProjectRecordsService } from './project-records.service';
import { ProjectChatService } from './project-chat.service';
import { ProjectReportFilesService } from './project-report-files.service';
import { ProjectReportsService } from './project-reports.service';
import { ProjectTargetsService } from './project-targets.service';

const UPCOMING_DAYS = 30;

/** What the owner party reads: the summary and the tabs. Each tab exists only while the manager shares its section (otherwise a 404, as if it were not there); nothing here is built from the team's own DTOs, so no internal field can leak. */
@Injectable()
export class PortalReadService {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly links: ProjectOwnerLinkRepository,
    private readonly requests: PortalRequestsReadService,
    private readonly plan: ProjectPlanService,
    private readonly planRepo: ProjectPlanRepository,
    private readonly payments: ProjectPaymentsService,
    private readonly files: ProjectFilesService,
    private readonly changes: ProjectChangeRepository,
    private readonly clients: ClientsService,
    private readonly people: PeopleLookupService,
    private readonly records: ProjectRecordsService,
    private readonly targets: ProjectTargetsService,
    private readonly reports: ProjectReportsService,
    private readonly reportFiles: ProjectReportFilesService,
    private readonly chat: ProjectChatService,
  ) {}

  async summary(projectId: string, stakeholderId: string | null = null): Promise<PortalSummaryDto> {
    const project = await this.projects.find(projectId);
    if (!project) throw new NotFoundError('Project', projectId);
    const [link, shared, sections, client] = await Promise.all([this.links.find(projectId), this.requests.shared(projectId), this.links.sharedSections(projectId), this.clientName(project.clientId)]);
    const { plan, pays } = await this.sharedFigures(projectId, sections);
    return {
      project: { name: project.name, client, startDate: project.startDate, endDate: project.endDate },
      progress: plan ? overallProgress(plan.rows) : null,
      tabs: tabsOf({ requests: shared.length > 0 || !!link?.allowRequests, sections, decisions: (await this.records.sharedDecisions(projectId)).length > 0 }),
      allowRequests: link?.allowRequests ?? false,
      waiting: await this.requests.rows(shared.filter((r) => holderOf(r) === 'owner'), stakeholderId),
      updates: updatesOf(shared),
      upcoming: upcomingOf({ plan, pays, today: todayInRiyadh() }),
    };
  }

  private async clientName(clientId: string | null): Promise<string | null> {
    return clientId ? ((await this.clients.contactOf(clientId))?.name ?? null) : null;
  }

  /** The plan and the payments, read only when their section is shared. */
  private async sharedFigures(projectId: string, sections: string[]): Promise<{ plan: PlanDto | null; pays: ProjectPaymentsPageDto | null }> {
    const [plan, pays] = await Promise.all([sections.includes('plan') ? this.plan.present(projectId) : null, sections.includes('payments') ? this.payments.presentForOwner(projectId) : null]);
    return { plan, pays };
  }

  async planOf(projectId: string): Promise<PortalPlanDto> {
    await this.require(projectId, 'plan');
    const plan = await this.plan.present(projectId);
    return { today: plan.today, rows: plan.rows.map((r) => ({ id: r.id, wbs: r.wbs, level: r.level, name: r.name, leaf: r.leaf, start: r.start, end: r.end, progress: r.progress, status: r.status, milestone: r.milestone })) };
  }

  async paymentsOf(projectId: string): Promise<PortalPaymentsDto> {
    await this.require(projectId, 'payments');
    const [page, all] = await Promise.all([this.payments.presentForOwner(projectId), this.changes.list(projectId)]);
    const sent = all.filter((c) => c.status !== 'draft');
    const described = await describeChanges({ plan: this.planRepo, people: this.people }, projectId, sent, true);
    return {
      contractValue: page.contractValue,
      currentValue: page.hasContract ? page.contractValue : null,
      payments: page.payments.map((p) => ({ id: p.id, name: p.name, percent: p.percent, amount: p.amount, dueOn: p.dueOn, status: p.billing.current === 'done' ? 'paid' : p.late ? 'late' : 'pending' })),
      changes: described.map(changeRow),
    };
  }

  async risksOf(projectId: string): Promise<PortalRisksDto> {
    await this.require(projectId, 'risks');
    return { rows: await this.records.sharedRisks(projectId) };
  }

  async targetsOf(projectId: string): Promise<PortalTargetsDto> {
    await this.require(projectId, 'targets');
    return { rows: (await this.targets.presentForOwner(projectId)).map((t) => ({ id: t.id, name: t.name, kind: t.kind, indicator: t.indicator, unit: t.unit, targetValue: t.targetValue, achieved: t.achieved, percent: t.percent })) };
  }

  async chatsOf(projectId: string, viewer: string | null = null): Promise<PortalChatsDto> {
    await this.require(projectId, 'chats');
    return this.chat.ownerChats(projectId, viewer);
  }

  async reportsOf(projectId: string): Promise<PortalReportsDto> {
    await this.require(projectId, 'reports');
    return { rows: await this.reports.ownerCopies(projectId) };
  }

  /** The decisions asked of the owner party: no section switch (the team asks by flagging the decision), the tab exists while one is flagged. */
  async decisionsOf(projectId: string): Promise<PortalDecisionsDto> {
    return { rows: await this.records.sharedDecisions(projectId) };
  }

  async filesOf(projectId: string): Promise<PortalFilesDto> {
    await this.require(projectId, 'files');
    const { entries } = await this.files.present(projectId);
    return { entries: entries.map((e) => ({ id: e.id, docCode: e.docCode, kind: e.kind, name: e.name, size: e.size, contentType: e.contentType, url: e.url, addedAt: e.addedAt })) };
  }

  async reportFileOf(projectId: string, reportId: string, fileId: string): Promise<StoredFile> {
    await this.require(projectId, 'reports');
    return this.reportFiles.forOwner(projectId, reportId, fileId);
  }

  async fileOf(projectId: string, entryId: string): Promise<StoredFile> {
    await this.require(projectId, 'files');
    return this.files.granted(projectId, entryId);
  }

  private async require(projectId: string, section: OwnerShareSection): Promise<void> {
    if (!(await this.links.sharedSections(projectId)).includes(section)) throw new NotFoundError('PortalSection', section);
  }
}

function changeRow(c: Awaited<ReturnType<typeof describeChanges>>[number]): PortalChangeDto {
  return { id: c.id, seq: c.seq, title: c.title, requestedOn: c.requestedOn, valueImpact: c.valueImpact, durationImpact: c.durationImpact, description: c.description, status: c.status as PortalChangeDto['status'], deliverables: c.deliverables.map((d) => ({ code: d.code, name: d.name })), decidedAt: c.decidedAt };
}

/** The plan's overall progress: the average of its top rows, rounded; 0 for an empty plan. */
function overallProgress(rows: { parentId: string | null; progress: number }[]): number {
  const top = rows.filter((r) => r.parentId === null);
  return top.length === 0 ? 0 : Math.round(top.reduce((a, r) => a + r.progress, 0) / top.length);
}

function tabsOf({ requests, sections, decisions }: { requests: boolean; sections: string[]; decisions: boolean }): PortalTab[] {
  const open = (section: PortalTab): PortalTab[] => (sections.includes(section) ? [section] : []);
  return [...(requests ? (['requests'] as PortalTab[]) : []), ...open('plan'), ...open('payments'), ...open('files'), ...open('risks'), ...open('targets'), ...open('reports'), ...open('chats'), ...(decisions ? (['decisions'] as PortalTab[]) : [])];
}

/** The last five things the team did on the shared requests, newest first. */
function updatesOf(shared: RequestView[]): PortalSummaryDto['updates'] {
  return shared
    .flatMap((r) => r.actions.filter((a) => a.side === 'team').map((a) => ({ kind: 'request' as const, title: r.title, action: a.action, at: a.at.toISOString() })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5);
}

/** Plan items ending and payments due within the next 30 days that are not finished, soonest first. */
function upcomingOf({ plan, pays, today }: { plan: PlanDto | null; pays: ProjectPaymentsPageDto | null; today: string }): PortalSummaryDto['upcoming'] {
  const horizon = addDays(today, UPCOMING_DAYS);
  const inRange = (day: string | null): day is string => !!day && day >= today && day <= horizon;
  const items = (plan?.rows ?? []).flatMap((r) => (r.leaf && r.progress < 100 && inRange(r.end) ? [{ kind: 'plan' as const, name: r.name, date: r.end }] : []));
  const payments = (pays?.payments ?? []).flatMap((p) => (p.billing.current !== 'done' && inRange(p.dueOn) ? [{ kind: 'payment' as const, name: p.name, date: p.dueOn }] : []));
  return [...items, ...payments].sort((a, b) => a.date.localeCompare(b.date));
}
