import { expect, test, type Page } from '@playwright/test';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

const ORIGIN = { origin: 'http://localhost:4173' };

async function planOfAdmin(page: Page): Promise<string> {
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('grid')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  const id = ((await made.json()) as { id: string }).id;
  const items = [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج' }, { level: 2, name: 'عام' }, { level: 3, name: 'أ', start: '2026-12-06', end: '2026-12-10' }, { level: 3, name: 'ب', start: '2026-12-13', end: '2026-12-17' }];
  expect((await page.request.put(`/api/projects/${id}/plan`, { headers: ORIGIN, data: { items, dateMode: 'manual' } })).ok()).toBe(true);
  return id;
}

async function openEditor(page: Page): Promise<void> {
  await page.goto(`/projects/${await planOfAdmin(page)}/plan`);
  await page.getByRole('button', { name: 'تعديل الخطة' }).click();
  await expect(page.getByLabel('اسم البند 4')).toBeVisible();
}

test.describe('Editing the plan like a sheet: unsaved counter, row menu, paste, column width (FR-266)', () => {
  test.skip(({ isMobile }) => isMobile, 'pointer and clipboard work on a wide screen');

  test('the bar counts the unsaved changes', async ({ page }) => {
    await openEditor(page);
    await expect(page.getByText('لا تعديلات بعد')).toBeVisible();
    await page.getByLabel('اسم البند 4').fill('أ1');
    await page.getByLabel('اسم البند 5').fill('ب1');
    await expect(page.getByText(/تعديلان غير محفوظان|\d+ تعديلات غير محفوظة/)).toBeVisible();
  });

  test('a right click on a row opens its menu and «add after» adds a sibling', async ({ page }) => {
    await openEditor(page);
    await page.getByLabel('اسم البند 4').locator('xpath=ancestor::tr').locator('td').nth(2).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'أضف نظيرًا بعده' }).click();
    await expect(page.getByLabel('اسم البند 6')).toBeVisible();
  });

  test('text copied from a spreadsheet fills the cells from where it is pasted', async ({ page }) => {
    await openEditor(page);
    await page.getByLabel('اسم البند 4').focus();
    await page.getByLabel('اسم البند 4').evaluate((el) => {
      const data = new DataTransfer();
      data.setData('text/plain', 'جديد1\t\t2026-12-08\t2026-12-09\nنص2\n');
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    await expect(page.getByLabel('اسم البند 4')).toHaveValue('جديد1');
    await expect(page.getByLabel('بداية البند 4')).toHaveValue('2026-12-08');
    await expect(page.getByLabel('نهاية البند 4')).toHaveValue('2026-12-09');
    await expect(page.getByLabel('اسم البند 5')).toHaveValue('نص2');
    await expect(page.getByText(/لُصقت/).first()).toBeVisible();
  });

  test('a column is widened by its grip and double-click gives the width back', async ({ page }) => {
    await openEditor(page);
    const head = page.getByRole('columnheader', { name: 'الملاحظة' });
    await head.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
    const before = (await head.boundingBox())!.width;
    const grip = head.getByRole('separator');
    const box = (await grip.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x - 80, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await head.boundingBox())!.width).toBeGreaterThan(before + 40);
    await grip.dblclick();
    await expect.poll(async () => Math.round((await head.boundingBox())!.width)).toBe(Math.round(before));
  });

  test('a row is coloured from its menu, the colour is named, kept on save and listed in the key', async ({ page }) => {
    await openEditor(page);
    await page.getByLabel('اسم البند 4').locator('xpath=ancestor::tr').locator('td').nth(2).click({ button: 'right' });
    await page.getByRole('menuitemcheckbox', { name: 'بترولي' }).click();
    await expect(page.getByText('لُوّن 1 بند')).toBeVisible();
    await page.getByLabel('اسم البند 4').locator('xpath=ancestor::tr').locator('td').nth(2).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'تسمية الألوان…' }).click();
    await page.getByLabel('اسم اللون بترولي').fill('التصميم');
    await page.getByRole('button', { name: 'حفظ', exact: true }).click();
    await expect(page.getByRole('list', { name: /مفتاح|الرموز|legend/i }).getByText('التصميم')).toBeVisible();
    await page.getByRole('button', { name: 'حفظ الخطة' }).click();
    await expect(page.getByRole('button', { name: 'تعديل الخطة' })).toBeVisible();
    await expect(page.getByRole('list', { name: /مفتاح|الرموز|legend/i }).getByText('التصميم')).toBeVisible();
  });

  test('a block of cells is selected with Shift + click, copied, filled down and cleared', async ({ page }) => {
    await openEditor(page);
    const copied = await (async () => {
      await page.getByLabel('بداية البند 4').click();
      await page.getByLabel('نهاية البند 5').click({ modifiers: ['Shift'] });
      return page.evaluate(() => {
        const data = new DataTransfer();
        const event = new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true });
        document.activeElement?.dispatchEvent(event);
        return data.getData('text/plain');
      });
    })();
    expect(copied).toBe('2026-12-06\t2026-12-10\n2026-12-13\t2026-12-17');
    await page.keyboard.press('Control+d');
    await expect(page.getByLabel('بداية البند 5')).toHaveValue('2026-12-06');
    await expect(page.getByLabel('نهاية البند 5')).toHaveValue('2026-12-10');
    await page.keyboard.press('Delete');
    await expect(page.getByLabel('بداية البند 4')).toHaveValue('');
    await expect(page.getByLabel('نهاية البند 5')).toHaveValue('');
  });
});
