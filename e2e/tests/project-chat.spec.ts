import { expect, test, type Page } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

const ORIGIN = { origin: 'http://localhost:4173' };

async function project(page: Page): Promise<string> {
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('chat')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  return ((await made.json()) as { id: string }).id;
}

test.describe('Project conversations: the project thread and one per record (FR-277)', () => {
  test('a message is written in the project conversation, shown in the thread, and the page is accessible', async ({ page }) => {
    const id = await project(page);
    await page.goto(`/projects/${id}/chat`);
    await page.getByRole('complementary', { name: 'المحادثات' }).getByRole('button', { name: /محادثة المشروع/ }).click();
    const thread = page.getByTestId('chat-thread');
    await expect(thread.getByText('لا رسائل بعد. ابدأ المحادثة.')).toBeVisible();
    await thread.getByLabel('اكتب رسالة').fill('بدأنا العمل على المشروع');
    await expect(thread.getByRole('checkbox', { name: 'ظاهرة للعميل' })).not.toBeChecked();
    await thread.getByRole('button', { name: 'إرسال' }).click();
    await expect(thread.getByText('بدأنا العمل على المشروع')).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('the welcome tour has a step for the conversations tab for someone who holds its key', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((x) => x.key);
    expect(steps).toContain('project-chat');
  });
});
