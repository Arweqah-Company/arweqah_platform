import { expect, test } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

test.describe('Expense items: the catalog of stamps, groups and items (FR-261)', () => {
  test('is accessible, shows the owner\'s tree, and adds a stamp with a group, then deletes them', async ({ page }, testInfo) => {
    const stamp = `طابع ${uniqueTag('exp')}`;
    await page.goto('/projects/expense-items');
    await expect(page.getByRole('heading', { level: 1, name: 'بنود المصروفات' })).toBeVisible();
    await expect(page.getByText('مصاريف ذات طابع تشغيلي').first()).toBeVisible();
    await expect(page.getByText('بنود مستخدمة في ميزانيات')).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    // On a phone the table is cards (no rows): the page and its accessibility are checked there, the add / edit / delete journey on the desktop.
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'فتح الكل' }).click();
    await expect(page.getByText('تجهيزات ورش عمل').first()).toBeVisible();
    await expect(page.getByText('يُختار مباشرة').first()).toBeVisible();

    await page.getByRole('button', { name: 'طابع جديد' }).click();
    const dialog = page.getByRole('dialog', { name: 'إضافة طابع' });
    // the save button is never switched off for what is missing: pressing it marks the wrong field under it
    await expect(dialog.getByRole('button', { name: 'حفظ' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(dialog.locator('[aria-invalid="true"]').first()).toBeVisible();
    await dialog.getByLabel('الاسم *').fill(stamp);
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('أُضيف', { exact: true })).toBeVisible();

    await page.getByRole('searchbox', { name: 'بحث في أسماء البنود' }).fill(stamp);
    const row = page.getByRole('row', { name: new RegExp(stamp) });
    await row.getByRole('button', { name: 'إضافة مجموعة' }).click();
    const group = page.getByRole('dialog', { name: 'إضافة مجموعة' });
    await group.getByLabel('الاسم *').fill('مجموعة تجريبية');
    await group.getByRole('button', { name: 'حفظ' }).click();

    await page.getByRole('searchbox', { name: 'بحث في أسماء البنود' }).fill('مجموعة تجريبية');
    await page.getByRole('row', { name: /مجموعة تجريبية/ }).getByRole('button', { name: 'حذف' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حذف' }).click();
    await expect(page.getByText('تم الحذف')).toBeVisible();
    await page.getByRole('searchbox', { name: 'بحث في أسماء البنود' }).fill(stamp);
    await page.getByRole('row', { name: new RegExp(stamp) }).getByRole('button', { name: 'حذف' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حذف' }).click();
  });

  test('the welcome tour step shows for a person who can see the page', async ({ page }) => {
    const steps = (await (await page.request.get('/api/me/tour/general')).json()).steps as { key: string }[];
    expect(steps.map((s) => s.key)).toContain('expense-items');
  });
});
