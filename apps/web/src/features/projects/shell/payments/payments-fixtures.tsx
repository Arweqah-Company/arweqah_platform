import { CorePermission, type ChangeRequestDto, type ProjectContractPageDto } from '@arweqah-platform/shared';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { teamAccess } from '../requests/request-fixtures';
import { PaymentsTab } from './payments-tab';

export const sampleChange = (over: Partial<ChangeRequestDto> = {}): ChangeRequestDto => ({
  id: 'c1', seq: 1, title: 'Extra workshop', category: 'commercial', requestedOn: '2026-12-01', valueImpact: 1000, durationImpact: 5, assessment: 'Small', description: 'One more day', status: 'draft', deliverables: [{ id: 'd1', code: '1.1', name: 'First deliverable' }], createdBy: null, decidedAt: null, ...over,
});

export const samplePage = (changes: ChangeRequestDto[] = [sampleChange()], over: Partial<ProjectContractPageDto> = {}): ProjectContractPageDto => ({
  contract: { contractNo: 'C-1', signedOn: '2026-11-01', party: 'Client', ourRole: 'solo', value: 5000, vatPercent: 15 },
  approvedImpact: 0, currentValue: 5000, startDate: '2026-12-01', endDate: '2027-11-30', months: 12, client: 'Owner Co', changes,
  deliverables: [{ id: 'd1', code: '1.1', name: 'First deliverable' }], ...over,
});

/** Serves the person, their team role and the contract page (and any extra handlers), then shows the payments tab of project `p1`. */
export function showPaymentsTab(data: ProjectContractPageDto, keys: string[], ...extra: RequestHandler[]): void {
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me([{ key: CorePermission.ProjectsPaymentsView, scope: 'all' as const }]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/contract', () => HttpResponse.json(data)),
    ...extra,
  );
  renderRoute([{ path: '/projects/:id/payments', element: <PaymentsTab projectId="p1" /> }], '/projects/p1/payments');
}
