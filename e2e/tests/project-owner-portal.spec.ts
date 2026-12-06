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

  test('the plan the manager shared folds, switches to the time chart and passes axe, on a computer and a phone (FR-272 j-9)', async ({ page, browser }, info) => {
    const me = (await (await page.request.get('/api/me')).json()) as { id: string };
    const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('plan')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
    const id = ((await made.json()) as { id: string }).id;
    await page.request.put(`/api/projects/${id}/plan`, { data: { items: [{ level: 0, name: 'مرحلة التحليل' }, { level: 1, name: 'مخرج الوثائق' }, { level: 2, name: 'نشاط الجمع' }, { level: 3, name: 'ورقة العمل', start: '2026-12-01', end: '2026-12-20' }] }, headers: ORIGIN });
    await page.request.put(`/api/projects/${id}/owner-link/shares`, { data: { sections: ['plan'] }, headers: ORIGIN });
    const link = (await (await page.request.post(`/api/projects/${id}/owner-link`, { headers: ORIGIN })).json()) as { url: string };
    const email = `plan-${uniqueTag('p')}@example.com`;
    const person = (await (await page.request.post(`/api/projects/${id}/stakeholders`, { data: { name: 'مندوب الخطة', email }, headers: ORIGIN })).json()) as { id: string };
    const { password } = (await (await page.request.post(`/api/projects/${id}/stakeholders/${person.id}/access`, { headers: ORIGIN })).json()) as { password: string };
    const visitor = await browser.newContext({ baseURL: 'http://localhost:4173', locale: 'ar', viewport: info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
    const portal = await visitor.newPage();
    await portal.goto(new URL(link.url).pathname);
    await portal.getByLabel('الإيميل').fill(email);
    await portal.getByLabel('كلمة السر').fill(password);
    await portal.getByRole('button', { name: 'دخول' }).click();
    await expect(portal.getByRole('group', { name: 'ملخص الخطة' })).toBeVisible();
    await portal.getByRole('button', { name: 'طيّ مرحلة التحليل' }).click();
    await expect(portal.getByRole('button', { name: 'فتح مرحلة التحليل' })).toBeVisible();
    await portal.getByRole('button', { name: 'فتح الكل' }).click();
    await portal.getByRole('button', { name: 'مخطط زمني' }).click();
    await expect(portal.getByRole('region', { name: 'المخطط الزمني للخطة' })).toBeVisible();
    const axe = (await import('@axe-core/playwright')).default;
    const results = await new axe({ page: portal }).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    await portal.screenshot({ path: `test-results/plan-timeline.${info.project.name}.png`, fullPage: true });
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

  test('the owner party reads what was shared, answers a request recorded under their name, and the team previews the same without saving', async ({ page, browser }) => {
    const me = (await (await page.request.get('/api/me')).json()) as { id: string };
    const made = await page.request.post('/api/projects', { data: { name: `مشروع ${uniqueTag('act')}`, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
    const id = ((await made.json()) as { id: string }).id;
    const link = (await (await page.request.post(`/api/projects/${id}/owner-link`, { headers: ORIGIN })).json()) as { url: string };
    const email = `act-${uniqueTag('a')}@example.com`;
    const person = (await (await page.request.post(`/api/projects/${id}/stakeholders`, { data: { name: 'مندوب الإجراءات', email }, headers: ORIGIN })).json()) as { id: string };
    const { password } = (await (await page.request.post(`/api/projects/${id}/stakeholders/${person.id}/access`, { headers: ORIGIN })).json()) as { password: string };
    const request = (await (await page.request.post(`/api/projects/${id}/requests`, { data: { type: 'info', title: 'أرسلوا العنوان الوطني', dueAt: new Date(Date.now() + 3 * 86_400_000).toISOString() }, headers: ORIGIN })).json()) as { id: string };

    const visitor = await browser.newContext({ baseURL: 'http://localhost:4173', locale: 'ar' });
    const portal = await visitor.newPage();
    await portal.goto(new URL(link.url).pathname);
    await portal.getByLabel('الإيميل').fill(email);
    await portal.getByLabel('كلمة السر').fill(password);
    await portal.getByRole('button', { name: 'دخول' }).click();
    await expect(portal.getByTestId('portal-summary').getByText('بانتظاركم')).toBeVisible();
    await expect(portal.getByRole('tab', { name: 'الخطة' })).toHaveCount(0);
    await portal.locator('#portal-panel').getByText('أرسلوا العنوان الوطني').first().click();
    await expect(portal.getByText(/سيُسجَّل إجراؤكم باسم مندوب الإجراءات/).first()).toBeVisible();
    const axe = (await import('@axe-core/playwright')).default;
    const results = await new axe({ page: portal }).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    await portal.getByLabel('اكتبوا رسالة للفريق').fill('وصلنا الطلب وسنرد غدًا');
    await portal.getByRole('button', { name: 'إرسال', exact: true }).click();
    await expect(portal.getByText('وصلنا الطلب وسنرد غدًا')).toBeVisible();
    await portal.getByRole('button', { name: 'تم، تابعوا' }).click();
    await expect(portal.getByRole('dialog')).toHaveCount(0);
    await visitor.close();

    const mine = (await (await page.request.get(`/api/projects/${id}/requests`)).json()) as { id: string; actions: { action: string; side: string }[] }[];
    const after = mine.find((r) => r.id === request.id)!;
    expect(after.actions.map((a) => [a.action, a.side])).toEqual([['created', 'team'], ['responded', 'owner']]);
    const chat = (await (await page.request.get(`/api/projects/${id}/requests/${request.id}/messages`)).json()) as { side: string; body: string; author: { nameAr: string } | null }[];
    expect(chat.map((m) => [m.side, m.body, m.author?.nameAr])).toEqual([['owner', 'وصلنا الطلب وسنرد غدًا', 'مندوب الإجراءات']]);

    await page.goto(`/projects/${id}/owner-preview`);
    await expect(page.getByText(/لا يُحفظ ولا يُرسل شيء/)).toBeVisible();
    await page.locator('#portal-panel').getByText('أرسلوا العنوان الوطني').first().click();
    await page.getByRole('button', { name: 'تم، تابعوا' }).click();
    await expect(page.getByText('معاينة: لم يُحفظ شيء.')).toBeVisible();
    const unchanged = (await (await page.request.get(`/api/projects/${id}/requests`)).json()) as { id: string; actions: unknown[] }[];
    expect(unchanged.find((r) => r.id === request.id)!.actions).toHaveLength(2);
  });

  test('the welcome tour has a step for the owner party portal', async ({ page }) => {
    const steps = ((await (await page.request.get('/api/me/tour/general')).json()) as { steps: { key: string }[] }).steps.map((s) => s.key);
    expect(steps).toContain('project-owner');
  });
});
