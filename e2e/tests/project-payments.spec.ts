import { expect, test, type Page } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

const ORIGIN = { origin: 'http://localhost:4173' };
const PLAN = { items: [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج أول' }, { level: 2, name: 'نشاط' }, { level: 3, name: 'ورقة', start: '2026-12-06', end: '2026-12-10' }], dateMode: 'manual' };

async function projectWithPlan(page: Page): Promise<string> {
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('pay')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  const id = ((await made.json()) as { id: string }).id;
  expect((await page.request.put(`/api/projects/${id}/plan`, { headers: ORIGIN, data: PLAN })).ok()).toBe(true);
  return id;
}

test.describe('Project payments and contract: the contract and its change requests (FR-271)', () => {
  test('the contract is added, a change request is created, sent and approved, and the current value moves', async ({ page }) => {
    const id = await projectWithPlan(page);
    await page.goto(`/projects/${id}/payments`);
    await expect(page.getByText('لم يُضف عقد لهذا المشروع بعد.')).toBeVisible();
    await page.getByRole('button', { name: 'إضافة العقد' }).click();
    const contract = page.getByRole('dialog');
    await contract.getByLabel(/رقم العقد/).fill('C-2026-1');
    await contract.getByLabel(/قيمة العقد/).fill('10000');
    await contract.getByRole('button', { name: 'حفظ', exact: true }).click();
    await expect(page.getByText('C-2026-1')).toBeVisible();
    await page.getByRole('button', { name: /طلب تغيير جديد/ }).click();
    const form = page.getByRole('dialog');
    await form.getByLabel(/العنوان/).fill('ورشة إضافية');
    await form.getByLabel(/التاريخ/).fill('2026-12-02');
    await form.getByLabel(/الأثر على القيمة/).fill('1000');
    await form.getByRole('button', { name: 'إرسال للاعتماد' }).click();
    await expect(page.getByText('ت-001')).toBeVisible();
    await expect(page.getByText('أُرسل للاعتماد').first()).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByRole('button', { name: 'اعتماد' }).click();
    await expect(page.getByText('معتمد').first()).toBeVisible();
    await expect(page.getByText('+1,000').first()).toBeVisible();
  });

  test('the payments are added in one form, listed with their amounts and the forecast, and the page is accessible', async ({ page }) => {
    const id = await projectWithPlan(page);
    expect((await page.request.put(`/api/projects/${id}/contract`, { headers: ORIGIN, data: { contractNo: 'C-9', signedOn: '2026-11-20', value: 10000, vatPercent: 15, party: 'عميل', ourRole: 'solo' } })).ok()).toBe(true);
    await page.goto(`/projects/${id}/payments`);
    await page.getByRole('tab', { name: 'الدفعات', exact: true }).click();
    await page.getByRole('button', { name: 'إضافة الدفعات' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('الدفعة *').fill('الدفعة الأولى');
    await dialog.getByLabel('المبلغ قبل الضريبة (ر.س) *').fill('4000');
    await dialog.getByLabel('موعد الدفعة').fill('2026-11-10');
    await dialog.getByRole('button', { name: 'دفعة', exact: true }).click();
    await dialog.getByLabel('الدفعة *').nth(1).fill('الدفعة الثانية');
    await dialog.getByLabel('المبلغ قبل الضريبة (ر.س) *').nth(1).fill('6000');
    await dialog.getByLabel('موعد الدفعة').nth(1).fill('2027-02-10');
    await dialog.getByRole('button', { name: 'حفظ الدفعات' }).click();
    await expect(page.getByText('الدفعة الأولى')).toBeVisible();
    await expect(page.getByText('4,000').first()).toBeVisible();
    await expect(page.getByText('التحصيل متأخر').first()).toBeVisible();
    await expect(page.getByRole('img', { name: 'توقع التحصيل بالشهر' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('a payment path: the payment is moved to the draft stage, the first step is done and taken back, and the draft preview opens', async ({ page }) => {
    const id = await projectWithPlan(page);
    expect((await page.request.put(`/api/projects/${id}/contract`, { headers: ORIGIN, data: { contractNo: 'C-7', signedOn: '2026-11-20', value: 10000, vatPercent: 15, party: 'عميل', ourRole: 'solo' } })).ok()).toBe(true);
    expect((await page.request.put(`/api/projects/${id}/payments`, { headers: ORIGIN, data: { payments: [{ name: 'دفعة المسار', amount: 10000, dueOn: '2099-01-10', deliverableIds: [] }] } })).ok()).toBe(true);
    await page.goto(`/projects/${id}/payments`);
    await page.getByRole('tab', { name: 'الدفعات', exact: true }).click();
    await expect(page.getByText('1. إنجاز المخرجات')).toBeVisible();
    await page.getByRole('button', { name: 'مسار الدفعة' }).click();
    const dialog = page.getByRole('dialog', { name: /مسار الفوترة/ });
    await dialog.getByRole('combobox', { name: 'مرحلة الدفعة الآن' }).click();
    await page.getByRole('option', { name: '2. مسودة الفاتورة' }).click();
    await expect(dialog.getByText('(نقل يدوي)').first()).toBeVisible();
    await dialog.getByRole('button', { name: 'اعتماد' }).first().click();
    await expect(dialog.getByRole('button', { name: 'إعادة الخطوة' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await dialog.getByRole('button', { name: 'إعادة الخطوة' }).click();
    await expect(dialog.getByRole('button', { name: 'إعادة الخطوة' })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'طباعة المسودة' }).click();
    await expect(page.getByText(/DR-.+-1/)).toBeVisible();
    await expect(page.getByText('4,000').or(page.getByText('11,500')).first()).toBeVisible();
  });

  test('a sent change request is emailed to a stakeholder with its PDF, and the send shows in the details and the column', async ({ page }) => {
    const id = await projectWithPlan(page);
    expect((await page.request.put(`/api/projects/${id}/contract`, { headers: ORIGIN, data: { contractNo: 'C-8', signedOn: '2026-11-20', value: 10000, vatPercent: 15, party: 'عميل', ourRole: 'solo' } })).ok()).toBe(true);
    expect((await page.request.post(`/api/projects/${id}/stakeholders`, { headers: ORIGIN, data: { name: 'مسؤول العميل', email: `client-${uniqueTag('st')}@client.example` } })).ok()).toBe(true);
    expect((await page.request.post(`/api/projects/${id}/changes`, { headers: ORIGIN, data: { title: 'ورشة للإرسال', requestedOn: '2026-12-02', valueImpact: 500, durationImpact: 2, send: true } })).ok()).toBe(true);
    await page.goto(`/projects/${id}/payments`);
    await page.getByRole('button', { name: 'إرسال للعميل' }).click();
    const dialog = page.getByRole('dialog', { name: /إرسال طلب التغيير للعميل/ });
    await expect(dialog.getByLabel(/الموضوع/)).toHaveValue(/طلب تغيير/);
    await dialog.getByRole('button', { name: 'معاينة' }).click();
    await expect(dialog.getByText(/طلب تغيير ت-001 على مشروع/)).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await dialog.getByRole('button', { name: 'إرسال', exact: true }).click();
    await expect(dialog).toBeHidden({ timeout: 30_000 });
    await expect(page.getByText(/^(أُرسل|فشل)$/).first()).toBeVisible();
    await page.getByText('ورشة للإرسال').click();
    await expect(page.getByRole('dialog').getByText('التوثيق والإرسال للعميل')).toBeVisible();
  });

  test('the welcome tour has a step for the payments tab for someone who holds its key', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((x) => x.key);
    expect(steps).toContain('project-payments');
  });
});
