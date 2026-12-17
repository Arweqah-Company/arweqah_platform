import { projectKeyOf } from '@arweqah-platform/shared';
import { writeFileSync, mkdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PROJECT_ROLE_DEFAULT_KEYS } from '../src/modules/project-roles/domain/rules/project-role-default-keys';
import { CONTRACT } from './helpers/project-contract-fixtures';
import { lifecycleWorld, ROLE_NAMES } from './helpers/lifecycle-world';
import { due, PNG } from './helpers/project-request-fixtures';
import { useTestApp } from './setup/test-app';

const FINDINGS: string[] = [];
const note = (text: string) => FINDINGS.push(text);
/** A call that must succeed: a failure is written down as a finding and the run goes on. */
const chk = (res: { status: number; body: unknown; req: { method: string; path: string } }): void => { if (res.status >= 400) note(`${res.req.method} ${res.req.path} أعاد ${res.status}: ${JSON.stringify(res.body).slice(0, 140)}`); };

describe('Project lifecycle: eight roles, one project, every area (plan §29)', () => {
  const t = useTestApp();

  it('S0/S10: the eight roles each reach exactly what their keys allow; an outsider reaches nothing', async () => {
    const w = await lifecycleWorld(t);
    const { base, agent, deliverables } = w;
    // Base data the probes work on.
    await agent.put(`${base}/contract`).send(CONTRACT).expect(204);
    const request = async (over: Record<string, unknown> = {}) => (await agent.post(`${base}/requests`).send({ type: 'info', title: 'طلب للفحص', dueAt: due(), ...over }).expect(201)).body.id as string;
    const reportId = (await agent.post(`${base}/reports`).send({ periodFrom: '2026-12-01', periodTo: '2026-12-07' }).expect(201)).body.id as string;
    const items = ((await agent.get('/api/expense-items').expect(200)).body as { id: string; selectable: boolean }[]).filter((n) => n.selectable);
    const code = ((await agent.get(`${base}/files`).expect(200)).body as { documents: { code: string }[] }).documents[0]!.code;
    let spare = 0;
    const settings = (await agent.get(`${base}/report-settings`).expect(200)).body as object;
    const probes: { key: string; run: (a: typeof agent) => Promise<{ status: number }> }[] = [
      { key: 'requests.create', run: (a) => a.post(`${base}/requests`).send({ type: 'info', title: 'من الدور', dueAt: due() }) },
      { key: 'requests.advance', run: async (a) => a.post(`${base}/requests/${await request({ type: 'approval' })}/advance`) },
      { key: 'requests.record_owner_reply', run: async (a) => a.post(`${base}/requests/${await request()}/respond`).send({ decision: 'accept', via: 'phone' }) },
      { key: 'requests.change_due', run: async (a) => a.put(`${base}/requests/${await request()}/due`).send({ dueAt: due(), reason: 'سبب كافٍ' }) },
      { key: 'requests.cancel', run: async (a) => a.post(`${base}/requests/${await request()}/cancel`).send({ reason: 'x' }) },
      { key: 'requests.delete', run: async (a) => a.delete(`${base}/requests/${await request()}`) },
      { key: 'records.risk_create', run: (a) => a.post(`${base}/records`).send({ type: 'risk', title: 'خطر', probability: 3, impact: 3, category: 'schedule', mitigation: 'x' }) },
      { key: 'records.dec_create', run: (a) => a.post(`${base}/records`).send({ type: 'dec', title: 'قرار', status: 'open', details: 'x' }) },
      { key: 'records.lesson_create', run: (a) => a.post(`${base}/records`).send({ type: 'lesson', title: 'درس', category: 'procurement', phase: 'execution', whatHappened: 'x', recommendation: 'y' }) },
      { key: 'records.corr_create', run: (a) => a.post(`${base}/records`).send({ type: 'corr', title: 'خطاب', kind: 'mail' }) },
      { key: 'costs.budget_add', run: (a) => a.post(`${base}/costs/lines`).send({ deliverableId: deliverables[0]!.id, lines: [{ expenseItemId: items[spare++]!.id, planned: 500 }] }) },
      { key: 'payments.edit_contract', run: (a) => a.put(`${base}/contract`).send(CONTRACT) },
      { key: 'payments.chg_create', run: (a) => a.post(`${base}/changes`).send({ title: 'تغيير', requestedOn: '2026-12-01', valueImpact: 1000, durationImpact: 1 }) },
      { key: 'payments.pays_edit', run: (a) => a.put(`${base}/payments`).send({ payments: [{ name: 'دفعة', amount: 10_000 }] }) },
      { key: 'reports.create', run: (a) => a.post(`${base}/reports`).send({ periodFrom: '2026-12-08', periodTo: '2026-12-14' }) },
      { key: 'reports.settings', run: (a) => a.put(`${base}/report-settings`).send(settings) },
      { key: 'reports.issue', run: (a) => a.post(`${base}/reports/${reportId}/issue`) },
      { key: 'chat.write', run: (a) => a.post(`${base}/chat/project/messages`).send({ body: 'رسالة' }) },
      { key: 'chat.mark_read', run: (a) => a.post(`${base}/chat/read-all`) },
      { key: 'stake.create', run: (a) => a.post(`${base}/stakeholders`).send({ name: 'ممثل', email: 'x@example.com' }) },
      { key: 'targets.create', run: (a) => a.post(`${base}/targets`).send({ name: 'هدف', kind: 'support', indicator: 'مؤشر', unit: 'وحدة', targetValue: 5 }) },
      { key: 'psettings.team_add', run: (a) => a.post(`${base}/members`).send({ userId: '00000000-0000-4000-8000-000000000001', roleId: '00000000-0000-4000-8000-000000000001', startsOn: '2026-12-01' }) },
      { key: 'psettings.client_link', run: (a) => a.post(`${base}/owner-link`) },
      { key: 'files.add_link', run: (a) => a.post(`${base}/files/documents/${code}`).send({ url: 'https://example.com/x' }) },
    ];
    const rows: string[] = [];
    for (const probe of probes) {
      for (const [i, person] of w.people.entries()) {
        const holds = PROJECT_ROLE_DEFAULT_KEYS[i]!.includes(projectKeyOf(probe.key.split('.')[0]!, probe.key.split('.')[1]!));
        const status = (await probe.run(person.agent)).status;
        const allowed = status !== 403;
        if (allowed !== holds) { note(`مفتاح ${probe.key}: الدور «${ROLE_NAMES[i]}» ${holds ? 'يملكه لكن حصل على 403' : 'لا يملكه لكن لم يُرفض'} (الحالة ${status})`); rows.push(`${probe.key} ${ROLE_NAMES[i]} ${status}`); }
      }
      expect((await probe.run(w.outsider)).status, `${probe.key}: خارج الفريق`).toBe(403);
    }
    mkdirSync('../../docs/lifecycle-run', { recursive: true });
    writeFileSync('../../docs/lifecycle-run/findings-keys.json', JSON.stringify({ findings: FINDINGS, mismatches: rows }, null, 2));
    expect(FINDINGS, FINDINGS.join('\n')).toEqual([]);
    void PNG;
  }, 600_000);

  it('S1-S9: full dataset in every area; figures stay consistent across tabs, the owner copy and the frozen report', async () => {
    const w = await lifecycleWorld(t);
    const costs = await budgetAndPayments(w);
    await changesRecordsRequestsChat(w);
    await reportsFrozenAfterIssue(w, costs);
    mkdirSync('../../docs/lifecycle-run', { recursive: true });
    writeFileSync('../../docs/lifecycle-run/findings-flows.json', JSON.stringify({ findings: FINDINGS }, null, 2));
    expect(FINDINGS, FINDINGS.join('\n')).toEqual([]);
  }, 600_000);

  it('S11: bad values in every field of the main forms never end in a server error (500)', async () => {
    const w = await lifecycleWorld(t);
    const errors = await fuzzForms(w);
    for (const e of errors) note(e);
    writeFileSync('../../docs/lifecycle-run/findings-fuzz.json', JSON.stringify({ errors }, null, 2));
    expect(errors, errors.slice(0, 20).join('\n')).toEqual([]);
  }, 900_000);
});

