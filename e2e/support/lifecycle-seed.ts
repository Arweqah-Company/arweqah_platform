import { expect, type APIRequestContext, type Page } from '@playwright/test';

const ORIGIN = { origin: 'http://localhost:4173' };
export const ROLE_NAMES = ['مدير مشروع', 'عضو فريق', 'مدير تشغيل المحفظة', 'ضبط المشاريع', 'دعم المشاريع', 'مشاهد', 'مدير قطاع التشغيل', 'الدور الثامن'] as const;

export interface Api { get: <T>(p: string) => Promise<T>; post: <T>(p: string, d?: object) => Promise<T>; put: <T>(p: string, d?: object) => Promise<T>; raw: APIRequestContext }

/** The platform's API with the signed-in cookie of the page; a call that fails stops the run with its answer. */
export function apiOf(page: Page): Api {
  const call = async <T>(method: 'get' | 'post' | 'put', path: string, data?: object): Promise<T> => {
    const res = await page.request[method](`/api${path}`, { data, headers: ORIGIN });
    expect(res.status(), `${method.toUpperCase()} ${path}: ${(await res.text()).slice(0, 200)}`).toBeLessThan(300);
    const text = await res.text();
    return (text ? JSON.parse(text) : null) as T;
  };
  return { get: (p) => call('get', p), post: (p, d) => call('post', p, d), put: (p, d) => call('put', p, d), raw: page.request };
}

export interface Person { id: string; userId: string; name: string; role: string }

const PLAN = [
  { level: 0, name: 'مرحلة التنفيذ' },
  { level: 1, name: 'مخرج التحليل' }, { level: 2, name: 'نشاط جمع المتطلبات' }, { level: 3, name: 'ورش العمل', start: '2026-12-01', end: '2026-12-15', progress: 100 }, { level: 3, name: 'وثيقة المتطلبات', start: '2026-12-10', end: '2026-12-31', progress: 60 },
  { level: 1, name: 'مخرج التصميم' }, { level: 2, name: 'نشاط التصميم' }, { level: 3, name: 'النماذج الأولية', start: '2027-01-01', end: '2027-01-31', progress: 20 }, { level: 3, name: 'اعتماد التصميم', start: '2027-02-01', end: '2027-02-10' },
  { level: 1, name: 'مخرج التطوير' }, { level: 2, name: 'نشاط البناء' }, { level: 3, name: 'الوحدات الأساسية', start: '2027-02-11', end: '2027-04-30' },
  { level: 1, name: 'مخرج الاختبار' }, { level: 2, name: 'نشاط الاختبار' }, { level: 3, name: 'اختبار القبول', start: '2027-05-01', end: '2027-05-31' },
  { level: 1, name: 'مخرج التسليم' }, { level: 2, name: 'نشاط التسليم' }, { level: 3, name: 'التدريب والتسليم', start: '2027-06-01', end: '2027-06-20' },
];

/** Eight employees, each with the platform role that lets them open projects, then the project of the lifecycle with the eight team roles. */
export async function seedPeople(api: Api, tag: string): Promise<Person[]> {
  const companies = await api.get<{ items?: { id: string }[] } | { id: string }[]>('/companies');
  const companyId = (Array.isArray(companies) ? companies : (companies.items ?? []))[0]!.id;
  const tree = await api.get<{ nodes?: { id: string; titles: { id: string }[] }[] }>('/org/tree?view=full');
  const unit = (tree.nodes ?? []).find((n) => n.titles.length > 0)!;
  const catalog = await api.get<{ permissions: { key: string }[] }[]>('/permissions/catalog');
  const keys = catalog.flatMap((g) => g.permissions.map((p) => p.key)).filter((k) => (k.startsWith('projects.') || k === 'expense_items.view') && /^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*$/.test(k));
  const role = await api.post<{ id: string }>('/roles', { nameAr: `مشارك مشاريع ${tag}`, nameEn: `Project participant ${tag}`, permissions: keys.map((key) => ({ key, scope: 'all' })) });
  const people: Person[] = [];
  for (const [i, roleName] of ROLE_NAMES.entries()) {
    const name = `${roleName} ${tag}`;
    const { employee: made } = await api.post<{ employee: { id: string; userId: string } }>('/employees', { companyId, orgNodeId: unit.id, jobTitleId: unit.titles[0]!.id, workEmail: `lc${i}${tag}@arweqah.sa`, employeeNumber: `LC${i}${tag}`, fullName: name, startDate: '2024-03-01' });
    await api.put(`/employees/${made.id}/roles`, { roleIds: [role.id] });
    people.push({ id: made.id, userId: made.userId, name, role: roleName });
  }
  return people;
}

