import { expect, test, type Page } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { ADMIN_STATE } from '../support/fixtures';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });

const ORIGIN = { origin: 'http://localhost:4173' };
const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))),
  );

/** A ticket the signed-in person sends to the first desk that takes tickets (the API makes it, so the journey starts at the list). */
async function sendTicket(page: Page, title: string): Promise<string> {
  const catalog = (await (await page.request.get('/api/tickets/catalog')).json()) as {
    desks: { unavailableReason: string | null; types: { id: string; isPersonal: boolean }[] }[];
  };
  const type = catalog.desks
    .filter((d) => d.unavailableReason === null)
    .flatMap((d) => d.types)
    .find((t) => !t.isPersonal);
  const made = await page.request.post('/api/tickets', {
    data: { typeId: type!.id, title },
    headers: ORIGIN,
  });
  expect(made.ok()).toBe(true);
  return ((await made.json()) as { id: string }).id;
}

const closeTicket = async (page: Page, id: string) =>
  expect(
    (
      await page.request.post(`/api/tickets/${id}/close-without-execution`, {
        data: {},
        headers: ORIGIN,
      })
    ).ok(),
  ).toBe(true);

test.describe('Archiving closed tickets (FR-233)', () => {
  test('archives the closed ticket the search shows, finds it in the archive and takes it back', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const title = `أرشفة تذكرة ${Date.now()}`;
    await closeTicket(page, await sendTicket(page, title));
    await page.goto('/tickets');
    await page.getByRole('searchbox', { name: 'بحث في التذاكر' }).fill(title); // so «archive the closed ones» takes this ticket only
    await expect(page.getByRole('link', { name: new RegExp(title) }).first()).toBeVisible();
    await page.getByRole('button', { name: 'أرشفة المغلقة' }).click();
    const dialog = page.getByRole('dialog', { name: 'أرشفة التذاكر المغلقة؟' });
    await expect(dialog.getByText(/ستُخفى تذكرة مغلقة واحدة/)).toBeVisible();
    await settled(page);
    await new Screen(page).expectNoSeriousA11yIssues();
    await dialog.getByRole('button', { name: 'أرشفة المغلقة' }).click();
    await expect(page.getByRole('link', { name: new RegExp(title) })).toHaveCount(0);

    await page.getByRole('button', { name: 'المؤرشفة' }).click();
    await expect(page.getByRole('link', { name: new RegExp(title) }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'أرشفة المغلقة' })).toHaveCount(0);
    await settled(page);
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByRole('button', { name: 'استرجاع' }).first().click();
    await expect(page.getByRole('link', { name: new RegExp(title) })).toHaveCount(0);

    await page.getByRole('button', { name: 'التذاكر الحالية' }).click();
    await expect(page.getByRole('link', { name: new RegExp(title) }).first()).toBeVisible();
  });
});

test.describe('Archiving several closed tickets at once (FR-244)', () => {
  test('ticks two closed tickets in the list, archives them together, and has the quick button on the board card', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const stamp = Date.now();
    const titles = [`جماعية أ ${stamp}`, `جماعية ب ${stamp}`, `جماعية ج ${stamp}`];
    for (const title of titles) await closeTicket(page, await sendTicket(page, title));
    await page.goto('/tickets');
    await page.getByRole('button', { name: 'جدول', exact: true }).click();
    await page.getByRole('searchbox', { name: 'بحث في التذاكر' }).fill(`جماعية`);
    for (const title of titles)
      await expect(page.getByRole('link', { name: new RegExp(title) }).first()).toBeVisible();
    for (const title of titles.slice(0, 2))
      await page
        .getByRole('row', { name: new RegExp(title) })
        .getByRole('checkbox')
        .check();
    const bar = page.getByRole('region', { name: 'أرشفة المحدد' });
    await expect(bar.getByText('تذكرتان محددتان')).toBeVisible();
    await settled(page);
    await new Screen(page).expectNoSeriousA11yIssues();
    await bar.getByRole('button', { name: 'أرشفة المحدد' }).click();
    for (const title of titles.slice(0, 2))
      await expect(page.getByRole('link', { name: new RegExp(title) })).toHaveCount(0);
    await expect(page.getByRole('link', { name: new RegExp(titles[2]!) }).first()).toBeVisible(); // the third was not ticked
    await page.getByRole('button', { name: 'لوحة كانبان' }).click();
    const closed = page.getByRole('region', { name: 'مغلقة' });
    const card = closed.getByRole('listitem').filter({ hasText: titles[2]! });
    await card.getByRole('button', { name: 'أرشفة', exact: true }).click(); // the quick button on the card
    await expect(closed.getByRole('link', { name: new RegExp(titles[2]!) })).toHaveCount(0);
  });
});

