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
    // the save button is never switched off for what is missing: pressing it marks the wrong field under it
    await expect(dialog.getByRole('button', { name: 'حفظ' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(dialog.locator('[aria-invalid="true"]').first()).toBeVisible();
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
    await expect(page.getByText('تم الحذف')).toBeVisible();
  });
  test('adds a project with its contract and a new client created inside the client drop-down', async ({ page }, testInfo) => {
    if (testInfo.project.name === 'mobile') return;
    const name = `مشروع بعقد ${uniqueTag('ctr')}`;
    const client = `عميل ${uniqueTag('cli')}`;
    await page.goto('/projects');
    await page.getByRole('button', { name: 'مشروع جديد' }).click();
    const dialog = page.getByRole('dialog', { name: 'مشروع جديد' });
    await dialog.getByLabel('اسم المشروع *').fill(name);

    await dialog.getByRole('combobox', { name: 'العميل' }).click();
    await page.getByRole('button', { name: '+ عميل جديد' }).click();
    await page.getByLabel('اسم الجهة *').fill(client);
    await page.getByRole('button', { name: 'إضافة', exact: true }).click();
    await expect(dialog.getByRole('combobox', { name: 'العميل' })).toContainText(client);

    await dialog.getByLabel('رقم العقد').fill('E2E-1');
    await expect(dialog.getByText('العقد يحتاج رقمه وقيمته معًا، أو اتركهما فارغين وأضفه لاحقًا.')).toBeVisible();
    // the save button is never switched off for what is missing: pressing it marks the wrong field under it
    await expect(dialog.getByRole('button', { name: 'حفظ' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(dialog.locator('[aria-invalid="true"]').first()).toBeVisible();
    await dialog.getByLabel('قيمة العقد قبل الضريبة (ر.س)').fill('250000');
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('تمت إضافة المشروع.')).toBeVisible();

    await page.getByRole('searchbox', { name: 'بحث في المشاريع' }).fill(name);
    await page.getByRole('row', { name: new RegExp(name) }).getByRole('button', { name: 'تعديل' }).click();
    const edit = page.getByRole('dialog', { name: 'تعديل المشروع' });
    await expect(edit.getByLabel('قيمة العقد قبل الضريبة (ر.س)')).toBeEnabled();
    await expect(edit.getByLabel('رقم العقد')).toHaveValue('E2E-1');
    await edit.getByRole('button', { name: 'إلغاء' }).click();

    await page.getByRole('row', { name: new RegExp(name) }).getByRole('button', { name: 'حذف' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حذف' }).click();
    await expect(page.getByText('تم الحذف')).toBeVisible();
  });
});
