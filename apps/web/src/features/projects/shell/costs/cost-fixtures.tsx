import { CorePermission, type BudgetLineDto, type CostLevelRowDto, type ProjectCostsDto } from '@arweqah-platform/shared';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { teamAccess } from '../requests/request-fixtures';
import { CostsTab } from './costs-tab';

/** A budget line as the API sends it, for the tests of the costs tab. */
export const sampleLine = (over: Partial<BudgetLineDto> = {}): BudgetLineDto => ({
  id: 'l1', deliverableId: 'd1', deliverableName: 'First deliverable', deliverableCode: '1.1', expenseItemId: 'e1', itemName: 'Hall rent', path: ['Operations', 'Events', 'Hall rent'], description: 'Workshop hall', planned: 1000, spent: 0, remaining: 1000, expectedOn: '2026-12-20', beneficiary: 'Vendor', stage: 'planned', ...over,
});

export const sampleCosts = (lines: BudgetLineDto[] = [sampleLine()]): ProjectCostsDto => ({
  figures: { contractValue: 5000, budget: 1000, expected: 1000, spent: 0, due: 0, remaining: 1000, plannedOnly: 1000, margin: 4130.43 },
  lines,
  deliverables: [{ id: 'd1', code: '1.1', name: 'First deliverable' }, { id: 'd2', code: '1.2', name: 'Second deliverable' }],
  catalog: [{ id: 'e1', name: 'Hall rent', path: ['Operations', 'Events', 'Hall rent'] }, { id: 'e2', name: 'Printing', path: ['Operations', 'Office', 'Printing'] }],
});

export const sampleStat = (over: Partial<CostLevelRowDto> = {}): CostLevelRowDto => ({ nodeId: 'e1', name: 'Hall rent', path: ['Operations', 'Events', 'Hall rent'], lines: 1, deliverables: 1, budget: 1000, spent: 0, share: 100, byStage: [{ stage: 'planned', count: 1, amount: 1000 }], ...over });

/** Serves the person, their team role and the costs (and any extra handlers), then shows the costs tab of project `p1`. */
export function showCostsTab(data: ProjectCostsDto, keys: string[], ...extra: RequestHandler[]): void {
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me([{ key: CorePermission.ProjectsCostsView, scope: 'all' as const }]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/costs', () => HttpResponse.json(data)),
    ...extra,
  );
  renderRoute([{ path: '/projects/:id/costs', element: <CostsTab projectId="p1" /> }], '/projects/p1/costs');
}
