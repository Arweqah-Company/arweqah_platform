import { expect, test, type Page } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

const ORIGIN = { origin: 'http://localhost:4173' };

async function project(page: Page): Promise<string> {
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('records')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  return ((await made.json()) as { id: string }).id;
}

test.describe('Project records: risks, decisions, lessons and correspondence (FR-273)', () => {
  test('a risk is added, shown with its grade, closed with an outcome, and the pages are accessible', async ({ page }) => {
    const id = await project(page);
    await page.goto(`/projects/${id}/records`);
    await expect(page.getByText('لا توجد سجلات بعد.')).toBeVisible();
    await page.getByRole('button', { name: 'إضافة سجل' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/^العنوان/).fill('تأخر توريد الأجهزة');
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('تأخر توريد الأجهزة', { exact: true })).toBeVisible();
    await expect(page.getByText('متوسط')).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByText('تأخر توريد الأجهزة', { exact: true }).click();
    await page.getByRole('button', { name: 'إغلاق الخطر' }).click();
    await page.getByRole('dialog').getByLabel(/^ما تم/).fill('وصلت الأجهزة');
    await page.getByRole('dialog').getByRole('button', { name: 'إغلاق الخطر' }).click();
    await expect(page.getByText('مغلق').first()).toBeVisible();
  });

  test('the welcome tour has a step for the records tab for someone who holds its key', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((x) => x.key);
    expect(steps).toContain('project-records');
  });

  test('a meeting with an open action shows it in «الإجراءات المفتوحة» and completing it clears it (FR-273)', async ({ page }) => {
    const id = await project(page);
    const made = await page.request.post(`/api/projects/${id}/records`, { data: { type: 'meet', title: 'اجتماع المتابعة', kind: 'progress', actions: [{ title: 'إرسال المحضر', dueOn: '2026-01-01' }] }, headers: ORIGIN });
    expect(made.ok()).toBeTruthy();
    await page.goto(`/projects/${id}/records`);
    await expect(page.getByRole('heading', { name: 'الإجراءات المفتوحة' })).toBeVisible();
    await expect(page.getByText('إرسال المحضر')).toBeVisible();
    await expect(page.getByText('متأخر').first()).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByRole('button', { name: 'إكمال' }).click();
    await expect(page.getByRole('heading', { name: 'الإجراءات المفتوحة' })).toHaveCount(0);
    await expect(page.getByText('مكتمل').first()).toBeVisible();
  });

  test('the welcome tour has a step for the value corrections page for someone who holds its key', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((x) => x.key);
    expect(steps).toContain('project-corrections');
  });
});