type World = Awaited<ReturnType<typeof lifecycleWorld>>;
type Costs = { figures: { budget: number; spent: number; due: number; remaining: number } };

async function budgetAndPayments(w: World): Promise<Costs> {
    const { base, agent, deliverables } = w;
    await agent.put(`${base}/contract`).send(CONTRACT).expect(chk);
    const items = ((await agent.get('/api/expense-items').expect(chk)).body as { id: string; selectable: boolean }[]).filter((n) => n.selectable);
    // Budget: planned, due, spent lines over three deliverables.
    for (const [i, d] of deliverables.slice(0, 3).entries()) await agent.post(`${base}/costs/lines`).send({ deliverableId: d.id, lines: [{ expenseItemId: items[i * 3]!.id, planned: 10_000 * (i + 1) }, { expenseItemId: items[i * 3 + 1]!.id, planned: 5_000, stage: 'due' }, { expenseItemId: items[i * 3 + 2]!.id, planned: 2_000, stage: 'spent', spent: 1_800 }] }).expect(chk);
    const costs = (await agent.get(`${base}/costs`).expect(chk)).body as { figures: { budget: number; spent: number; due: number; remaining: number } };
    if (costs.figures.budget !== 10_000 + 20_000 + 30_000 + 15_000 + 6_000) note(`الميزانية الإجمالية ${costs.figures.budget} لا تساوي مجموع الأسطر`);
    // Payments: five payments summing to 100%.
    await agent.put(`${base}/payments`).send({ payments: [10, 20, 30, 25, 15].map((percent, i) => ({ name: `الدفعة ${i + 1}`, amount: percent * 1_000, dueOn: `2027-0${i + 1}-15`, deliverableIds: [deliverables[i]!.id] })) }).expect(chk);
    const pay = (await agent.get(`${base}/payments`).expect(chk)).body as { totalPercent: number; contractValue: number; payments: { amount: number }[] };
    if (pay.totalPercent !== 100) note(`مجموع نسب الدفعات ${pay.totalPercent}`);
    if (pay.payments.reduce((a, p) => a + p.amount, 0) !== pay.contractValue) note('مجموع مبالغ الدفعات لا يساوي قيمة العقد');
    return costs;
}