export interface Seeded { projectId: string; deliverables: string[]; stakeholderEmail: string; stakeholderPassword: string; portalUrl: string; requests: Record<string, string>; reportId: string }

/** The whole dataset of the lifecycle through the API: plan, contract, costs, payments, changes, records, requests, chat, reports, stakeholders and the owner link. */
export async function seedProject(api: Api, people: Person[], tag: string): Promise<Seeded> {
  const me = await api.get<{ id: string }>('/me');
  const project = await api.post<{ id: string }>('/projects', { name: `مشروع الواحة (تجريبي) ${tag}`, managerUserId: people[0]!.userId, startDate: '2026-11-24', endDate: '2027-06-30' });
  const base = `/projects/${project.id}`;
  const team = await api.get<{ roles: { id: string }[]; members: { userId: string }[] }>(`${base}/members`);
  for (const [i, p] of people.entries()) if (i > 0) await api.post(`${base}/members`, { userId: p.userId, roleId: team.roles[i]!.id, startsOn: '2026-11-24' });
  void me;
  const plan = await api.put<{ rows: { id: string; level: number }[] }>(`${base}/plan`, { items: PLAN });
  const deliverables = plan.rows.filter((r) => r.level === 1).map((r) => r.id);
  await api.put(`${base}/contract`, { contractNo: 'C-2026-001', signedOn: '2026-11-20', value: 1_000_000, vatPercent: 15, party: 'شركة العميل', ourRole: 'solo' });
  const items = (await api.get<{ id: string; selectable: boolean }[]>('/expense-items')).filter((n) => n.selectable);
  for (const [i, d] of deliverables.slice(0, 3).entries()) await api.post(`${base}/costs/lines`, { deliverableId: d, lines: [{ expenseItemId: items[i * 3]!.id, planned: 10_000 * (i + 1), description: 'بند مخطط' }, { expenseItemId: items[i * 3 + 1]!.id, planned: 5_000, stage: 'due' }, { expenseItemId: items[i * 3 + 2]!.id, planned: 2_000, stage: 'spent', spent: 1_800 }] });
  await api.put(`${base}/payments`, { payments: [10, 20, 30, 25, 15].map((percent, i) => ({ name: `الدفعة ${i + 1}`, amount: percent * 10_000, dueOn: `2027-0${i + 1}-15`, deliverableIds: [deliverables[i]!] })) });
  const c1 = (await api.post<{ id: string }>(`${base}/changes`, { title: 'زيادة نطاق', requestedOn: '2026-12-01', valueImpact: 50_000, durationImpact: 10 })).id;
  await api.post(`${base}/changes/${c1}/send`);
  await api.post(`${base}/changes/${c1}/approve`);
  const c2 = (await api.post<{ id: string }>(`${base}/changes`, { title: 'تخفيض', requestedOn: '2026-12-02', valueImpact: -5_000, durationImpact: 0 })).id;
  await api.post(`${base}/changes/${c2}/send`);
  await api.post(`${base}/changes/${c2}/reject`, { reason: 'غير مناسب' });
  for (const body of [
    { type: 'risk', title: 'تأخر التوريد', probability: 5, impact: 5, category: 'schedule', mitigation: 'بديل', sharedWithOwner: true },
    { type: 'risk', title: 'نقص كفاءات', probability: 2, impact: 2, category: 'resources', mitigation: 'تدريب' },
    { type: 'dec', title: 'اعتماد المورد', status: 'open', details: 'بانتظار العرض', sharedWithOwner: true },
    { type: 'lesson', title: 'التوريد المبكر', category: 'procurement', phase: 'execution', whatHappened: 'تأخر', recommendation: 'ابدأ مبكرًا' },
    { type: 'meet', title: 'اجتماع اللجنة', kind: 'steering', decisions: ['اعتماد الخطة'], actions: [{ title: 'إرسال المحضر', dueOn: '2026-12-20', done: false }] },
    { type: 'corr', title: 'خطاب الجهة', kind: 'mail' },
  ]) await api.post(`${base}/records`, body);
  await api.post(`${base}/targets`, { name: 'تنفيذ الورش', kind: 'support', indicator: 'ورش منفذة', unit: 'ورشة', targetValue: 12 });
  // The owner party: a link with notices, one person with a password.
  const link = await api.post<{ url: string }>(`${base}/owner-link`);
  await api.put(`${base}/owner-link/shares`, { sections: ['plan', 'payments', 'costs', 'files', 'risks', 'targets', 'reports', 'chats'] });
  const email = `client${tag}@example.com`;
  const person = await api.post<{ id: string }>(`${base}/stakeholders`, { name: 'مندوب العميل', email });
  const stakeholderPassword = (await api.post<{ password: string }>(`${base}/stakeholders/${person.id}/access`)).password;
  // Requests: every state.
  const due = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
  const mk = (over: object) => api.post<{ id: string }>(`${base}/requests`, { title: 'طلب', description: 'تفاصيل الطلب', dueAt: due(3), ...over }).then((r) => r.id);
  const approval = await mk({ type: 'approval', title: 'اعتماد التصميم' });
  await api.post(`${base}/requests/${approval}/advance`);
  const info = await mk({ type: 'info', title: 'أرسلوا الشعار' });
  const recorded = await mk({ type: 'approval', title: 'اعتماد الألوان' });
  await api.post(`${base}/requests/${recorded}/advance`);
  await api.post(`${base}/requests/${recorded}/respond`, { decision: 'reject', via: 'phone', note: 'يلزم تعديل الألوان' });
  const cancelled = await mk({ type: 'info', title: 'طلب ملغى' });
  await api.post(`${base}/requests/${cancelled}/cancel`, { reason: 'لا حاجة' });
  await mk({ type: 'info', title: 'طلب متأخر', dueAt: due(-2) });
  // Chat.
  const first = (await api.post<{ id: string }>(`${base}/chat/project/messages`, { body: 'بداية المشروع' })).id;
  await api.post(`${base}/chat/project/messages`, { body: 'رد على البداية', parentId: first });
  await api.put(`${base}/chat/project/messages/${first}/share`, { shared: true });
  // Reports: one draft, one issued and shared.
  const settings = await api.get<{ ownerSections: string[] }>(`${base}/report-settings`);
  await api.put(`${base}/report-settings`, { ...settings, ownerSections: ['payments', 'changes', 'attachments'] });
  const reportId = (await api.post<{ id: string }>(`${base}/reports`, { periodFrom: '2026-12-01', periodTo: '2026-12-07' })).id;
  await api.put(`${base}/reports/${reportId}`, { periodFrom: '2026-12-01', periodTo: '2026-12-07', declaredStatus: 'at_risk', summary: 'تقدم جيد مع مخاطر توريد', sharedWithOwner: true, sections: { on: ['payments', 'costs', 'changes', 'lessons'], comments: { risks: 'خطر التوريد' }, extra: [{ title: 'ملخص الورش', body: 'ورشتان' }], files: [] } });
  await api.post(`${base}/reports/${reportId}/issue`);
  await api.post(`${base}/reports`, { periodFrom: '2026-12-08', periodTo: '2026-12-14' });
  return { projectId: project.id, deliverables, stakeholderEmail: email.toLowerCase(), stakeholderPassword, portalUrl: link.url, requests: { approval, info, recorded, cancelled }, reportId };
}
