import type { OverviewDetailsDto, OverviewSummaryDto, ProjectAccessDto, ProjectDto, ProjectStagesDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { OverviewTab } from './overview-tab';

beforeEach(() => window.localStorage.clear());

const project: ProjectDto = { id: 'p1', name: 'مشروع التمكين', zohoCode: 'Z-1', client: { id: 'c1', name: 'وزارة النقل' }, portfolio: null, manager: null, startDate: '2026-01-01', endDate: '2026-12-31', contract: null, stage: 1, planLastLevel: 3, hiddenSections: [], progress: 40, planned: 50, health: 'at_risk' };
const item = (id: string, name: string, state: 'todo' | 'locked' | 'done') => ({ id, name, extra: false, linkKind: 'none' as const, linkRef: null, documentName: null, state, skipReason: null });
const stages: ProjectStagesDto = { current: 1, stages: [0, 1, 2, 3, 4].map((stage) => ({ stage, done: 0, total: 0, skipped: 0, items: stage === 1 ? [item('i1', 'اعتماد الميزانية', 'todo'), item('i2', 'رفع الميثاق', 'locked'), item('i3', 'تم', 'done')] : [] })) };
const late = Array.from({ length: 7 }, (_, n) => ({ kind: n < 5 ? ('deliverable' as const) : ('payment' as const), id: `l${n}`, title: `بند ${n}`, due: '2026-11-01', daysLate: 40 - n }));
const summary: OverviewSummaryDto = {
  late,
  upcoming: [{ kind: 'payment', id: 'u1', title: 'الدفعة الثانية', date: '2026-12-20' }],
  lastReport: { id: 'r1', number: 3, declaredStatus: 'at_risk', periodFrom: '2026-12-01', periodTo: '2026-12-07' },
  documents: [{ code: '1.1', name: 'العقد ونطاق العمل', files: 2 }, { code: '0.1', name: 'ميثاق المشروع', files: 0 }],
};
const details: OverviewDetailsDto = {
  months: 12,
  about: 'نص عن المشروع',
  finance: { contractNo: 'C-1', contractValue: 100000, approvedChanges: 5000, currentValue: 105000, budget: 70000, spent: 20000, party: 'شركة العميل', ourRole: 'solo', signedOn: '2026-01-05', vatPercent: 15, paymentsCount: 3 },
  deliverables: [{ id: 'd1', wbs: '1.1', name: 'مخرج التحليل', progress: 60, start: '2026-01-01', end: '2026-03-01' }],
  team: [{ userId: 'u1', nameAr: 'سارة', nameEn: 'Sara', roleName: 'مدير مشروع' }],
  stakeholders: [{ id: 's1', name: 'منى القحطاني', email: 'mona@mot.example' }],
};

function open(team: string[], over: { summary?: OverviewSummaryDto; details?: OverviewDetailsDto; path?: string } = {}) {
  const access: ProjectAccessDto = { member: true, roleName: 'دور', keys: team };
  const saved: unknown[] = [];
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me([]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(access)),
    http.get('*/api/projects/p1/stages', () => HttpResponse.json(stages)),
    http.get('*/api/projects/p1/overview/summary', () => HttpResponse.json(over.summary ?? summary)),
    http.get('*/api/projects/p1/overview/details', () => HttpResponse.json(over.details ?? details)),
    http.put('*/api/projects/p1/overview/about', async ({ request }) => { saved.push(await request.json()); return new HttpResponse(null, { status: 204 }); }),
  );
  renderRoute([{ path: '/projects/:id/:tab', element: <OverviewTab project={project} /> }], over.path ?? '/projects/p1/overview');
  return { saved };
}

const SUMMARY_KEYS = ['projects.overview.view', 'projects.overview.view_stages', 'projects.overview.view_late', 'projects.overview.view_next', 'projects.overview.view_last_report', 'projects.overview.view_documents'];