test.describe('The Kanban board scrolls inside its columns (FR-234)', () => {
  test('many tickets in one column do not make the page grow: the column scrolls and its title stays', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const stamp = Date.now();
    const made: string[] = [];
    for (let i = 0; i < 25; i++) made.push(await sendTicket(page, `كانبان ${stamp} رقم ${i}`));
    try {
      await page.goto('/tickets');
      await page.getByRole('button', { name: 'لوحة كانبان' }).click();
      const open = page.getByRole('region', { name: 'مفتوحة' });
      await expect(
        open.getByRole('link', { name: new RegExp(`كانبان ${stamp}`) }).first(),
      ).toBeVisible();
      const sizes = await open.evaluate((section) => {
        const list = section.querySelector('ul') as HTMLElement;
        return {
          listScrolls: list.scrollHeight > list.clientHeight + 1,
          columnHeight: section.getBoundingClientRect().height,
          viewport: window.innerHeight,
          title: section.querySelector('h3')!.getBoundingClientRect().top,
        };
      });
      expect(sizes.listScrolls).toBe(true);
      expect(sizes.columnHeight).toBeLessThanOrEqual(sizes.viewport);
      await open.locator('ul').evaluate((el) => el.scrollTo(0, el.scrollHeight));
      const titleAfter = await open.evaluate(
        (section) => section.querySelector('h3')!.getBoundingClientRect().top,
      );
      expect(titleAfter).toBe(sizes.title); // the column's title did not move with the cards
      await settled(page);
      await new Screen(page).expectNoSeriousA11yIssues();
    } finally {
      for (const id of made) await page.request.delete(`/api/tickets/${id}`, { headers: ORIGIN }); // the other specs share this database: leave it as it was
    }
  });

  test('the same holds for the task board', async ({ page }) => {
    test.setTimeout(180_000);
    const stamp = Date.now();
    const made: string[] = [];
    for (let i = 0; i < 25; i++) {
      const created = await page.request.post('/api/tasks', {
        data: { title: `مهمة كانبان ${stamp} ${i}`, personal: true },
        headers: ORIGIN,
      });
      expect(created.ok()).toBe(true);
      made.push(((await created.json()) as { id: string }).id);
    }
    try {
      await page.goto('/tasks');
      await page.getByRole('button', { name: 'لوحة كانبان' }).click();
      const column = page.getByRole('region', { name: 'للتنفيذ' });
      await expect(
        column.getByRole('link', { name: new RegExp(`مهمة كانبان ${stamp}`) }).first(),
      ).toBeVisible();
      const sizes = await column.evaluate((section) => {
        const list = section.querySelector('ul') as HTMLElement;
        return {
          listScrolls: list.scrollHeight > list.clientHeight + 1,
          columnHeight: section.getBoundingClientRect().height,
          viewport: window.innerHeight,
        };
      });
      expect(sizes.listScrolls).toBe(true);
      expect(sizes.columnHeight).toBeLessThanOrEqual(sizes.viewport);
    } finally {
      for (const id of made) await page.request.delete(`/api/tasks/${id}`, { headers: ORIGIN });
    }
  });
});
