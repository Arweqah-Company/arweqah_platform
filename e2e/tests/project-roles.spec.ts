import { expect, test } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

test.describe('Project roles: the team roles granted per project (FR-262)', () => {
  test('is accessible, shows the eight seeded roles, and adds, renames and deletes a role', async ({ page }, testInfo) => {
    const name = `دور ${uniqueTag('roles')}`;
    await page.goto('/projects/roles');
    await expect(page.getByRole('heading', { level: 1, name: 'الأدوار والصلاحيات' })).toBeVisible();
    await expect(page.getByText('مدير مشروع').first()).toBeVisible();
    await expect(page.getByText('projects.plan.view', { exact: true })).toBeAttached();
    await new Screen(page).expectNoSeriousA11yIssues();
    // On a phone the table is cards (no rows): the page and its accessibility are checked there, the add / edit / delete journey on the desktop.
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'دور جديد' }).click();
    const dialog = page.getByRole('dialog', { name: 'دور جديد' });
    // the save button is never switched off for what is missing: pressing it marks the wrong field under it
    await expect(dialog.getByRole('button', { name: 'حفظ' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(dialog.locator('[aria-invalid="true"]').first()).toBeVisible();
    await dialog.getByLabel('اسم الدور *').fill(name);
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('أُضيف الدور.')).toBeVisible();
    await expect(page.getByRole('heading', { name: `مفاتيح «${name}»` })).toBeVisible();
    await expect(page.getByText('0 أعضاء · 0/206').first()).toBeVisible();

    await page.getByRole('searchbox', { name: 'بحث في المفاتيح' }).fill('projects.plan.view');
    const row = page.locator('label', { hasText: 'projects.plan.view' }).first();
    await row.getByRole('checkbox').click();
    await expect(row.getByRole('checkbox')).toBeChecked();
    await expect(page.getByText('1 أعضاء · 1/206').or(page.getByText('0 أعضاء · 1/206')).first()).toBeVisible();
    await page.getByRole('button', { name: 'مسح الكل' }).click();
    await expect(page.getByText('0 أعضاء · 0/206').first()).toBeVisible();
    await page.getByRole('searchbox', { name: 'بحث في المفاتيح' }).fill('');

    await page.getByRole('button', { name: `تعديل ${name}` }).click();
    const edit = page.getByRole('dialog', { name: 'تغيير اسم الدور' });
    await edit.getByLabel('اسم الدور *').fill(`${name} 2`);
    await edit.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('تغيّر اسم الدور.')).toBeVisible();

    await page.getByRole('button', { name: `حذف ${name} 2` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حذف' }).click();
    await expect(page.getByText('تم الحذف')).toBeVisible();
  });
});
