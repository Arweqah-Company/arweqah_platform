import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { apiOf, seedPeople, seedProject, type Person, type Seeded } from '../support/lifecycle-seed';
import { uniqueTag } from '../support/org-data';

/** Plan §29: one project with eight team roles, every area filled, each role signed into (as the administrator working as them) and its screens captured; problems found are written to docs/lifecycle-run/findings-ui.json. */
test.use({ storageState: ADMIN_STATE });
test.setTimeout(1_800_000);

const OUT = join(process.cwd(), '..', 'docs', 'lifecycle-run', 'screens');
const ORIGIN = { origin: 'http://localhost:4173' };
const TABS = ['overview', 'plan', 'requests', 'records', 'targets', 'files', 'payments', 'costs', 'reports', 'chat', 'stake', 'settings'] as const;
const findings: { where: string; what: string }[] = [];
const found = (where: string, what: string): void => { findings.push({ where, what }); };

async function shoot(page: Page, folder: string, name: string): Promise<void> {
  mkdirSync(join(OUT, folder), { recursive: true });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.screenshot({ path: join(OUT, folder, `${name}.png`), fullPage: false });
}

async function visit(page: Page, who: string, url: string, name: string): Promise<void> {
  const errors: string[] = [];
  const onConsole = (m: { type: () => string; text: () => string }) => { if (m.type() === 'error' && !/favicon|401|403|404|Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 160)); };
  const onFail = (r: { status: () => number; url: () => string }) => { if (r.status() >= 500) errors.push(`HTTP ${r.status()} ${r.url().slice(-80)}`); };
  page.on('console', onConsole);
  page.on('response', onFail);
  await page.goto(url);
  await page.waitForTimeout(600);
  await shoot(page, who, name);
  page.off('console', onConsole);
  page.off('response', onFail);
  for (const e of new Set(errors)) found(`${who} · ${name}`, e);
}

test('the lifecycle project, entered as each of the eight roles', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'one pass on the computer; the phone is a separate pass');
  await adminModeOnViaApi(page);
  const api = apiOf(page);
  const sec = await api.get<{ requestsPerMinute: number; trustedDeviceDays: number }>('/security-settings');
  await api.put('/security-settings', { trustedDeviceDays: sec.trustedDeviceDays, requestsPerMinute: 100000, impersonationEnabled: 1, impersonationIdleMinutes: 60 });
  const tag = uniqueTag('lc');
  const people: Person[] = await seedPeople(api, tag);
  // The project is made and filled as its manager (the administrator is not on the team and holds none of its keys).
  expect((await page.request.post(`/api/impersonation/${people[0]!.userId}`, { headers: ORIGIN })).status()).toBe(204);
  const seeded: Seeded = await seedProject(api, people, tag);
  await page.request.post('/api/impersonation/stop', { headers: ORIGIN });
  writeFileSync(join(OUT, '..', 'seed.json'), JSON.stringify({ tag, seeded, people }, null, 2));

  // The administrator's own view of the whole project.
  for (const tab of TABS) await visit(page, '00-admin', `/projects/${seeded.projectId}/${tab}`, tab);

  // Each role: work as the person, open every tab.
  for (const [i, person] of people.entries()) {
    const res = await page.request.post(`/api/impersonation/${person.userId}`, { headers: ORIGIN });
    expect(res.status(), `impersonate ${person.role}`).toBe(204);
    const who = `${String(i + 1).padStart(2, '0')}-${person.role.replaceAll(' ', '-')}`;
    for (const tab of TABS) await visit(page, who, `/projects/${seeded.projectId}/${tab}`, tab);
    await page.request.post('/api/impersonation/stop', { headers: ORIGIN });
  }
  // English (LTR) and the phone, as the manager.
  expect((await page.request.post(`/api/impersonation/${people[0]!.userId}`, { headers: ORIGIN })).status()).toBe(204);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tab of ['overview', 'plan', 'requests', 'costs', 'payments', 'reports', 'chat']) await visit(page, '20-phone-manager', `/projects/${seeded.projectId}/${tab}`, tab);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`/projects/${seeded.projectId}/overview`);
  await page.getByRole('button', { name: 'English' }).click();
  for (const tab of ['overview', 'requests', 'reports', 'chat']) await visit(page, '21-english-manager', `/projects/${seeded.projectId}/${tab}`, tab);
  await page.request.post('/api/impersonation/stop', { headers: ORIGIN });

  // The owner party in its portal: its own person, no platform account.
  const portal = await page.context().browser()!.newContext({ baseURL: 'http://localhost:4173', locale: 'ar' });
  const door = await portal.newPage();
  await door.goto(new URL(seeded.portalUrl).pathname);
  await door.getByLabel('الإيميل').fill(seeded.stakeholderEmail);
  await door.getByLabel('كلمة السر').fill(seeded.stakeholderPassword);
  await door.getByRole('button', { name: 'دخول' }).click();
  await door.waitForTimeout(1200);
  await shoot(door, '30-owner-portal', 'home');
  for (const tab of await door.getByRole('tab').all()) {
    const name = (await tab.textContent())?.trim() ?? 'tab';
    await tab.click();
    await door.waitForTimeout(500);
    await shoot(door, '30-owner-portal', name.replaceAll(/\s+/g, '-'));
  }
  await portal.close();
  writeFileSync(join(OUT, '..', 'findings-ui.json'), JSON.stringify(findings, null, 2));
  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
