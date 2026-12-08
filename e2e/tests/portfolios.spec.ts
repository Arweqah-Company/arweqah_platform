import { expect, test } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

test.describe('Portfolios: units designated as portfolios (FR-263)', () => {
  test('is accessible and opens the designate window with the unit list', async ({ page }, testInfo) => {
    await page.goto('/projects/portfolios');
    await expect(page.getByRole('heading', { level: 1, name: 'المحافظ' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    // On a phone the table is cards (no rows): the page and its accessibility are checked there, the add / edit / delete journey on the desktop.
    if (testInfo.project.name === 'mobile') return;
    await page.getByRole('button', { name: 'تعيين محفظة' }).click();
    const dialog = page.getByRole('dialog', { name: 'تعيين وحدة كمحفظة' });
    // the save button is never switched off for what is missing: pressing it marks the wrong field under it
    await expect(dialog.getByRole('button', { name: 'تعيين' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'تعيين' }).click();
    await expect(dialog.getByText('اختر قيمة.')).toBeVisible();
    await dialog.getByRole('button', { name: 'إلغاء' }).click();
    await expect(dialog).toBeHidden();
  });
});
