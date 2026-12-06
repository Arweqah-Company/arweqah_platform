import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';

/** Screenshots of the owner party's portal (what the client sees): `npx playwright test -c compare.config.ts compare/capture-portal.spec.ts`. */
const OUT = join(import.meta.dirname, '..', 'compare-out', 'portal');
const ORIGIN = { origin: 'http://localhost:4173' };
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;

test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

test('owner portal screenshots', async ({ page, browser }) => {
  mkdirSync(OUT, { recursive: true });
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const made = await page.request.post('/api/projects', { data: { name: 'تطوير منتج معين', zohoCode: '3025150', managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  const id = ((await made.json()) as { id: string }).id;
  const link = (await (await page.request.post(`/api/projects/${id}/owner-link`, { headers: ORIGIN })).json()) as { url: string };
  const person = (await (await page.request.post(`/api/projects/${id}/stakeholders`, { data: { name: 'منى القحطاني', email: 'mona@mot.example' }, headers: ORIGIN })).json()) as { id: string };
  const { password } = (await (await page.request.post(`/api/projects/${id}/stakeholders/${person.id}/access`, { headers: ORIGIN })).json()) as { password: string };
  for (const [type, title, days] of [['info', 'أرسلوا العنوان الوطني', 3], ['approval', 'اعتماد وثيقة النطاق', 5], ['info', 'تأكيد موعد الاجتماع', -1]] as const) {
    await page.request.post(`/api/projects/${id}/requests`, { data: { type, title, dueAt: new Date(Date.now() + days * 86_400_000).toISOString() }, headers: ORIGIN });
  }
  for (const [name, size] of Object.entries(SIZES)) {
    const visitor = await browser.newContext({ baseURL: 'http://localhost:4173', locale: 'ar', viewport: size });
    const portal = await visitor.newPage();
    await portal.goto(new URL(link.url).pathname);
    await expect(portal.getByRole('heading', { name: 'تسجيل الدخول إلى متابعة المشروع' })).toBeVisible();
    await portal.screenshot({ path: join(OUT, `1-login.${name}.png`) });
    await portal.getByLabel('الإيميل').fill('mona@mot.example');
    await portal.getByLabel('كلمة السر').fill(password);
    await portal.getByRole('button', { name: 'دخول' }).click();
    await expect(portal.getByTestId('portal-summary')).toBeVisible();
    await portal.screenshot({ path: join(OUT, `2-home.${name}.png`), fullPage: true });
    await portal.locator('#portal-panel').getByText('أرسلوا العنوان الوطني').first().click();
    await expect(portal.getByRole('dialog')).toBeVisible();
    await portal.screenshot({ path: join(OUT, `3-request-dialog.${name}.png`) });
    await portal.keyboard.press('Escape');
    for (const [i, tab] of ['الخطة', 'المدفوعات', 'الملفات'].entries()) {
      const t = portal.getByRole('tab', { name: tab });
      if (await t.count()) { await t.click(); await portal.waitForTimeout(400); await portal.screenshot({ path: join(OUT, `${4 + i}-tab.${name}.png`), fullPage: true }); }
    }
    await visitor.close();
  }
  await page.goto(`/projects/${id}/owner-preview`);
  await expect(page.getByText(/لا يُحفظ ولا يُرسل شيء/)).toBeVisible();
  await page.screenshot({ path: join(OUT, '7-team-preview.desktop.png'), fullPage: true });
});