async function changesRecordsRequestsChat(w: World): Promise<void> {
    const { base, agent } = w;
    // Change requests: one approved, one rejected.
    const c1 = (await agent.post(`${base}/changes`).send({ title: 'زيادة نطاق', requestedOn: '2026-12-01', valueImpact: 50_000, durationImpact: 10 }).expect(chk)).body?.id as string;
    await agent.post(`${base}/changes/${c1}/send`).expect(chk);
    await agent.post(`${base}/changes/${c1}/approve`).expect(chk);
    const c2 = (await agent.post(`${base}/changes`).send({ title: 'تخفيض', requestedOn: '2026-12-02', valueImpact: -5_000, durationImpact: 0 }).expect(chk)).body?.id as string;
    await agent.post(`${base}/changes/${c2}/send`).expect(chk);
    await agent.post(`${base}/changes/${c2}/reject`).send({ reason: 'غير مناسب' }).expect(chk);
    // Records: every kind.
    for (const body of [
      { type: 'risk', title: 'تأخر التوريد', probability: 5, impact: 5, category: 'schedule', mitigation: 'بديل', sharedWithOwner: true },
      { type: 'risk', title: 'نقص كفاءات', probability: 2, impact: 2, category: 'resources', mitigation: 'تدريب' },
      { type: 'dec', title: 'اعتماد المورد', status: 'open', details: 'بانتظار العرض', sharedWithOwner: true },
      { type: 'lesson', title: 'التوريد المبكر', category: 'procurement', phase: 'execution', whatHappened: 'تأخر', recommendation: 'ابدأ مبكرًا' },
      { type: 'meet', title: 'اجتماع اللجنة', kind: 'steering', decisions: ['اعتماد الخطة'], actions: [{ title: 'إرسال المحضر', dueOn: '2026-12-20', done: false }] },
      { type: 'corr', title: 'خطاب الجهة', kind: 'mail' },
    ]) { const r = await agent.post(`${base}/records`).send(body); if (r.status !== 201) note(`إنشاء سجل ${body.type} أعاد ${r.status}: ${JSON.stringify(r.body).slice(0, 120)}`); }
    // Requests: both directions and states.
    const mk = async (over: Record<string, unknown>) => (await agent.post(`${base}/requests`).send({ title: 'طلب', dueAt: due(), description: 'تفاصيل', ...over }).expect(chk)).body?.id as string;
    const a = await mk({ type: 'approval', title: 'اعتماد التصميم' });
    await agent.post(`${base}/requests/${a}/advance`).expect(chk);
    await agent.post(`${base}/requests/${a}/respond`).send({ decision: 'reject', via: 'phone', note: 'يلزم تعديل الألوان' }).expect(chk);
    const b = await mk({ type: 'info', title: 'أرسلوا الشعار' });
    await agent.post(`${base}/requests/${b}/respond`).send({ decision: 'accept', via: 'meeting' }).expect(chk);
    await mk({ type: 'info', title: 'طلب ملغى' }).then((id) => agent.post(`${base}/requests/${id}/cancel`).send({ reason: 'لا حاجة' }).expect(chk));
    // Chat.
    const thread = (await agent.post(`${base}/chat/project/messages`).send({ body: 'بداية المشروع' }).expect(chk)).body?.id as string;
    await agent.post(`${base}/chat/project/messages`).send({ body: 'رد', parentId: thread }).expect(chk);
    await agent.put(`${base}/chat/project/messages/${thread}/share`).send({ shared: true }).expect(chk);
}

