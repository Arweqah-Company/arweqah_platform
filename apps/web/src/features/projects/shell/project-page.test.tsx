import { CorePermission, projectKeyOf, type ProjectAccessDto, type ProjectDto, type StakeholderDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../../test/msw';
import { renderRoute } from '../../../../test/render';
import { ProjectPage } from './project-page';

beforeEach(() => window.localStorage.clear());

const project = (over: Partial<ProjectDto> = {}): ProjectDto => ({
  id: 'p1', name: 'مشروع التمكين', zohoCode: 'Z-1', client: { id: 'c1', name: 'وزارة النقل' }, portfolio: null, manager: null, startDate: '2026-11-24', endDate: '2027-11-23', stage: 1, planLastLevel: 3, hiddenSections: [], progress: 0, planned: 0, health: 'on_track', contract: null, ...over,
});
const KEYS = [CorePermission.ProjectsOverviewView, CorePermission.ProjectsPlanView, CorePermission.ProjectsFilesView, CorePermission.ProjectsStakeholdersView];
const holder = (over: Partial<StakeholderDto> = {}): StakeholderDto => ({ id: 's1', name: 'منى القحطاني', email: 'mona@mot.example', phone: null, access: 'none', lastLoginAt: null, locked: false, ...over });

function open(path: string, opts: { platform?: string[]; team?: string[]; project?: ProjectDto; holders?: StakeholderDto[] } = {}) {
  const person = me((opts.platform ?? KEYS).map((key) => ({ key, scope: 'all' as const })));
  const access: ProjectAccessDto = { member: !!opts.team, roleName: opts.team ? 'مدير مشروع' : null, keys: opts.team ?? [] };
  const calls: string[] = [];
  server.use(
    http.get('*/api/me', () => HttpResponse.json(person)),
    http.get('*/api/projects/p1', () => HttpResponse.json(opts.project ?? project())),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(access)),
    http.get('*/api/projects/p1/stakeholders', ({ request }) => { calls.push(request.url); return HttpResponse.json(opts.holders ?? []); }),
    http.get('*/api/projects/p1/stages', () => HttpResponse.json({ current: 1, stages: [0, 1, 2, 3, 4].map((stage) => ({ stage, done: 0, total: 0, skipped: 0, items: [] })) })),
  );
  renderRoute([{ path: '/projects/:id/:tab', element: <ProjectPage /> }], path);
  return { calls };
}

describe('The project page (FR-265, FR-267)', () => {
  const tabsOf = () => within(screen.getByRole('navigation', { name: 'أقسام المشروع' })).getAllByRole('link').map((l) => l.textContent);

  it('shows the hero, the breadcrumb and, to someone with no role in the project, the tabs their platform keys allow (no settings, nothing unbuilt, no owner-link button)', async () => {
    open('/projects/p1/overview');
    expect(await screen.findByRole('heading', { level: 1, name: 'مشروع التمكين' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'مسار التنقل' }).textContent).toContain('مشروع التمكين');
    await waitFor(() => expect(tabsOf()).toEqual(['نظرة عامة', 'الخطة', 'الملفات', 'أصحاب المصلحة']));
    expect(screen.queryByRole('button', { name: /إنشاء رابط الجهة المالكة/ })).not.toBeInTheDocument();
  });

  it('hides a tab whose platform key the person lacks, and a section hidden for the project', async () => {
    open('/projects/p1/overview', { platform: [CorePermission.ProjectsOverviewView, CorePermission.ProjectsFilesView], project: project({ hiddenSections: ['files'] }) });
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(tabsOf()).toEqual(['نظرة عامة']));
  });

  it('a team member sees only the tabs their ROLE allows, whatever the platform keys say', async () => {
    open('/projects/p1/overview', { team: ['projects.overview.view', 'projects.files.view', 'projects.psettings.view'] });
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(tabsOf()).toEqual(['نظرة عامة', 'الملفات', 'الإعدادات']));
  });

  it('a link to a tab that is not built goes to the overview', async () => {
    open('/projects/p1/payments');
    expect(await screen.findByRole('link', { name: 'نظرة عامة' })).toHaveAttribute('aria-current', 'page');
  });

  it('a link to a tab the person may not see sends them to the first one they may', async () => {
    open('/projects/p1/settings', { team: ['projects.files.view'] });
    expect(await screen.findByRole('link', { name: 'الملفات' })).toHaveAttribute('aria-current', 'page');
  });

  it('settings lists only the tabs the team role shows', async () => {
    open('/projects/p1/settings', { team: ['projects.psettings.view', 'projects.psettings.team', 'projects.psettings.tab_log'] });
    const tablist = await screen.findByRole('tablist', { name: 'الإعدادات' });
    expect(within(tablist).getAllByRole('tab').map((t) => t.textContent)).toEqual(['الفريق والأدوار', 'سجلات المشروع']);
  });

  it('FR-283: the agreed-values changes log tab shows only with its team key', async () => {
    open('/projects/p1/settings', { team: ['projects.psettings.view', 'projects.psettings.team', 'projects.psettings.tab_corrections'] });
    const tablist = await screen.findByRole('tablist', { name: 'الإعدادات' });
    expect(within(tablist).getAllByRole('tab').map((t) => t.textContent)).toEqual(['الفريق والأدوار', 'سجل تعديلات القيم المتفق عليها']);
  });

  it('a member whose role has no section at all is told so', async () => {
    open('/projects/p1/overview', { team: [] });
    expect(await screen.findByText('دورك في هذا المشروع لا يتيح أي قسم.')).toBeInTheDocument();
  });

  it('the overview needs the stages key: without it the person is told so', async () => {
    open('/projects/p1/overview', { team: ['projects.overview.view'] });
    expect(await screen.findByText('دورك في هذا المشروع لا يتيح عرض مراحله.')).toBeInTheDocument();
  });
});

