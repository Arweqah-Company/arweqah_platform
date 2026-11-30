import { expect, test, type Page } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
const total = async (page: Page, action?: string) => ((await (await page.request.get(`/api/audit-logs?pageSize=1${action ? `&action=${action}` : ''}`)).json()) as { total: number }).total;

test.describe('Deleting audit entries for good (FR-246)', () => {
  test('warns, deletes one entry for good, records the deletion, and the integrity check still passes', async ({ page }) => {
    test.setTimeout(120_000);
    const before = await total(page);
    const purgesBefore = await total(page, 'audit.entries_purged');
    await page.goto('/audit');
    await page.getByRole('button', { name: 'حذف القيد نهائيًا' }).first().click(); // a row of the table, or a card on a phone
    const dialog = page.getByRole('dialog', { name: 'حذف هذا القيد نهائيًا؟' });
    await expect(dialog.getByText(/الحذف نهائي ولا يمكن التراجع عنه/)).toBeVisible();
    await settled(page);
    await new Screen(page).expectNoSeriousA11yIssues();
    const deleted = page.waitForResponse((r) => r.request().method() === 'DELETE' && r.url().includes('/api/audit-logs/'));
    await dialog.getByRole('button', { name: 'حذف نهائيًا' }).click();
    expect((await deleted).status()).toBe(204);
    await expect.poll(() => total(page, 'audit.entries_purged')).toBe(purgesBefore + 1);
    expect(await total(page)).toBeLessThanOrEqual(before); // one entry left, one record of the deletion came in (and other entries of the session may too)
    const check = (await (await page.request.get('/api/audit-logs/verify')).json()) as { ok: boolean };
    expect(check.ok).toBe(true);
  });

  test('ticks several entries and deletes them only after typing how many', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/audit');
    const boxes = page.getByRole('checkbox', { name: 'تحديد هذا الصف' });
    await expect(boxes.first()).toBeVisible();
    await boxes.nth(0).check();
    await boxes.nth(1).check();
    const bar = page.getByRole('region', { name: 'حذف القيود المحددة' });
    await expect(bar.getByText('قيدان محددان')).toBeVisible();
    await bar.getByRole('button', { name: 'حذف المحدد نهائيًا' }).click();
    const dialog = page.getByRole('dialog', { name: 'حذف قيدين نهائيًا؟' });
    const confirm = dialog.getByRole('button', { name: 'حذف نهائيًا' });
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel('اكتب 2 لتأكيد الحذف').fill('2');
    await settled(page);
    await new Screen(page).expectNoSeriousA11yIssues();
    const answered = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/api/audit-logs/delete'));
    await confirm.click();
    expect(((await (await answered).json()) as { deleted: number }).deleted).toBe(2);
    expect(((await (await page.request.get('/api/audit-logs/verify')).json()) as { ok: boolean }).ok).toBe(true);
  });
});