async function reportsFrozenAfterIssue(w: World, costs: Costs): Promise<void> {
    const { base, agent } = w;
    // Reports.
    const rid = (await agent.post(`${base}/reports`).send({ periodFrom: '2026-12-01', periodTo: '2026-12-07' }).expect(chk)).body?.id as string;
    const settings = (await agent.get(`${base}/report-settings`).expect(chk)).body as { ownerSections: string[] };
    await agent.put(`${base}/report-settings`).send({ ...settings, ownerSections: ['payments', 'changes', 'attachments'] }).expect(chk);
    const file = (await agent.post('/api/files').attach('file', PNG, 'minutes.png').expect(chk)).body as { id: string };
    await agent.put(`${base}/reports/${rid}`).send({ periodFrom: '2026-12-01', periodTo: '2026-12-07', declaredStatus: 'at_risk', summary: 'تقدم جيد مع مخاطر توريد', sharedWithOwner: true, sections: { on: ['payments', 'costs', 'changes', 'lessons', 'attachments'], comments: { risks: 'خطر التوريد' }, extra: [{ title: 'ملخص الورش', body: 'ورشتان' }], files: [{ fileId: file.id, name: 'x' }] } }).expect(chk);
    const issued = (await agent.post(`${base}/reports/${rid}/issue`).expect(chk)).body as { figures: { extras: { costs?: { budget: number } } } };
    if (issued.figures.extras.costs?.budget !== costs.figures.budget) note('لقطة التقرير: ميزانية التكاليف لا تطابق صفحة التكاليف');
    // The plan moves after issue: the issued report must not.
    const plan = (await agent.get(`${base}/plan`).expect(chk)).body as { rows: { id: string; level: number; progress: number }[] };
    const leaf = plan.rows.find((r) => r.level === 3 && r.progress === 0)!;
    await agent.put(`${base}/plan/items/${leaf.id}/progress`).send({ progress: 100 }).expect(chk);
    const again = (await agent.get(`${base}/reports/${rid}`).expect(chk)).body as { figures: { progress: number } };
    const live = (await agent.post(`${base}/reports`).send({ periodFrom: '2026-12-08', periodTo: '2026-12-14' }).expect(chk)).body as { figures: { progress: number } };
    if (again.figures.progress === live.figures.progress) note('التقرير الصادر تغيّرت أرقامه بعد تعديل الخطة (لم يُجمَّد)');
    // The owner copy has no costs or lessons.
    const owner = (await agent.get(`${base}/reports/${rid}?version=owner`).expect(chk)).body as { figures: { extras: Record<string, unknown> }; sections: { on: string[] } };
    if (owner.figures.extras.costs || owner.figures.extras.lessons || owner.sections.on.includes('costs')) note('نسخة الجهة تحمل التكاليف أو الدروس');
}

