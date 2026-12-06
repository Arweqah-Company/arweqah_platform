import { expect, test } from '@playwright/test';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

const ORIGIN = { origin: 'http://localhost:4173' };

test.describe('The owner party portal: sign-in, session and sign-out (FR-272)', () => {
  test('a stakeholder signs in with the link, e-mail and password, stays in after a reload, and signs out', async ({ page, browser }) => {
    const me = (await (await page.request.get('/api/me')).json()) as { id: string };
    const name = `مشروع ${uniqueTag('portal')}`;
    const made = await page.request.post('/api/projects', { data: { name, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
    const id = ((await made.json()) as { id: string }).id;
    const link = (await (await page.request.post(`/api/projects/${id}/owner-link`, { headers: ORIGIN })).json()) as { url: string };
    const email = `client-${uniqueTag('p')}@example.com`;
    const person = (await (await page.request.post(`/api/projects/${id}/stakeholders`, { data: { name: 'مندوب العميل', email }, headers: ORIGIN })).json()) as { id: string };
    const { password } = (await (await page.request.post(`/api/projects/${id}/stakeholders/${person.id}/access`, { headers: ORIGIN })).json()) as { password: string };

    const visitor = await browser.newContext({ baseURL: 'http://localhost:4173', locale: 'ar' });
    const portal = await visitor.newPage();
    await portal.goto(new URL(link.url).pathname);
    await expect(portal.getByRole('heading', { name: 'تسجيل الدخول إلى متابعة المشروع' })).toBeVisible();
    await expect(portal.getByText(name)).toHaveCount(0);
    await portal.getByLabel('الإيميل').fill(email);
    await portal.getByLabel('كلمة السر').fill('not-the-password');
    await portal.getByRole('button', { name: 'دخول' }).click();
    await expect(portal.getByText('الإيميل أو كلمة السر غير صحيحة.')).toBeVisible();
    await portal.getByLabel('كلمة السر').fill(password);
    await portal.getByRole('button', { name: 'دخول' }).click();
    await expect(portal.getByRole('heading', { name })).toBeVisible();
    await expect(portal.getByText('مرحبًا، مندوب العميل')).toBeVisible();
    await portal.reload();
    await expect(portal.getByRole('heading', { name })).toBeVisible();
    const axe = (await import('@axe-core/playwright')).default;
    const results = await new axe({ page: portal }).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    await portal.getByRole('button', { name: 'خروج' }).click();
    await expect(portal.getByRole('heading', { name: 'تسجيل الدخول إلى متابعة المشروع' })).toBeVisible();
    await portal.reload();
    await expect(portal.getByRole('heading', { name: 'تسجيل الدخول إلى متابعة المشروع' })).toBeVisible();
    await visitor.close();
  });

  test('five wrong passwords lock the person and the manager opens the lock from the stakeholders tab', async ({ page, browser }) => {
    const me = (await (await page.request.get('/api/me')).json()) as { id: string };
    const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('lock')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
    const id = ((await made.json()) as { id: string }).id;
    const link = (await (await page.request.post(`/api/projects/${id}/owner-link`, { headers: ORIGIN })).json()) as { url: string };
    const email = `lock-${uniqueTag('l')}@example.com`;
    const person = (await (await page.request.post(`/api/projects/${id}/stakeholders`, { data: { name: 'مندوب مقفل', email }, headers: ORIGIN })).json()) as { id: string };
    await page.request.post(`/api/projects/${id}/stakeholders/${person.id}/access`, { headers: ORIGIN });
    const visitor = await browser.newContext({ baseURL: 'http://localhost:4173', locale: 'ar' });
    const portal = await visitor.newPage();
    await portal.goto(new URL(link.url).pathname);
    await portal.getByLabel('الإيميل').fill(email);
    for (let i = 0; i < 5; i += 1) {
      await portal.getByLabel('كلمة السر').fill(`wrong-${i}`);
      await portal.getByRole('button', { name: 'دخول' }).click();
      await expect(portal.getByRole('alert').first()).toBeVisible();
    }
    await expect(portal.getByText(/تم قفل الدخول مؤقتًا/)).toBeVisible();
    await visitor.close();
    await page.goto(`/projects/${id}/stake`);
    // The list is a table on a wide screen and cards on a phone: this project has one person, so the page-wide lookups are exact.
    await expect(page.getByText('مقفل مؤقتًا').first()).toBeVisible();
    await page.getByRole('button', { name: 'فتح القفل' }).first().click();
    await expect(page.getByText('مقفل مؤقتًا')).toHaveCount(0);
  });
});