describe('The stakeholders tab (FR-265)', () => {
  it('lists the people with the access wording, sends the search and the access filter to the API, and shows only the icons the role allows', async () => {
    const { calls } = open('/projects/p1/stake', { team: [projectKeyOf('stake', 'view'), projectKeyOf('stake', 'edit')], holders: [holder(), holder({ id: 's2', name: 'سلطان', email: 's@mot.example', access: 'on' })] });
    const row = await screen.findByRole('row', { name: /منى القحطاني/ });
    expect(within(row).getByText('بلا وصول')).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'تعديل' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: 'منح وصول إلى الرابط' })).toBeNull();
    expect(within(screen.getByRole('row', { name: /سلطان/ })).getByText('الرابط معطّل')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /سلطان/ })).queryByRole('button', { name: 'إرسال دعوة' })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث في أصحاب المصلحة' }), { target: { value: 'منى' } });
    await waitFor(() => expect(calls.some((u) => decodeURIComponent(u).includes('q=منى'))).toBe(true));
  });

  it('with the invitation key every person gets the invite icon (it gives a new password), enabled', async () => {
    open('/projects/p1/stake', { team: [projectKeyOf('stake', 'view'), projectKeyOf('psettings', 'client_email')], holders: [holder(), holder({ id: 's2', name: 'سلطان', email: 's@mot.example', access: 'on' })] });
    for (const name of [/منى القحطاني/, /سلطان/]) expect(within(await screen.findByRole('row', { name })).getByRole('button', { name: 'إرسال دعوة' })).toBeEnabled();
  });

  it('the stakeholder window never switches save off: saving it empty shows each problem under its field and sends nothing', async () => {
    const posted: unknown[] = [];
    server.use(http.post('*/api/projects/p1/stakeholders', async ({ request }) => { posted.push(await request.json()); return HttpResponse.json(holder(), { status: 201 }); }));
    open('/projects/p1/stake', { team: [projectKeyOf('stake', 'view'), projectKeyOf('stake', 'create')], holders: [holder()] });
    fireEvent.click(await screen.findByRole('button', { name: 'صاحب مصلحة' }));
    const dialog = await screen.findByRole('dialog');
    const save = within(dialog).getByRole('button', { name: 'حفظ' });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(await within(dialog).findByLabelText(/^الاسم/)).toHaveAccessibleDescription('يجب ألا يقل عن 2 أحرف.');
    expect(within(dialog).getByLabelText(/^الإيميل/)).toHaveAccessibleDescription('إيميل غير صحيح');
    expect(posted).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/^الاسم/), { target: { value: 'منى' } });
    fireEvent.change(within(dialog).getByLabelText(/^الإيميل/), { target: { value: 'mona@x.example' } });
    fireEvent.click(save);
    await waitFor(() => expect(posted).toEqual([expect.objectContaining({ name: 'منى', email: 'mona@x.example' })]));
  });

  it('with the grant key a person without access gets the grant icon; the add button needs the create key', async () => {
    open('/projects/p1/stake', { team: [projectKeyOf('stake', 'view'), projectKeyOf('stake', 'grant'), projectKeyOf('stake', 'create')], holders: [holder()] });
    const row = await screen.findByRole('row', { name: /منى القحطاني/ });
    expect(within(row).getByRole('button', { name: 'منح وصول إلى الرابط' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'صاحب مصلحة' })).toBeInTheDocument();
  });

  it('a person locked out of the owner link shows «Locked for now» and the unlock icon runs the call (FR-272)', async () => {
    const calls: string[] = [];
    server.use(http.post('*/api/projects/p1/stakeholders/s1/unlock', () => { calls.push('unlock'); return HttpResponse.json(holder({ access: 'on' })); }));
    open('/projects/p1/stake', { team: [projectKeyOf('stake', 'view'), projectKeyOf('stake', 'grant')], holders: [holder({ access: 'on', locked: true })] });
    const row = await screen.findByRole('row', { name: /منى القحطاني/ });
    expect(within(row).getByText('مقفل مؤقتًا')).toBeInTheDocument();
    fireEvent.click(within(row).getByRole('button', { name: 'فتح القفل' }));
    await waitFor(() => expect(calls).toEqual(['unlock']));
  });

  it('the unlock icon is hidden without the grant key and for a person who is not locked (FR-272)', async () => {
    open('/projects/p1/stake', { team: [projectKeyOf('stake', 'view')], holders: [holder({ access: 'on', locked: true }), holder({ id: 's2', name: 'سلطان', email: 's@mot.example', access: 'on' })] });
    await screen.findByRole('row', { name: /منى القحطاني/ });
    expect(screen.queryByRole('button', { name: 'فتح القفل' })).not.toBeInTheDocument();
  });
});