async function fuzzForms(w: World): Promise<string[]> {
    const { base, agent, deliverables } = w;
    await agent.put(`${base}/contract`).send(CONTRACT);
    const items = ((await agent.get('/api/expense-items').expect(200)).body as { id: string; selectable: boolean }[]).filter((n) => n.selectable);
    const req = (await agent.post(`${base}/requests`).send({ type: 'approval', title: 'ط', dueAt: due(), description: '' })).body.id as string;
    const report = (await agent.post(`${base}/reports`).send({ periodFrom: '2026-12-01', periodTo: '2026-12-07' })).body.id as string;
    const targets: [string, string, Record<string, unknown>][] = [
      ['post', `${base}/requests`, { type: 'info', title: 'عنوان', dueAt: due(), description: 'x' }],
      ['put', `${base}/requests/${req}`, { title: 'جديد', description: '', priority: 'high' }],
      ['put', `${base}/requests/${req}/due`, { dueAt: due(), reason: 'سبب كافٍ' }],
      ['post', `${base}/requests/${req}/respond`, { decision: 'reject', via: 'phone', note: 'سبب' }],
      ['post', `${base}/requests/${req}/messages`, { body: 'رسالة', onBehalf: false }],
      ['post', `${base}/records`, { type: 'risk', title: 'خطر', probability: 3, impact: 3, category: 'schedule', mitigation: 'x' }],
      ['post', `${base}/records`, { type: 'dec', title: 'قرار', status: 'open', details: 'x' }],
      ['post', `${base}/records`, { type: 'meet', title: 'اجتماع', kind: 'steering', decisions: ['a'], actions: [{ title: 'b', dueOn: '2026-12-20', done: false }] }],
      ['post', `${base}/costs/lines`, { deliverableId: deliverables[0]!.id, lines: [{ expenseItemId: items[0]!.id, planned: 100 }] }],
      ['put', `${base}/payments`, { payments: [{ name: 'دفعة', amount: 50_000, dueOn: '2027-01-01' }] }],
      ['post', `${base}/changes`, { title: 'تغيير', requestedOn: '2026-12-01', valueImpact: 100, durationImpact: 1 }],
      ['put', `${base}/contract`, CONTRACT],
      ['put', `${base}/reports/${report}`, { periodFrom: '2026-12-01', periodTo: '2026-12-07', declaredStatus: 'on_track', summary: 'ملخص', sharedWithOwner: false, sections: { on: [], comments: {}, extra: [], files: [] } }],
      ['post', `${base}/chat/project/messages`, { body: 'رسالة' }],
      ['post', `${base}/stakeholders`, { name: 'ممثل', email: 'a@example.com' }],
      ['post', `${base}/targets`, { name: 'هدف', kind: 'support', indicator: 'مؤشر', unit: 'وحدة', targetValue: 5 }],
      ['post', `${base}/report-builder/run`, { source: 'plan', columns: ['name'], filters: [], sort: [] }],
      ['put', `${base}/plan`, { items: [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج' }] }],
    ];
    const bad: unknown[] = [null, '', ' ', 'x'.repeat(6000), -1, 0, 1e15, 1.5, 'abc', "'; DROP TABLE projects; --", '<script>alert(1)</script>', '😀'.repeat(50), {}, [], [null], { a: { b: 1 } }, true, '2026-13-45', '00000000-0000-0000-0000-000000000000', 'not-a-uuid', '\u0000', '\\'];
    const errors: string[] = [];
    const call = (method: string, path: string, payload: object) => (agent as unknown as Record<string, (p: string) => { send: (b: object) => Promise<{ status: number }> }>)[method]!(path).send(payload);
    const cases = targets.flatMap(([method, path, body]) => Object.keys(body).flatMap((field) => bad.map((value) => ({ method, path, body, field, value }))));
    for (const c of cases) {
      const res = await call(c.method, c.path, { ...c.body, [c.field]: c.value });
      if (res.status >= 500) errors.push(`${c.method.toUpperCase()} ${c.path.replace(base, '')} ${c.field}=${JSON.stringify(c.value).slice(0, 30)} → ${res.status}`);
    }
    return errors;
}
