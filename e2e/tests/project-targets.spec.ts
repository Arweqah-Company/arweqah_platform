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
  const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('targets')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  return ((await made.json()) as { id: string }).id;
}

test.describe('Project targets: a target, its works and its achieved value (FR-274)', () => {
  test('a target is added, a work under it gets its quantity updated, the progress follows, and the pages are accessible', async ({ page }) => {
    const id = await project(page);
    await page.goto(`/projects/${id}/targets`);
    await expect(page.getByText('لا مستهدفات بعد.')).toBeVisible();
    await page.getByRole('button', { name: 'إضافة مستهدف' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/^المستهدف \*/).fill('تنفيذ الورش');
    await dialog.getByLabel(/^المؤشر/).fill('ورش منفذة');
    await dialog.getByLabel(/^الوحدة/).fill('ورشة');
    await dialog.getByLabel(/^القيمة المستهدفة/).fill('12');
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByRole('heading', { name: 'تنفيذ الورش' })).toBeVisible();
    await page.getByRole('button', { name: 'إضافة عمل' }).click();
    const work = page.getByRole('dialog');
    await work.getByLabel(/^العمل/).fill('ورش الحوكمة');
    await work.getByLabel(/^المسؤول/).click();
    await page.getByRole('option').nth(1).click();
    await work.getByLabel(/^الكمية المخططة/).fill('8');
    await work.getByRole('button', { name: 'حفظ' }).click();
    await page.getByText('ورش الحوكمة').click();
    await page.getByRole('button', { name: 'تحديث الكمية' }).click();
    await page.getByRole('dialog').last().getByLabel(/^المحقق الجديد/).fill('3');
    await page.getByRole('dialog').last().getByRole('button', { name: 'حفظ' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByText('25%')).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByRole('button', { name: 'المستهدفات' }).click();
    await expect(page.getByText('تنفيذ الورش').first()).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('the welcome tour has a step for the targets tab for someone who holds its key', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((x) => x.key);
    expect(steps).toContain('project-targets');
  });

  test('the welcome tour has a step for the overview tabs (FR-284)', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((x) => x.key);
    expect(steps).toContain('project-overview');
  });
});
