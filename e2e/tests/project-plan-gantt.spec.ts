import { expect, test, type Page } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

const ORIGIN = { origin: 'http://localhost:4173' };

/** A Sunday at least three weeks ahead, so the bars stay in the future whatever day the suite runs (a fixed date turned into «today» and changed how a drag behaves). Working week: Sunday to Thursday. */
function ymd(offsetDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 21);
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7) + offsetDays);
  return d.toISOString().slice(0, 10);
}

async function planOfAdmin(page: Page): Promise<string> {
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('gantt')}`, managerUserId: me.id, startDate: ymd(-7), endDate: ymd(358) }, headers: ORIGIN });
  const id = ((await made.json()) as { id: string }).id;
  const items = [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج' }, { level: 2, name: 'عام' }, { level: 3, name: 'أ', start: ymd(0), end: ymd(4) }, { level: 3, name: 'ب', start: ymd(7), end: ymd(11) }];
  expect((await page.request.put(`/api/projects/${id}/plan`, { headers: ORIGIN, data: { items, dateMode: 'manual' } })).ok()).toBe(true);
  return id;
}

async function openSplitEditor(page: Page, id: string) {
  await page.goto(`/projects/${id}/plan`);
  await page.getByRole('button', { name: 'تعديل الخطة' }).click();
  await page.getByText('جدول وجانت', { exact: true }).click();
  await expect(page.getByRole('img', { name: 'الجدول الزمني للخطة' })).toBeVisible();
}

test.describe('The time chart in edit mode: drag bars and draw links (FR-266)', () => {
  test.skip(({ isMobile }) => isMobile, 'bars are moved with a pointer on a wide screen; the table cells do the same on a phone');

  test('dragging a bar moves its dates by working days, its edge changes the length, and undo brings it back', async ({ page }) => {
    await openSplitEditor(page, await planOfAdmin(page));
    const start = page.getByLabel('بداية البند 4');
    await expect(start).toHaveValue(ymd(0));
    const bar = page.locator('[data-bar-id]').nth(0);
    await bar.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const box = (await bar.boundingBox())!;
    const day = box.width / 5;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 2 * day, box.y + box.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect(start).toHaveValue(ymd(2));
    await expect(page.getByText(/نُقل «أ»/).first()).toBeVisible();
    await page.keyboard.press('Control+z');
    await expect(start).toHaveValue(ymd(0));
    const edge = (await bar.boundingBox())!;
    await page.mouse.move(edge.x + edge.width - 2, edge.y + edge.height / 2);
    await page.mouse.down();
    await page.mouse.move(edge.x + edge.width - 2 + 2 * day, edge.y + edge.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByLabel('نهاية البند 4')).toHaveValue(ymd(8));
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('a link drawn from the end of one bar to the start of another is kept as a finish-to-start link', async ({ page }) => {
    await openSplitEditor(page, await planOfAdmin(page));
    await page.locator('[data-bar-id]').nth(0).evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const first = (await page.locator('[data-bar-id]').nth(0).boundingBox())!;
    const second = (await page.locator('[data-bar-id]').nth(1).boundingBox())!;
    await page.locator('[data-bar-id]').nth(0).hover();
    await page.locator('[data-link-handle="e"]').nth(0).hover();
    await page.mouse.down();
    await page.mouse.move(second.x + 3, second.y + second.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByLabel('يعتمد على: البند 5')).toHaveValue('4');
    expect(first.y).toBeLessThan(second.y);
  });
});
