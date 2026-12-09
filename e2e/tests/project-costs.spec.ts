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
  const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('costs')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  const id = ((await made.json()) as { id: string }).id;
  expect((await page.request.put(`/api/projects/${id}/plan`, { headers: ORIGIN, data: PLAN })).ok()).toBe(true);
  return id;
}

test.describe('Project costs: budget lines, stages and statistics (FR-270)', () => {
  test('a budget line is added from the form, shown with the figures, moved to a stage, seen in the statistics, and the page is accessible', async ({ page }) => {
    const id = await projectWithPlan(page);
    await page.goto(`/projects/${id}/costs`);
    await expect(page.getByText('قيمة العقد (قبل الضريبة)')).toBeVisible();
    await page.getByRole('button', { name: /بنود ميزانية/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('المخرج *').click();
    await page.getByRole('option', { name: /مخرج أول/ }).click();
    await dialog.getByLabel('البند', { exact: true }).click();
    await page.getByRole('option').first().click();
    await dialog.getByLabel('المخطط شامل الضريبة (ر.س) *').fill('1500');
    await dialog.getByLabel('وصف البند').fill('حجز قاعة الورش');
    await dialog.getByRole('button', { name: 'حفظ البنود' }).click();
    await expect(page.getByText('حجز قاعة الورش')).toBeVisible();
    await expect(page.getByText(/الإجمالي \(1 بند/)).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByText('حجز قاعة الورش').click();
    await page.getByRole('dialog').getByLabel('المرحلة').click();
    await page.getByRole('option', { name: 'مستحق الصرف' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حفظ', exact: true }).click();
    await expect(page.getByRole('group', { name: 'تصفية بالمرحلة' }).getByRole('button', { name: /مستحق الصرف/ })).toContainText('1');
    await page.getByRole('tab', { name: 'بنود الصرف' }).click();
    await expect(page.getByText('100.0%')).toBeVisible();
    await page.getByRole('tab', { name: 'الميزانية' }).click();
    await page.getByRole('button', { name: 'حسب المخرج' }).click();
    await expect(page.getByText('توزيع الميزانية حسب المجموعة')).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByRole('tab', { name: 'حسب الشهر' }).click();
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('the welcome tour has a step for the costs tab for someone who holds its key', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((x) => x.key);
    expect(steps).toContain('project-costs');
  });
});
