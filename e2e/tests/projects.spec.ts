import { expect, test } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

test.describe('Projects: the list and the form (FR-264)', () => {
  test('is accessible, and adds, edits and deletes a project', async ({ page }, testInfo) => {
    const name = `مشروع ${uniqueTag('proj')}`;
    await page.goto('/projects');
    await expect(page.getByRole('heading', { level: 1, name: 'المشاريع' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    // On a phone the table is cards (no rows): the page and its accessibility are checked there, the add / edit / delete journey on the desktop.
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'مشروع جديد' }).click();
    const dialog = page.getByRole('dialog', { name: 'مشروع جديد' });
    await expect(dialog.getByRole('button', { name: 'حفظ' })).toBeDisabled();
    await dialog.getByLabel('اسم المشروع *').fill(name);
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('تمت إضافة المشروع.')).toBeVisible();

    await page.getByRole('searchbox', { name: 'بحث في المشاريع' }).fill(name);
    const row = page.getByRole('row', { name: new RegExp(name) });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'تعديل' }).click();
    const edit = page.getByRole('dialog', { name: 'تعديل المشروع' });
    await edit.getByLabel('رمز المشروع من زوهو').fill(`Z-${uniqueTag('c')}`);
    await edit.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('تم حفظ المشروع.').first()).toBeVisible();

    await page.getByRole('row', { name: new RegExp(name) }).getByRole('button', { name: 'حذف' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حذف' }).click();
    await expect(page.getByText('تم حذف المشروع.')).toBeVisible();
  });
});
