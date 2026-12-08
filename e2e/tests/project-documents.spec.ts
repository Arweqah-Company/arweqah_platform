import { expect, test } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

test.describe('Document types: the catalog of project documents (FR-259)', () => {
  test('is accessible, shows the owner\'s catalog, and adds, edits and deletes a type', async ({ page }, testInfo) => {
    const name = `وثيقة ${uniqueTag('docs')}`;
    await page.goto('/projects/documents');
    await expect(page.getByRole('heading', { level: 1, name: 'المسندات' })).toBeVisible();
    await expect(page.getByText('ميثاق المشروع').first()).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    // On a phone the table is cards (no rows): the page and its accessibility are checked there, the add / edit / delete journey on the desktop.
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'إضافة مسند' }).click();
    const dialog = page.getByRole('dialog', { name: 'مسند جديد' });
    // the save button is never switched off for what is missing: pressing it marks the wrong field under it
    await expect(dialog.getByRole('button', { name: 'حفظ' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(dialog.locator('[aria-invalid="true"]').first()).toBeVisible();
    await dialog.getByRole('combobox', { name: 'القسم الرئيسي' }).click();
    await page.getByRole('option', { name: 'الإدارة المالية' }).click();
    await dialog.getByLabel('القسم الفرعي (اسم الوثيقة) *').fill(name);
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText(/أُضيف المسند برمز 3\./)).toBeVisible();

    await page.getByRole('searchbox', { name: 'بحث في المسندات' }).fill(name);
    const row = page.getByRole('row', { name: new RegExp(name) });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'تعديل' }).click();
    const edit = page.getByRole('dialog', { name: 'تعديل المسند' });
    await edit.getByLabel('الوصف').fill('وصف الوثيقة');
    await edit.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('حُفظ المسند.').first()).toBeVisible();

    await page.getByRole('row', { name: new RegExp(name) }).getByRole('button', { name: 'حذف' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حذف' }).click();
    await expect(page.getByText('حُذف المسند.')).toBeVisible();
  });
});
