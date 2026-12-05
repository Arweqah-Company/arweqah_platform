import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { calendarProblem, startProblem, checkPlan, computeRows, isLeaf, sameCalendar, workCalendar, parentIndexes, projectKeyOf, type PlanDraftDto, type PlanDto, type PlanProgressInput, type SavePlanInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectBudgetRepository } from '../../domain/contracts/project-budget.repository';
import { ProjectBudgetInPlanError, ProjectPlanAssigneeError, ProjectPlanInvalidError, ProjectPlanItemNotLeafError, ProjectPlanLockedError } from '../../domain/errors/project.errors';
import type { PlanItemWrite } from '../../domain/types/project-plan.types';
import type { ProjectView } from '../../domain/types/project.types';
import { breaksLock } from '../../domain/rules/plan-lock';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';

/** What only an item with nothing under it keeps: its dates, progress, person, milestone mark, actual dates and constraints. */
function leafFields(item: SavePlanInput['items'][number], leaf: boolean) {
  return {
    start: leaf ? item.start : null, end: leaf ? item.end : null, progress: leaf ? item.progress : 0, assigneeUserId: leaf ? item.assigneeUserId : null, milestone: leaf && item.milestone,
    actualStart: leaf ? item.actualStart : null, actualEnd: leaf ? item.actualEnd : null, noEarlierThan: leaf ? item.noEarlierThan : null, bindingDate: leaf ? item.bindingDate : null,
  };
}

/** The rows ready to store: ids kept (or new), parents, a leaf's own fields only, and the dependencies turned from ids or screen refs into final ids. */
function toWrites(input: SavePlanInput, known: ReadonlySet<string>): PlanItemWrite[] {
  const ids = input.items.map((i) => (i.id && known.has(i.id) ? i.id : randomUUID()));
  const final = new Map<string, string>();
  input.items.forEach((item, index) => { for (const k of [item.id, item.ref]) if (k) final.set(k, ids[index] as string); });
  const parents = parentIndexes(input.items);
  return input.items.map((item, index) => {
    const leaf = isLeaf(input.items, index);
    const links = leaf ? item.dependencies.flatMap((d) => (final.has(d.pred) ? [{ predecessorId: final.get(d.pred) as string, type: d.type, lag: d.lag }] : [])) : [];
    const parent = parents[index];
    return { id: ids[index] as string, parentId: parent === null || parent === undefined ? null : (ids[parent] as string), seq: index, level: item.level, name: item.name, note: item.note, tone: item.tone, ...leafFields(item, leaf), dependencies: links };
  });
}

type ProjectFacts = Pick<PlanDto, 'lastLevel' | 'dateMode' | 'baselineState' | 'dataDate' | 'baselineAt' | 'baselineReason' | 'projectStart' | 'projectEnd' | 'calendar' | 'toneNames'>;
const NO_PROJECT: ProjectFacts = { lastLevel: 3, dateMode: 'manual', baselineState: 'none', baselineAt: null, baselineReason: null, dataDate: null, projectStart: null, projectEnd: null, calendar: { workDays: [0, 1, 2, 3, 4], holidays: [] }, toneNames: {} };

/** What the plan reads from the project itself. */
function projectFacts(project: ProjectView | null): ProjectFacts {
  if (!project) return NO_PROJECT;
  return { lastLevel: project.planLastLevel, dateMode: project.planDateMode, baselineState: project.planBaselineState, dataDate: project.planDataDate, baselineAt: project.planBaselineAt, baselineReason: project.planBaselineReason, projectStart: project.startDate, projectEnd: project.endDate, calendar: project.planCalendar, toneNames: project.planToneNames };
}

const KEY = { view: projectKeyOf('plan', 'view'), draft: projectKeyOf('plan', 'save_draft'), save: projectKeyOf('plan', 'save'), progress: projectKeyOf('plan', 'edit_progress') };

/** The published plan of a project: reading it (rows numbered and totalled), saving a whole new version of it, and updating the progress of one item. Each is decided by the caller's team role in this project. */
@Injectable()
export class ProjectPlanService {
  constructor(
    private readonly repo: ProjectPlanRepository,
    private readonly projects: ProjectRepository,
    private readonly members: ProjectMemberRepository,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly auditor: ProjectAuditService,
    private readonly tx: TransactionRunner,
    private readonly budget: ProjectBudgetRepository,
  ) {}

  async plan(projectId: string, actorId: string): Promise<PlanDto> {
    await this.access.guard(projectId, actorId, KEY.view);
    return this.present(projectId);
  }

