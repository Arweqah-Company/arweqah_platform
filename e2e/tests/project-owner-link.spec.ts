import { expect, test } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

const ORIGIN = { origin: 'http://localhost:4173' };

test.describe('The owner party link: create, behaviour, sharing and disabling (FR-272)', () => {
  test('the manager creates the link from the header, shares sections, sets the behaviour and disables it', async ({ page }) => {
    const me = (await (await page.request.get('/api/me')).json()) as { id: string };
    const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('link')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
    const id = ((await made.json()) as { id: string }).id;
    await page.goto(`/projects/${id}`);
    await page.getByRole('button', { name: 'إنشاء رابط الجهة المالكة' }).click();
    await expect(page).toHaveURL(/settings\?tab=owner/);
    await expect(page.getByText('لم يُنشأ')).toBeVisible();
    await page.getByRole('button', { name: 'إنشاء رابط الجهة المالكة' }).last().click();
    await expect(page.getByLabel('عنوان الرابط')).toHaveValue(/\/portal\/[A-Za-z0-9_-]{40,}$/);
    await expect(page.getByText('سلوك الرابط')).toBeVisible();
    await page.getByRole('switch', { name: 'الخطة' }).click();
    await page.getByRole('switch', { name: 'الملفات' }).click();
    await page.locator('#owner-shares').getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('حُفظت المشاركة').first()).toBeVisible();
    await expect(page.getByText('2 من 10 بند')).toBeVisible();
    await page.getByRole('switch', { name: /السماح للجهة بإنشاء طلبات/ }).click();
    await page.locator('#owner-behaviour').getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('حُفظ سلوك الرابط').first()).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByRole('button', { name: 'تعطيل الرابط للجميع' }).click();
    await expect(page.getByText('عُطّل الرابط السابق ولا يفتح لأحد.', { exact: false })).toBeVisible();
    await page.reload();
    await expect(page.getByText('معطّل').first()).toBeVisible();
  });
});
