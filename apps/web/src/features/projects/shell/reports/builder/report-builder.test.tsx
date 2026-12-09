import { CorePermission, REPORT_SOURCE_FIELDS, projectKeyOf, type CustomReportResultDto, type ReportDefinition } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { chooseOption } from '../../../../../../test/select';
import { me, server } from '../../../../../../test/msw';
import { renderRoute } from '../../../../../../test/render';
import { teamAccess } from '../../requests/request-fixtures';
import { ReportBuilder } from './report-builder';

beforeEach(() => window.localStorage.clear());

const result: CustomReportResultDto = { source: 'risks', columns: ['title', 'grade'], rows: [{ title: 'تأخر التوريد', grade: 'high' }], totals: null, matched: 1, truncated: false };

function show(keys: string[], sources: ('risks' | 'plan')[]): ReportDefinition[] {
  const runs: ReportDefinition[] = [];
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me([{ key: CorePermission.ProjectsReportsView, scope: 'all' as const }]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/report-builder/sources', () => HttpResponse.json(sources.map((source) => ({ source, fields: REPORT_SOURCE_FIELDS[source] })))),
    http.get('*/api/projects/p1/saved-reports', () => HttpResponse.json({ reports: [] })),
    http.post('*/api/projects/p1/report-builder/run', async ({ request }) => {
      runs.push((await request.json()) as ReportDefinition);
      return HttpResponse.json(result);
    }),
  );
  renderRoute([{ path: '/projects/:id/:tab', element: <ReportBuilder projectId="p1" /> }], '/projects/p1/reports');
  return runs;
}

describe('The custom report builder (FR-278)', () => {
  it('FR-278: runs the first source at once and shows its rows with names, not codes', async () => {
    const runs = show([projectKeyOf('reports', 'builder'), projectKeyOf('records', 'risk_view')], ['risks']);
    expect(await screen.findByText('تأخر التوريد')).toBeInTheDocument();
    expect(screen.getByText('عالية')).toBeInTheDocument();
    expect(runs[0]?.source).toBe('risks');
  });

  it('FR-278: adding a filter and a grouping sends them in the next run', async () => {
    const runs = show([projectKeyOf('reports', 'builder'), projectKeyOf('records', 'risk_view')], ['risks']);
    await screen.findByText('تأخر التوريد');
    fireEvent.click(screen.getByRole('button', { name: 'إضافة مرشح' }));
    await chooseOption(screen.getByRole('combobox', { name: 'التجميع حسب' }), 'category');
    await waitFor(() => expect(runs.at(-1)?.groupBy, JSON.stringify(runs)).toBe('category'), { timeout: 3000 });
  });

  it('FR-278: a role with no readable source sees the note, not the designer', async () => {
    show([projectKeyOf('reports', 'builder')], []);
    expect(await screen.findByText('دورك لا يملك صلاحية أي صفحة تصلح مصدرًا للتقرير.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إضافة مرشح' })).not.toBeInTheDocument();
  });
});
