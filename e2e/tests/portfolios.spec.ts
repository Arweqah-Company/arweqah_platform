import { expect, test } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { ADMIN_STATE } from '../support/fixtures';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });

test.describe('Portfolios: units designated as portfolios (FR-263)', () => {
  test('is accessible and opens the designate window with the unit list', async ({ page }) => {
    await page.goto('/projects/portfolios');
    await expect(page.getByRole('heading', { level: 1, name: 'المحافظ' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByRole('button', { name: 'تعيين محفظة' }).click();
    const dialog = page.getByRole('dialog', { name: 'تعيين وحدة كمحفظة' });
    await expect(dialog.getByRole('button', { name: 'تعيين' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'إلغاء' }).click();
    await expect(dialog).toBeHidden();
  });
});
