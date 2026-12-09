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
  const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('reports')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  return ((await made.json()) as { id: string }).id;
}

test.describe('Project reports: numbered status reports, draft then issued (FR-276)', () => {
  test('a report is started, written, issued with its summary, and the pages are accessible', async ({ page }) => {
    const id = await project(page);
    await page.goto(`/projects/${id}/reports`);
    await expect(page.getByText('لا تقارير بعد. ابدؤوا بتقرير حالة جديد.')).toBeVisible();
    await page.getByRole('button', { name: 'تقرير حالة جديد' }).click();
    const editor = page.getByRole('dialog');
    await editor.getByLabel(/^ملخص الفترة/).fill('أنجزنا التحليل');
    await editor.getByRole('button', { name: 'حفظ المسودة' }).click();
    await expect(page.getByText('تقرير الحالة 1', { exact: true }).first()).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByText('تقرير الحالة 1', { exact: true }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'إصدار التقرير' }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'إصدار تقرير مصحح' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('the welcome tour has a step for the reports tab for someone who holds its key', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((x) => x.key);
    expect(steps).toContain('project-reports');
  });
});
