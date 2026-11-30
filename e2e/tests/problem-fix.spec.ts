import { expect, test, type Page } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });

const ORIGIN = { origin: 'http://localhost:4173' };
const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
const CONTEXT = { pageTitle: 'التذاكر', path: '/tickets', language: 'ar', theme: 'light', viewport: '1280x720', browser: 'Chrome', appVersion: '', failedRequests: [], errors: [] };
const FIX_OFF = { enabled: false, mode: 'dry_run', maxRunsPerDay: 5, maxFiles: 15, maxLines: 400, ticketTypeIds: [] };

/** A department that receives tickets, with a type the reports may become (the shared database may hold none yet). */
async function ensureReportType(page: Page): Promise<string> {
  await adminModeOnViaApi(page);
  const options = (await (await page.request.get('/api/problem-report-settings/types')).json()) as { typeId: string }[];
  if (options.length > 0) return options[0]!.typeId;
  const desks = (await (await page.request.get('/api/tickets/setup/desks')).json()) as { orgNodeId: string }[];
  const desk = desks[0]!.orgNodeId;
  const settings = { receptionStatus: 'active', descriptionAr: null, descriptionEn: null, acceptsPersonal: false, defaultDueDays: 3, minLeadDays: 0, autoCloseDays: 4, reopenWindowDays: 7, staleAfterDays: 14 };
  expect((await page.request.put(`/api/tickets/setup/desks/${desk}`, { data: settings, headers: ORIGIN })).ok()).toBe(true);
  const type = { nameAr: 'بلاغات المنصة', nameEn: 'Platform reports', descriptionAr: null, descriptionEn: null, dueDays: null, isPersonal: false, isActive: true, handlerUserIds: [] };
  const created = await page.request.post(`/api/tickets/setup/desks/${desk}/types`, { data: type, headers: ORIGIN });
  expect(created.ok()).toBe(true);
  return ((await created.json()) as { id: string }).id;
}

/** The shared session is used by every spec: leave both switches off whatever a test did. */
test.afterEach(async ({ page }) => {
  await adminModeOnViaApi(page);
  await page.request.put('/api/problem-fix-settings', { data: FIX_OFF, headers: ORIGIN });
  await page.request.put('/api/problem-report-settings', { data: { enabled: false, ticketTypeId: null, analyzeWithAi: false, sendImageToAi: false, maxPerHour: 10 }, headers: ORIGIN });
});

test.describe('Solve with Claude: settings and the ticket page (FR-235, FR-239, FR-240)', () => {
  test('the GitHub tab opens the guide with the numbered steps and the secrets that go on GitHub', async ({ page }) => {
    await adminModeOnViaApi(page);
    await page.goto('/service-settings?tab=github');
    await expect(page.getByRole('tab', { name: 'GitHub', selected: true })).toBeVisible();
    // One service only; a table on a wide screen and a card on a phone, so the buttons are found on the page.
    await expect(page.getByText('GitHub Actions (الحل التلقائي للمشاكل)').first()).toBeVisible();
    await page.getByRole('button', { name: 'كيف أحصل على البيانات' }).click();
    const guide = page.getByRole('dialog');
    await expect(guide.getByRole('listitem')).toHaveCount(6);
    await expect(guide).toContainText('openssl rand -hex 32');
    await expect(guide).toContainText('PROBLEM_FIX_CALLBACK_SECRET');
    await expect(guide).toContainText('ANTHROPIC_API_KEY');
    await settled(page);
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.keyboard.press('Escape');
    await expect(guide).toHaveCount(0);
    await page.getByRole('button', { name: 'تعديل' }).click();
    const form = page.getByRole('dialog');
    await expect(form.getByText(/يُكتب بصيغة المالك\/الاسم/)).toBeVisible();
    await form.getByLabel('المستودع *').fill('../etc/passwd');
    await expect(form.getByText(/اكتب المستودع بصيغة المالك\/الاسم/)).toBeVisible();
    await settled(page);
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('the administrator chooses how far a run may go; the live mode warns, bad limits are refused, and the choice is saved', async ({ page }) => {
    await adminModeOnViaApi(page);
    await page.goto('/service-settings?tab=problem-report-settings');
    const card = page.getByRole('region', { name: 'الحل التلقائي' });
    await expect(card).toBeVisible();
    await expect(card.getByRole('radio', { name: /تجريبي: يفتح طلب الدمج فقط/ })).toBeChecked();
    await card.getByRole('radio', { name: /يدمج في dev وفي LIVE/ }).check();
    await expect(card.getByText(/الدمج في الإنتاج يعمل فقط على الخادم الذي يسمح به/)).toBeVisible();
    await card.getByLabel('أقصى عدد تشغيلات في اليوم').fill('99');
    await expect(card.getByText('أدخل رقمًا صحيحًا بين 1 و50.')).toBeVisible();
    await expect(card.getByRole('button', { name: 'حفظ' })).toBeDisabled();
    await card.getByLabel('أقصى عدد تشغيلات في اليوم').fill('3');
    await settled(page);
    await new Screen(page).expectNoSeriousA11yIssues();
    await card.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('حُفظت إعدادات الحل التلقائي')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('region', { name: 'الحل التلقائي' }).getByRole('radio', { name: /يدمج في dev وفي LIVE/ })).toBeChecked();
    await expect(page.getByRole('region', { name: 'الحل التلقائي' }).getByLabel('أقصى عدد تشغيلات في اليوم')).toHaveValue('3');
  });

  test('a report ticket shows no «Solve with Claude» button while the fix is off or GitHub is not connected', async ({ page }) => {
    test.setTimeout(120_000);
    const typeId = await ensureReportType(page);
    expect((await page.request.put('/api/problem-report-settings', { data: { enabled: true, ticketTypeId: typeId, analyzeWithAi: false, sendImageToAi: false, maxPerHour: 10 }, headers: ORIGIN })).ok()).toBe(true);
    const sent = await page.request.post('/api/problem-reports', { data: { note: 'القائمة لا تُحمَّل', context: CONTEXT }, headers: ORIGIN });
    expect(sent.ok()).toBe(true);
    const { ticketId } = (await sent.json()) as { ticketId: string };
    // On, but the GitHub connection is not set up in the browser tests' database: the API says «not available» and the page offers nothing.
    expect((await page.request.put('/api/problem-fix-settings', { data: { ...FIX_OFF, enabled: true, ticketTypeIds: [typeId] }, headers: ORIGIN })).ok()).toBe(true);
    const state = (await (await page.request.get(`/api/tickets/${ticketId}/claude-fix`)).json()) as { available: boolean; reason: string };
    expect(state).toMatchObject({ available: false, reason: 'not_configured' });
    await page.goto(`/tickets/${ticketId}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('بلاغ من صفحة');
    await expect(page.getByRole('button', { name: 'حلّ بـ Claude' })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'الحل التلقائي' })).toHaveCount(0);
    await settled(page);
    await new Screen(page).expectNoSeriousA11yIssues();
  });
});
