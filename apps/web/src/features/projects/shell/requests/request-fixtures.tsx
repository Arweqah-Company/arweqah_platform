import { CorePermission, type ProjectAccessDto, type ProjectRequestDto } from '@arweqah-platform/shared';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { RequestsTab } from './requests-tab';

/** A request as the API sends it, for the tests of the requests tab and its conversation. */
export const sampleRequest = (over: Partial<ProjectRequestDto> = {}): ProjectRequestDto => ({
  id: 'r1', seq: 1, type: 'approval', origin: 'team', priority: 'high', title: 'Design approval', description: 'Please approve', dueAt: '2026-12-10T14:30:00.000Z', dueReason: '', step: 0, cancelled: false, holder: 'team', sharedWithOwner: true, rejectedByOwner: false,
  assignee: null, createdBy: { userId: 'u1', nameAr: 'Noura', nameEn: 'Noura' }, createdAt: '2026-12-01T08:00:00.000Z', files: [], actions: [{ id: 'a1', action: 'created', params: {}, side: 'team', actor: { userId: 'u1', nameAr: 'Noura', nameEn: 'Noura' }, at: '2026-12-01T08:00:00.000Z' }], ...over,
});

/** The team role of the person in the project: a member holding these keys. */
export const teamAccess = (keys: string[]): ProjectAccessDto => ({ member: true, roleName: 'Project manager', keys });

/** Serves the person, their team role and the requests (and any extra handlers), then shows the requests tab of project `p1`. */
export function showRequestsTab(rows: ProjectRequestDto[], keys: string[], ...extra: RequestHandler[]): void {
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me([{ key: CorePermission.ProjectsRequestsView, scope: 'all' as const }]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/requests', () => HttpResponse.json(rows)),
    ...extra,
  );
  renderRoute([{ path: '/projects/:id/requests', element: <RequestsTab projectId="p1" /> }], '/projects/p1/requests');
}
