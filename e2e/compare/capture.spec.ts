import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';

/** Demo data of the artifact (its first project), written into the platform so both sides show the same facts. */
const ARTIFACT = process.env.ARTIFACT_HTML ?? '';
const OUT = join(import.meta.dirname, '..', 'compare-out');
const ORIGIN = { origin: 'http://localhost:4173' };
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;
const THEMES = ['light', 'dark'] as const;

/** [name, artifact hash, platform path suffix, platform settings tab or ''] */
const PAGES: [string, string, string][] = [
  ['overview', '#p-overview', 'overview'],
  ['files', '#p-files', 'files'],
  ['stake', '#p-stake', 'stake'],
  ['set-team', '#p-psettings|team', 'settings?tab=team'],
  ['set-stages', '#p-psettings|stg', 'settings?tab=stages'],
  ['set-invoice', '#p-psettings|inv', 'settings?tab=invoice'],
  ['set-log', '#p-psettings|log', 'settings?tab=log'],
  ['set-deleted', '#p-psettings|del', 'settings?tab=deleted'],
  ['set-details', '#p-psettings|det', 'settings?tab=details'],
];

async function seedProject(page: Page): Promise<string> {
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const client = await (await page.request.post('/api/clients', { data: { name: 'وزارة النقل والخدمات اللوجستية' }, headers: ORIGIN })).json();
  const made = await page.request.post('/api/projects', { data: { name: 'تطوير منتج معين', zohoCode: '3025150', clientId: client.id, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  const id = ((await made.json()) as { id: string }).id;
  const base = `/api/projects/${id}/stakeholders`;
  const names: [string, string, string][] = [['عبدالعزيز الراشد', 'a.alrashed@mot.example', '0551234567'], ['منى القحطاني', 'mona@mot.example', '0557654321'], ['سلطان الدوسري', 'sultan@mot.example', '0501112233']];
  const ids: string[] = [];
  for (const [name, email, phone] of names) ids.push(((await (await page.request.post(base, { data: { name, email, phone }, headers: ORIGIN })).json()) as { id: string }).id);
  await page.request.post(`${base}/${ids[2]}/access`, { headers: ORIGIN });
  await page.request.delete(`${base}/${ids[2]}/access`, { headers: ORIGIN });
  const docs = (await (await page.request.get(`/api/projects/${id}/files`)).json()) as { documents: { code: string }[] };
  for (const [code, url] of [['0.1', 'https://example.com/charter'], ['1.1', 'https://example.com/contract']]) await page.request.post(`/api/projects/${id}/files/documents/${code}`, { data: { url }, headers: ORIGIN });
  expect(docs.documents.length).toBeGreaterThan(0);
  return id;
}

async function shoot(page: Page, file: string): Promise<void> {
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: file, fullPage: true });
}

test('captures the artifact and the platform for every page, size and theme', async ({ browser }) => {
  mkdirSync(OUT, { recursive: true });
  const context = await browser.newContext({ storageState: ADMIN_STATE, locale: 'ar-SA' });
  const platform = await context.newPage();
  await adminModeOnViaApi(platform);
  const projectId = await seedProject(platform);
  const art = await browser.newContext({ locale: 'ar-SA' });
  for (const [sizeName, viewport] of Object.entries(SIZES)) {
    for (const theme of THEMES) {
      await platform.setViewportSize(viewport);
      await platform.addInitScript((t) => window.localStorage.setItem('theme', t), theme);
      const a = await art.newPage();
      await a.setViewportSize(viewport);
      await a.addInitScript((t) => window.localStorage.setItem('pm-theme', t), theme);
      for (const [name, hash, path] of PAGES) {
        const stem = `${name}.${sizeName}.${theme}`;
        await platform.goto(`/projects/${projectId}/${path}`);
        await platform.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
        await platform.waitForLoadState('networkidle');
        await shoot(platform, join(OUT, `${stem}.platform.png`));
        const [h, tab] = hash.split('|');
        await a.goto(`file://${ARTIFACT}${h}`);
        await a.evaluate(`document.documentElement.setAttribute('data-theme', '${theme}')`);
        if (tab) await a.evaluate(`A.stab('${tab}')`);
        await shoot(a, join(OUT, `${stem}.artifact.png`));
      }
      await a.close();
    }
  }
  writeFileSync(join(OUT, 'index.json'), JSON.stringify(PAGES.map((p) => p[0])));
  readFileSync(join(OUT, 'index.json'));
});
