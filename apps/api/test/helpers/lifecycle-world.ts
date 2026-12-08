import { CorePermission, type PlanDto, type ProjectTeamDto } from '@arweqah-platform/shared';
import { ExpenseItemsDefaultsService } from '../../src/modules/expense-items/application/services/expense-items-defaults.service';
import { due } from './project-request-fixtures';
import { projectWorld } from './project-world';
import type { useTestApp } from '../setup/test-app';

export const ROLE_NAMES = ['مدير مشروع', 'عضو فريق', 'مدير تشغيل المحفظة', 'ضبط المشاريع', 'دعم المشاريع', 'مشاهد', 'مدير قطاع التشغيل', 'الدور الثامن'] as const;

const PLAN = {
  items: [
    { level: 0, name: 'مرحلة التنفيذ' },
    { level: 1, name: 'مخرج التحليل' }, { level: 2, name: 'نشاط جمع المتطلبات' }, { level: 3, name: 'ورش العمل', start: '2026-12-01', end: '2026-12-15', progress: 100 }, { level: 3, name: 'وثيقة المتطلبات', start: '2026-12-10', end: '2026-12-31', progress: 60 },
    { level: 1, name: 'مخرج التصميم' }, { level: 2, name: 'نشاط التصميم' }, { level: 3, name: 'النماذج الأولية', start: '2027-01-01', end: '2027-01-31', progress: 20 }, { level: 3, name: 'اعتماد التصميم', start: '2027-02-01', end: '2027-02-10' },
    { level: 1, name: 'مخرج التطوير' }, { level: 2, name: 'نشاط البناء' }, { level: 3, name: 'الوحدات الأساسية', start: '2027-02-11', end: '2027-04-30' },
    { level: 1, name: 'مخرج الاختبار' }, { level: 2, name: 'نشاط الاختبار' }, { level: 3, name: 'اختبار القبول', start: '2027-05-01', end: '2027-05-31' },
    { level: 1, name: 'مخرج التسليم' }, { level: 2, name: 'نشاط التسليم' }, { level: 3, name: 'التدريب والتسليم', start: '2027-06-01', end: '2027-06-20' },
  ],
};

/** One project with the eight seeded roles, one person in each, an outsider, and data in every area: what the lifecycle suites start from. */
export async function lifecycleWorld(t: ReturnType<typeof useTestApp>) {
  await t.app.get(ExpenseItemsDefaultsService).ensure();
  const world = await projectWorld(t, 'مشروع الواحة (تجريبي)', [CorePermission.ExpenseItemsView, CorePermission.ProjectsRequestsView]);
  const { agent, base, manager } = world;
  const team = (await agent.get(`${base}/members`).expect(200)).body as ProjectTeamDto;
  const grants = [CorePermission.ProjectsView, CorePermission.ProjectsOverviewView, CorePermission.ProjectsRequestsView, CorePermission.ExpenseItemsView].map((key) => ({ key, scope: 'all' as const }));
  const people = [] as { user: { id: string }; agent: Awaited<ReturnType<typeof t.factories.signIn>>; role: string }[];
  for (let i = 0; i < 8; i += 1) {
    if (i === 0) { people.push({ user: manager, agent, role: ROLE_NAMES[0] }); continue; }
    const user = await t.factories.user({ grants });
    await agent.post(`${base}/members`).send({ userId: user.id, roleId: team.roles[i]!.id, startsOn: '2026-11-24' }).expect(201);
    people.push({ user, agent: await t.factories.signIn(user), role: ROLE_NAMES[i]! });
  }
  const outsider = await t.factories.signIn(await t.factories.user({ grants }));
  const plan = (await agent.put(`${base}/plan`).send(PLAN).expect(200)).body as PlanDto;
  const deliverables = plan.rows.filter((r) => r.level === 1);
  return { ...world, people, outsider, plan, deliverables, due };
}