  /** Saving replaces the plan: the structure is checked against the project's last level, a person in charge must be on the team, and what is not an item with nothing under it loses its dates and progress. */
  async save(projectId: string, input: SavePlanInput, actorId: string): Promise<PlanDto> {
    await this.access.guard(projectId, actorId, KEY.save);
    const project = await this.projects.find(projectId);
    if (!project) throw new NotFoundError('Project', projectId);
    const problem = checkPlan(input.items, project.planLastLevel);
    if (problem) throw new ProjectPlanInvalidError(problem.code, problem.row);
    const team = new Set((await this.members.list(projectId)).map((m) => m.userId));
    if (input.items.some((i) => i.assigneeUserId && !team.has(i.assigneeUserId))) throw new ProjectPlanAssigneeError();
    const stored = await this.repo.list(projectId);
    await this.assertNoBudgetOnRemoved(projectId, stored, input);
    if ((project.planBaselineState === 'submitted' || project.planBaselineState === 'approved') && breaksLock(stored, input.items)) throw new ProjectPlanLockedError();
    if (input.calendar) this.checkCalendar(project, input.calendar);
    const start = this.newStart(project, input);
    const rows = toWrites(input, new Set(stored.map((i) => i.id)));
    await this.tx.run(async (tx) => {
      await this.repo.replace(projectId, rows, tx);
      if (input.calendar) await this.projects.setPlanCalendar(projectId, input.calendar, tx);
      if (start) await this.projects.setStartDate(projectId, start, tx);
      if (input.toneNames) await this.projects.setPlanToneNames(projectId, input.toneNames as Record<string, string>, tx);
      await this.projects.setPlanDateMode(projectId, input.dateMode, tx);
      await this.projects.setPlanState(projectId, { dataDate: input.dataDate }, tx);
      await this.repo.deleteDraft(projectId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.planSaved, params: { count: String(rows.length) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.planSaved, projectId, { rows: rows.length });
    return this.present(projectId);
  }

  /** A plan item left out of the save takes its budget lines with it, which the database refuses: say so first. */
  private async assertNoBudgetOnRemoved(projectId: string, stored: { id: string }[], input: SavePlanInput): Promise<void> {
    const kept = new Set(input.items.map((i) => i.id));
    const removed = stored.map((i) => i.id).filter((id) => !kept.has(id));
    if ((await this.budget.countOnDeliverables(projectId, removed)) > 0) throw new ProjectBudgetInPlanError();
  }

  /** The project start sent with a save, when it differs from the stored one: a working day, and not after the first actual start (PLN-20, PLN-23). Null when unchanged. */
  private newStart(project: ProjectView, input: SavePlanInput): string | null {
    if (!input.projectStart || input.projectStart === project.startDate) return null;
    const code = startProblem(input.projectStart, input.items.map((i) => i.actualStart), input.calendar ?? project.planCalendar);
    if (code) throw new ProjectPlanInvalidError(code, 0);
    return input.projectStart;
  }

  /** The calendar sent with a save: holidays on working weekdays, each once, and no change while the baseline is locked (it would move every duration). */
  private checkCalendar(project: ProjectView, calendar: NonNullable<SavePlanInput['calendar']>): void {
    const problem = calendarProblem(calendar);
    if (problem) throw new ProjectPlanInvalidError(problem.code, problem.row);
    const locked = project.planBaselineState === 'submitted' || project.planBaselineState === 'approved';
    if (locked && !sameCalendar(calendar, project.planCalendar)) throw new ProjectPlanLockedError();
  }

  /** The saved draft, or null. */
  async draft(projectId: string, actorId: string): Promise<PlanDraftDto | null> {
    await this.access.guard(projectId, actorId, KEY.draft);
    const draft = await this.repo.draft(projectId);
    if (!draft) return null;
    const by = draft.savedBy ? (await this.people.describe([draft.savedBy])).get(draft.savedBy) : undefined;
    return { items: draft.items as PlanDraftDto['items'], savedAt: draft.savedAt.toISOString(), savedByNameAr: by?.nameAr ?? null, savedByNameEn: by?.nameEn ?? null };
  }

  /** Saves a working copy without publishing it: the structure is not checked (a draft may be half done), only its shape and size. */
  async saveDraft(projectId: string, input: SavePlanInput, actorId: string): Promise<PlanDraftDto | null> {
    await this.access.guard(projectId, actorId, KEY.draft);
    await this.tx.run(async (tx) => {
      await this.repo.saveDraft(projectId, input.items, actorId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.planDraftSaved, params: { count: String(input.items.length) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.planDraftSaved, projectId, { rows: input.items.length });
    return this.draft(projectId, actorId);
  }

  async deleteDraft(projectId: string, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.draft);
    await this.tx.run(async (tx) => {
      await this.repo.deleteDraft(projectId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.planDraftDeleted, params: {} }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.planDraftDeleted, projectId, {});
  }

  /** Progress of one item with nothing under it, outside the plan's edit mode; the change is in the project log with its old and new value. */
  async setProgress(projectId: string, itemId: string, input: PlanProgressInput, actorId: string): Promise<PlanDto> {
    await this.access.guard(projectId, actorId, KEY.progress);
    const all = await this.repo.list(projectId);
    const index = all.findIndex((i) => i.id === itemId);
    if (index < 0) throw new NotFoundError('ProjectPlanItem', itemId);
    const item = all[index];
    if (!item || !isLeaf(all, index)) throw new ProjectPlanItemNotLeafError();
    await this.tx.run(async (tx) => {
      await this.repo.setProgress(itemId, input.progress, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.planProgress, params: { name: item.name, from: String(item.progress), to: String(input.progress) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.planProgress, projectId, { itemId, from: item.progress, to: input.progress });
    return this.present(projectId);
  }

  async present(projectId: string): Promise<PlanDto> {
    const [project, items, members] = await Promise.all([this.projects.find(projectId), this.repo.list(projectId), this.members.list(projectId)]);
    const people = await this.people.describe([...items.flatMap((i) => (i.assigneeUserId ? [i.assigneeUserId] : [])), ...members.map((m) => m.userId)]);
    const names = new Map([...people].map(([id, p]) => [id, { nameAr: p.nameAr, nameEn: p.nameEn }]));
    const team = members.flatMap((m) => (names.has(m.userId) ? [{ userId: m.userId, ...(names.get(m.userId) as { nameAr: string; nameEn: string }) }] : []));
    return { ...projectFacts(project), rows: computeRows(items, todayInRiyadh(), names, workCalendar(projectFacts(project).calendar)), today: todayInRiyadh(), team };
  }
}
