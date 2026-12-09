import { expect, test } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

test.describe('Clients: the owner parties of projects (FR-258)', () => {
  test('the page sits in the «Project management» menu, is accessible, and adds, edits and deletes a client', async ({ page }, testInfo) => {
    const name = `عميل ${uniqueTag('clients')}`;
    await page.goto('/projects/clients');
    await expect(page.getByRole('heading', { level: 1, name: 'العملاء' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    // On a phone the table is cards (no rows): the page and its accessibility are checked there, the add / edit / delete journey on the desktop.
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'عميل جديد' }).click();
    const dialog = page.getByRole('dialog', { name: 'عميل جديد' });
    // the save button is never switched off for what is missing: pressing it marks the wrong field under it
    await expect(dialog.getByRole('button', { name: 'حفظ' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(dialog.locator('[aria-invalid="true"]').first()).toBeVisible();
    await dialog.getByLabel('اسم العميل *').fill(name);
    await dialog.getByLabel('الإيميل').fill('owner@client.example');
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('أُضيف العميل')).toBeVisible();

    await page.getByRole('searchbox', { name: 'بحث في العملاء' }).fill(name);
    const row = page.getByRole('row', { name: new RegExp(name) });
    await expect(row).toBeVisible();

    await row.getByRole('button', { name: 'تعديل' }).click();
    const edit = page.getByRole('dialog', { name: 'تعديل العميل' });
    await edit.getByLabel('رقم الهاتف').fill('0112345601');
    await edit.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('حُفظ العميل').first()).toBeVisible();

    await page.getByRole('row', { name: new RegExp(name) }).getByRole('button', { name: 'حذف' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حذف' }).click();
    await expect(page.getByText('حُذف العميل')).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(name) })).toHaveCount(0);
  });
});
