import { test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';

/** The plan pages of the project against the design artifact, same demo plan on both sides (not part of the suite): `ARTIFACT_HTML=/path npx playwright test -c compare.config.ts compare/capture-plan.spec.ts`. */
const ARTIFACT = process.env.ARTIFACT_HTML ?? '';
const OUT = join(import.meta.dirname, '..', 'compare-out');
const ORIGIN = { origin: 'http://localhost:4173' };
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;
const THEMES = ['light', 'dark'] as const;

type Row = [number, string, string?, string?, number?, string?, string?, number?, string?];

function itemsOf(plan: Row[]) {
  return plan.map((r) => ({
    level: r[0], name: r[1], start: r[2] ?? null, end: r[3] ?? null, progress: r[4] ?? 0, milestone: !!r[7], ref: r[8],
    dependencies: (r[6] ?? '').split(',').map((x) => x.trim()).filter(Boolean).flatMap((x) => {
      const m = /^(\S+)\s+(FS|SS|FF|SF)([+-]\d+)?$/.exec(x);
      return m ? [{ pred: m[1] as string, type: m[2] as string, lag: m[3] ? Number(m[3]) : 0 }] : [];
    }),
  }));
}

async function shoot(page: Page, file: string): Promise<void> {
  await page.waitForTimeout(600);
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled', timeout: 30_000 });
}

test('captures the plan pages of the artifact and the platform', async ({ browser }) => {
  mkdirSync(OUT, { recursive: true });
  const context = await browser.newContext({ storageState: ADMIN_STATE, locale: 'ar-SA' });
  const platform = await context.newPage();
  await adminModeOnViaApi(platform);
  const me = (await (await platform.request.get('/api/me')).json()) as { id: string };
  const client = await (await platform.request.post('/api/clients', { data: { name: 'وزارة النقل والخدمات اللوجستية' }, headers: ORIGIN })).json();
  const made = await platform.request.post('/api/projects', { data: { name: 'تطوير منتج معين', zohoCode: '3025151', clientId: client.id, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  const id = ((await made.json()) as { id: string }).id;
  const art = await browser.newContext({ locale: 'ar-SA' });
  const probe = await art.newPage();
  await probe.goto(`file://${ARTIFACT}#p-plan`);
  const plan = (await probe.evaluate('PLAN')) as Row[];
  await probe.close();
  const saved = await platform.request.put(`/api/projects/${id}/plan`, { data: { items: itemsOf(plan), dateMode: 'manual', dataDate: null }, headers: ORIGIN });
  if (!saved.ok()) throw new Error(`plan save ${saved.status()} ${await saved.text()}`);
  const SHOTS: [string, string, string][] = [['plan-table', 'table', 't'], ['plan-split', 'split', 'tg'], ['plan-gantt', 'gantt', 'g'], ['plan-edit', 'edit', 'edit']];
  for (const [sizeName, viewport] of Object.entries(SIZES)) {
    for (const theme of THEMES) {
      await platform.setViewportSize(viewport);
      await platform.addInitScript((t) => window.localStorage.setItem('theme', t), theme);
      const a = await art.newPage();
      await a.setViewportSize(viewport);
      await a.addInitScript((t) => window.localStorage.setItem('pm-theme', t), theme);
      for (const [name, layout, mode] of SHOTS) {
        const stem = `${name}.${sizeName}.${theme}`;
        await platform.goto(`/projects/${id}/plan`);
        await platform.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
        await platform.waitForLoadState('networkidle');
        if (layout === 'edit') await platform.getByRole('button', { name: 'تعديل الخطة' }).first().click();
        else await platform.getByText(layout === 'table' ? 'جدول' : layout === 'split' ? 'جدول وجانت' : 'جانت', { exact: true }).first().click({ timeout: 10_000 });
        await shoot(platform, join(OUT, `${stem}.platform.png`));
        await a.goto(`file://${ARTIFACT}#p-plan`);
        await a.evaluate(`document.documentElement.setAttribute('data-theme', '${theme}')`);
        await a.evaluate(mode === 'edit' ? `A.pedit()` : `A.pmd('${mode}')`);
        await shoot(a, join(OUT, `${stem}.artifact.png`));
      }
      await a.close();
    }
  }
});