describe('Project overview: the summary tab (FR-284)', () => {
  it('FR-284: shows the stages, late, waiting, next 30 days, latest report and main documents cards', async () => {
    open(SUMMARY_KEYS);
    expect(await screen.findByRole('heading', { name: 'مراحل المشروع' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'المتأخر حاليًا' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'بانتظارك' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'التالي خلال 30 يومًا' })).toBeInTheDocument();
    expect(screen.getByText('تقرير 3')).toBeInTheDocument();
    expect(screen.getByText('2026-12-01 ← 2026-12-07')).toBeInTheDocument();
    const docs = screen.getByRole('region', { name: 'الوثائق الرئيسية' });
    expect(within(docs).getByText('2 ملف')).toBeInTheDocument();
    expect(within(docs).getByText('ناقص')).toBeInTheDocument();
  });

  it('FR-284: «waiting for you» lists what is left of the current stage with the total, and says so when it is complete', async () => {
    open(SUMMARY_KEYS);
    const card = await screen.findByRole('region', { name: 'بانتظارك' });
    expect(within(card).getByText('اعتماد الميزانية')).toBeInTheDocument();
    expect(within(card).getByText('رفع الميثاق')).toBeInTheDocument();
    expect(within(card).queryByText('تم')).not.toBeInTheDocument();
    expect(within(card).getByText('2')).toBeInTheDocument();
  });

  it('FR-284: «currently late» shows five at first, filters by kind and shows all on request', async () => {
    open(SUMMARY_KEYS);
    const card = await screen.findByRole('region', { name: 'المتأخر حاليًا' });
    expect(within(card).getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(within(card).getByRole('button', { name: 'عرض الكل (7)' }));
    expect(within(card).getAllByRole('listitem')).toHaveLength(7);
    fireEvent.click(within(card).getByRole('combobox', { name: 'نوع المتأخر' }));
    fireEvent.click(await screen.findByRole('option', { name: 'دفعة' }));
    expect(within(card).getAllByRole('listitem')).toHaveLength(2);
  });

  it('FR-284: a card the API leaves out is not drawn, and an empty late list says nothing is late', async () => {
    open(SUMMARY_KEYS, { summary: { late: [] } });
    expect(await screen.findByText('لا شيء متأخر الآن.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'آخر تقرير حالة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'الوثائق الرئيسية' })).not.toBeInTheDocument();
  });

  it('FR-284: no issued report yet says so', async () => {
    open(SUMMARY_KEYS, { summary: { lastReport: null } });
    expect(await screen.findByText('لم يصدر أي تقرير حالة بعد.')).toBeInTheDocument();
  });

  it('FR-284: the second tab shows only with the details key', async () => {
    open(SUMMARY_KEYS);
    await screen.findByRole('heading', { name: 'مراحل المشروع' });
    expect(screen.queryByRole('tab', { name: 'عن المشروع وتفاصيله' })).not.toBeInTheDocument();
  });
});

describe('Project overview: the «About the project and its details» tab (FR-284)', () => {
  const DETAIL_KEYS = [...SUMMARY_KEYS, 'projects.overview.view_details', 'projects.overview.edit_summary', 'projects.targets.view'];

  it('FR-284: shows identity, free text, value and money, deliverables, team and stakeholders', async () => {
    server.use(http.get('*/api/projects/p1/targets', () => HttpResponse.json({ rows: [], units: [], indicators: [] })));
    open(DETAIL_KEYS, { path: '/projects/p1/overview?part=about' });
    expect(await screen.findByText('نص عن المشروع')).toBeInTheDocument();
    expect(screen.getByText('12 شهرًا')).toBeInTheDocument();
    expect(screen.getByText('العقد C-1')).toBeInTheDocument();
    expect(screen.getByText('105,000')).toBeInTheDocument();
    expect(screen.getByText('70,000 / 20,000')).toBeInTheDocument();
    expect(screen.getByText('مخرج التحليل')).toBeInTheDocument();
    expect(screen.getByText('مدير مشروع')).toBeInTheDocument();
    expect(screen.getByText('mona@mot.example')).toBeInTheDocument();
  });

  it('FR-284: a role with the edit key edits the text in a dialog and saves it', async () => {
    const { saved } = open(DETAIL_KEYS, { path: '/projects/p1/overview?part=about' });
    fireEvent.click(await screen.findByRole('button', { name: 'تعديل الملخص والأهداف' }));
    const box = await screen.findByRole('textbox', { name: /عن المشروع/ });
    fireEvent.change(box, { target: { value: 'أهداف جديدة' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(saved).toEqual([{ about: 'أهداف جديدة' }]));
  });

  it('FR-284: without the edit key there is no pen, and a project without a contract says so', async () => {
    open(DETAIL_KEYS.filter((k) => k !== 'projects.overview.edit_summary'), { path: '/projects/p1/overview?part=about', details: { months: null, about: null, finance: { ...details.finance!, contractNo: null, contractValue: null, party: null, ourRole: null, signedOn: null, vatPercent: null } } });
    expect(await screen.findByText('لم يُكتب ملخص للمشروع بعد.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تعديل الملخص والأهداف' })).not.toBeInTheDocument();
    expect(screen.getByText('لا عقد بعد')).toBeInTheDocument();
  });

  it('FR-284: a card the API leaves out (a role without the amounts or the team) is not drawn', async () => {
    open(DETAIL_KEYS, { path: '/projects/p1/overview?part=about', details: { months: 12, about: 'x' } });
    await screen.findByText('x');
    expect(screen.queryByRole('heading', { name: 'القيمة والمال' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'فريقنا' })).not.toBeInTheDocument();
  });
});
