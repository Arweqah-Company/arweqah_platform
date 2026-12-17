import { projectRequestCode, type BudgetLineDto, type OverviewFinanceDto, type ProjectContractPageDto, type ProjectCostsDto, type ProjectPaymentsPageDto, type OverviewLateItemDto, type OverviewUpcomingItemDto, type PaymentDto, type PlanRowDto, type ProjectRequestDto } from '@arweqah-platform/shared';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { isActivityRow, isDeliverableRow, isLateRow, isUpcoming, lateItem, requestOpen, upcomingItem } from '../../domain/rules/overview-items';

/** An open decision with the last day to answer it. */
export interface OverviewDecision {
  id: string;
  title: string;
  replyBy: string | null;
}

/** What each card reads; a source the caller may not read is an empty list. */
export interface OverviewSources {
  requests: ProjectRequestDto[];
  payments: PaymentDto[];
  plan: PlanRowDto[];
  costs: BudgetLineDto[];
  decisions: OverviewDecision[];
}

const dayOfRequest = (r: ProjectRequestDto): string => todayInRiyadh(new Date(r.dueAt));
const requestTitle = (r: ProjectRequestDto): string => `${projectRequestCode(r.seq)} ${r.title}`;
const rowTitle = (r: PlanRowDto): string => `${r.wbs} ${r.name}`;
const costDue = (l: BudgetLineDto): string | null => (l.stage === 'planned' || l.stage === 'due' ? l.expectedOn : null);

/** Everything late today, the most overdue first. */
export function lateOf(s: OverviewSources, today: string): OverviewLateItemDto[] {
  const items: OverviewLateItemDto[] = [
    ...s.requests.filter((r) => requestOpen(r) && dayOfRequest(r) < today).map((r) => lateItem('request', { id: r.id, title: requestTitle(r), due: dayOfRequest(r) }, today)),
    ...s.payments.filter((p) => p.late && p.dueOn).map((p) => lateItem('payment', { id: p.id, title: p.name, due: p.dueOn as string }, today)),
    ...s.plan.filter((r) => isDeliverableRow(r) && isLateRow(r, today)).map((r) => lateItem('deliverable', { id: r.id, title: rowTitle(r), due: r.end as string }, today)),
    ...s.plan.filter((r) => isActivityRow(r) && isLateRow(r, today)).map((r) => lateItem('activity', { id: r.id, title: rowTitle(r), due: r.end as string }, today)),
    ...s.costs.filter((l) => (costDue(l) ?? today) < today).map((l) => lateItem('cost', { id: l.id, title: l.description || l.itemName, due: l.expectedOn as string }, today)),
    ...s.decisions.filter((d) => d.replyBy && d.replyBy < today).map((d) => lateItem('decision', { id: d.id, title: d.title, due: d.replyBy as string }, today)),
  ];
  return items.sort((a, b) => b.daysLate - a.daysLate);
}

/** Every date in the next 30 days: payments to collect, deliverables to end, requests due and decisions to answer, soonest first. */
export function upcomingOf(s: OverviewSources, today: string): OverviewUpcomingItemDto[] {
  const items: OverviewUpcomingItemDto[] = [
    ...s.payments.filter((p) => p.billing.current !== 'done' && isUpcoming(p.dueOn, today)).map((p) => upcomingItem('payment', { id: p.id, title: p.name, date: p.dueOn as string })),
    ...s.plan.filter((r) => isDeliverableRow(r) && r.progress < 100 && isUpcoming(r.end, today)).map((r) => upcomingItem('deliverable', { id: r.id, title: rowTitle(r), date: r.end as string })),
    ...s.requests.filter((r) => requestOpen(r) && isUpcoming(dayOfRequest(r), today)).map((r) => upcomingItem('request', { id: r.id, title: requestTitle(r), date: dayOfRequest(r) })),
    ...s.decisions.filter((d) => isUpcoming(d.replyBy, today)).map((d) => upcomingItem('decision', { id: d.id, title: d.title, date: d.replyBy as string })),
  ];
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

const contractPart = (c: ProjectContractPageDto['contract']): Pick<OverviewFinanceDto, 'contractNo' | 'contractValue' | 'party' | 'ourRole' | 'signedOn' | 'vatPercent'> => ({
  contractNo: c ? c.contractNo : null,
  contractValue: c ? c.value : null,
  party: c ? c.party : null,
  ourRole: c ? c.ourRole : null,
  signedOn: c ? c.signedOn : null,
  vatPercent: c ? c.vatPercent : null,
});

/** The «Value and money» line: the contract page's figures, the budget and spent (null without the costs key) and the number of payments (null without the payments key). */
export function financeOf(page: ProjectContractPageDto, other: { costs: ProjectCostsDto | null; payments: ProjectPaymentsPageDto | null }): OverviewFinanceDto {
  return {
    ...contractPart(page.contract),
    approvedChanges: page.approvedImpact,
    currentValue: page.currentValue,
    budget: other.costs ? other.costs.figures.budget : null,
    spent: other.costs ? other.costs.figures.spent : null,
    paymentsCount: other.payments ? other.payments.payments.length : null,
  };
}
