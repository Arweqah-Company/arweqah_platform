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
  const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('builder')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  return ((await made.json()) as { id: string }).id;
}

test.describe('Custom report builder inside the detailed reports (FR-278)', () => {
  test('the custom part shows the designer and a result at once, and is accessible on desktop and phone', async ({ page }) => {
    const id = await project(page);
    await page.goto(`/projects/${id}/reports`);
    await page.getByRole('button', { name: 'تقارير تفصيلية' }).click();
    await page.getByRole('button', { name: 'تقرير مخصص' }).click();
    await expect(page.getByRole('button', { name: 'إضافة مرشح' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'حفظ باسم…' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(page.getByRole('button', { name: 'إضافة مرشح' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('the table of a custom report downloads as a PDF and is filed under the project files', async ({ page }) => {
    const id = await project(page);
    await page.goto(`/projects/${id}/reports`);
    await page.getByRole('button', { name: 'تقارير تفصيلية' }).click();
    await page.getByRole('button', { name: 'تقرير مخصص' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'PDF', exact: true }).click();
    expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
    await page.getByRole('button', { name: 'حفظ في الوثائق' }).click();
    const files = (await (await page.request.get(`/api/projects/${id}/files`)).json()) as { entries: { docCode: string }[] };
    await expect.poll(async () => ((await (await page.request.get(`/api/projects/${id}/files`)).json()) as typeof files).entries.map((e) => e.docCode)).toContain('9.3');
    expect(files).toBeTruthy();
  });
});
