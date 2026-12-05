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

  test('the welcome tour has a step for the payments tab for someone who holds its key', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((x) => x.key);
    expect(steps).toContain('project-payments');
  });
});
