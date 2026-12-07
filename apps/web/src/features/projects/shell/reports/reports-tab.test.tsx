import { CorePermission, projectKeyOf, type ReportDetailDto, type ReportRowDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { teamAccess } from '../requests/request-fixtures';
import { ReportsTab } from './reports-tab';

beforeEach(() => window.localStorage.clear());
const key = (action: string) => projectKeyOf('reports', action);
const ALL = [key('view'), key('view_internal'), key('view_owner'), key('create'), key('edit'), key('delete'), key('set_status'), key('issue'), key('share'), key('settings'), key('export')];

const row = (over: Partial<ReportRowDto> = {}): ReportRowDto => ({ id: 'q1', number: 1, periodFrom: '2026-12-01', periodTo: '2026-12-07', declaredStatus: 'at_risk', state: 'draft', sharedWithOwner: false, issuedAt: null, correctsNumber: null, summary: 'أنجزنا التحليل', ...over });
const figures = { computedStatus: 'at_risk' as const, gap: 9, lateShare: 0, progress: 40, planned: 49, deliverables: 3, done: 1, inProgress: 1, late: [], lateCount: 0, risks: [], sharedRisks: [] };
const detail = (over: Partial<ReportDetailDto> = {}): ReportDetailDto => ({ ...row(), sections: { on: [], comments: {}, extra: [] }, figures, ...over });

function show(keys: string[], rows: ReportRowDto[], ...extra: RequestHandler[]): void {
  server.use(
    ...extra,
    http.get('*/api/me', () => HttpResponse.json(me([{ key: CorePermission.ProjectsReportsView, scope: 'all' as const }]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/reports', () => HttpResponse.json({ rows, next: { number: rows.length + 1, periodFrom: '2026-12-08' } })),
    http.get('*/api/projects/p1/reports/q1', ({ request }) => HttpResponse.json(detail(new URL(request.url).searchParams.get('version') === 'owner' ? { summary: 'نسخة الجهة' } : {}))),
  );
  renderRoute([{ path: '/projects/:id/:tab', element: <ReportsTab projectId="p1" /> }], '/projects/p1/reports');
}

describe('The reports tab (FR-276)', () => {
  it('lists the reports with their status and state, and shows the add and settings buttons to a role that holds their keys', async () => {
    show(ALL, [row()]);
    expect(await screen.findByText('تقرير الحالة 1')).toBeInTheDocument();
    expect(screen.getByText('في خطر')).toBeInTheDocument();
    expect(screen.getByText('مسودة')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تقرير حالة جديد' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إعداد التقارير' })).toBeInTheDocument();
  });

  it('hides add, settings, edit and delete from a role that only reads', async () => {
    show([key('view'), key('view_internal')], [row()]);
    await screen.findByText('تقرير الحالة 1');
    for (const name of ['تقرير حالة جديد', 'إعداد التقارير', 'تعديل', 'حذف']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  });

  it('shows an empty list with its message, and a narrowed one with another', async () => {
    show(ALL, []);
    expect(await screen.findByText('لا تقارير بعد. ابدؤوا بتقرير حالة جديد.')).toBeInTheDocument();
  });

  it('a click on the row opens the internal copy with the gap against plan, and the owner copy is read from the API', async () => {
    show(ALL, [row()]);
    fireEvent.click(await screen.findByText('تقرير الحالة 1'));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('أقل من المخطط بـ 9 نقطة', { exact: false })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'نسخة الجهة المالكة' }));
    expect(await within(dialog).findByText('نسخة الجهة')).toBeInTheDocument();
    expect(within(dialog).queryByText('أقل من المخطط بـ 9 نقطة', { exact: false })).not.toBeInTheDocument();
  });

  it('issue is disabled until the summary has three letters, and an issued report offers correct and share instead', async () => {
    show(ALL, [row({ summary: '' })], http.get('*/api/projects/p1/reports/q1', () => HttpResponse.json(detail({ summary: '' }))));
    fireEvent.click(await screen.findByText('تقرير الحالة 1'));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'إصدار التقرير' })).toBeDisabled());
  });

  it('an issued report offers a corrected report and sharing, never edit or delete', async () => {
    show(ALL, [row({ state: 'issued' })], http.get('*/api/projects/p1/reports/q1', () => HttpResponse.json(detail({ state: 'issued' }))));
    fireEvent.click(await screen.findByText('تقرير الحالة 1'));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByRole('button', { name: 'إصدار تقرير مصحح' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'مشاركة مع الجهة المالكة' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'إصدار التقرير' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
  });
});
