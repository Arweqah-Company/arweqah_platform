import { expect, test } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

test.describe('Stage lists: the items of the five stages (FR-260)', () => {
  test('is accessible, shows the seeded items, and adds, edits and deletes an item', async ({ page }, testInfo) => {
    const name = `بند ${uniqueTag('stage')}`;
    await page.addInitScript(() => window.localStorage.setItem('view:stage-lists', 'table'));
    await page.goto('/projects/stage-lists');
    await expect(page.getByRole('heading', { level: 1, name: 'قوائم المراحل' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    // On a phone the table is cards (no rows): the page and its accessibility are checked there, the add / edit / delete journey on the desktop.
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'بند جديد', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'بند جديد في قائمة مرحلة' });
    // the save button is never switched off for what is missing: pressing it marks the wrong field under it
    await expect(dialog.getByRole('button', { name: 'حفظ' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(dialog.locator('[aria-invalid="true"]').first()).toBeVisible();
    await dialog.getByRole('combobox', { name: 'المرحلة' }).click();
    await page.getByRole('option', { name: 'التخطيط' }).click();
    await dialog.getByLabel('اسم البند *').fill(name);
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('تمت إضافة البند.')).toBeVisible();

    await page.getByRole('searchbox', { name: 'بحث في قوائم المراحل' }).fill(name);
    const row = page.getByRole('row', { name: new RegExp(name) });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'تعديل' }).click();
    const edit = page.getByRole('dialog', { name: 'تعديل بند' });
    await edit.getByLabel('اسم البند *').fill(`${name} ٢`);
    await edit.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('تم حفظ البند.').first()).toBeVisible();

    await page.getByRole('row', { name: new RegExp(name) }).getByRole('button', { name: 'حذف' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حذف' }).click();
    await expect(page.getByText('تم حذف البند.')).toBeVisible();
  });
});
