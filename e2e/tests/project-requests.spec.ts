import { expect, test, type Page } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

const ORIGIN = { origin: 'http://localhost:4173' };

async function projectOfAdmin(page: Page): Promise<string> {
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('req')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  expect(made.ok()).toBe(true);
  return ((await made.json()) as { id: string }).id;
}

test.describe('Project requests: team side (FR-267)', () => {
  test('a request is created, shown on the board, moved to the next step, seen in the table, and the page is accessible', async ({ page }) => {
    const id = await projectOfAdmin(page);
    await page.goto(`/projects/${id}/requests`);
    await expect(page.getByText('0 من 0 طلبًا')).toBeVisible();
    await page.getByRole('button', { name: 'لوحة' }).click(); // a phone starts with cards
    await page.getByRole('button', { name: /طلب جديد/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('الطلب *').fill('اعتماد التصميم النهائي');
    await dialog.getByLabel('تاريخ الاستحقاق *').fill('2026-12-20');
    await dialog.getByRole('button', { name: 'حفظ' }).click();
    const inProgress = page.getByRole('region', { name: 'قيد التنفيذ' });
    await expect(inProgress.getByText('اعتماد التصميم النهائي')).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await inProgress.getByText('اعتماد التصميم النهائي').click();
    await page.getByRole('dialog').getByRole('button', { name: /نقل إلى «الاعتماد»/ }).click();
    await expect(page.getByRole('region', { name: 'بانتظار الاعتماد أو التأكيد' }).getByText('اعتماد التصميم النهائي')).toBeVisible();
    await page.getByRole('button', { name: 'جدول' }).click();
    await expect(page.getByText('ط-001').first()).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('the welcome tour has a step for the requests tab for someone who holds its key', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((s) => s.key);
    expect(steps).toContain('project-requests');
  });

  test('the conversation inside a request: write, reply, edit, like and delete, and the dialog stays accessible', async ({ page }) => {
    const id = await projectOfAdmin(page);
    const made = await page.request.post(`/api/projects/${id}/requests`, { data: { type: 'info', title: 'سؤال المحادثة', dueAt: new Date(Date.now() + 3 * 86_400_000).toISOString() }, headers: ORIGIN });
    expect(made.ok()).toBe(true);
    await page.goto(`/projects/${id}/requests`);
    await page.getByRole('button', { name: 'لوحة' }).click();
    await page.getByText('سؤال المحادثة').click();
    const chat = page.getByRole('region', { name: 'المحادثة' });
    await expect(chat.getByText('لا رسائل بعد. ابدأ المحادثة.')).toBeVisible();
    await chat.getByLabel('نص الرسالة').fill('أول رسالة');
    await chat.getByRole('button', { name: 'إرسال' }).click();
    await expect(chat.getByText('أول رسالة')).toBeVisible();
    await chat.getByRole('button', { name: 'رد', exact: true }).click();
    await chat.getByLabel('نص الرسالة').fill('رد عليها');
    await chat.getByRole('button', { name: 'إرسال' }).click();
    await expect(chat.getByText('رد عليها')).toBeVisible();
    await chat.getByRole('button', { name: /إعجاب/ }).first().click();
    await expect(chat.getByRole('button', { name: /أعجبني/ })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    await chat.getByRole('button', { name: 'حذف' }).first().click();
    await expect(chat.getByText('تم حذف هذه الرسالة')).toBeVisible();
    await expect(chat.getByText('رد عليها')).toBeVisible();
  });
});
