import { test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';

/** The table + Gantt layout at each zoom (not part of the suite). */
const OUT = join(import.meta.dirname, '..', 'compare-out');
const ORIGIN = { origin: 'http://localhost:4173' };
const item = (level: number, name: string, start: string | null = null, end: string | null = null, progress = 0) => ({ level, name, start, end, progress, milestone: false, ref: null, dependencies: [] });

test('split layout at each scale', async ({ browser }) => {
  mkdirSync(OUT, { recursive: true });
  const context = await browser.newContext({ storageState: ADMIN_STATE, locale: 'ar-SA', viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await adminModeOnViaApi(page);
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const made = await page.request.post('/api/projects', { data: { name: 'مشروع الفحص', zohoCode: String(Date.now()).slice(-7), managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  const id = ((await made.json()) as { id: string }).id;
  const items = [item(0, 'مرحلة'), item(1, 'مخرج'), item(2, 'عام'), item(3, 'أ', '2026-11-24', '2026-12-10', 60), item(3, 'ب', '2026-12-13', '2027-02-10'), item(0, 'مرحلة ٢'), item(1, 'مخرج ٢'), item(2, 'عام ٢'), item(3, 'ج', '2027-03-01', '2027-08-30')];
  const saved = await page.request.put(`/api/projects/${id}/plan`, { data: { items, dateMode: 'manual', dataDate: null }, headers: ORIGIN });
  if (!saved.ok()) throw new Error(await saved.text());
  for (const [scale, label] of [['day', 'يوم'], ['week', 'أسبوع'], ['month', 'شهر'], ['quarter', 'ربع']] as const) {
    await page.goto(`/projects/${id}/plan`);
    await page.waitForLoadState('networkidle');
    await page.getByText('جدول وجانت', { exact: true }).first().click();
    await page.getByLabel('المقياس').first().click();
    await page.getByRole('option', { name: label, exact: true }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(OUT, `scale-${scale}.png`), fullPage: true });
  }
  await page.goto(`/projects/${id}/plan`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'تعديل الخطة' }).first().click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(OUT, 'scale-edit.png'), fullPage: true });
});
