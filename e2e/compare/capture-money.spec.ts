import { test, type Locator, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';

/** The costs and the payments-and-contract pages against the design artifact, same demo data on both sides (not part of the suite): `ARTIFACT_HTML=/path npx playwright test -c compare.config.ts compare/capture-money.spec.ts`. */
const ARTIFACT = process.env.ARTIFACT_HTML ?? '';
const OUT = join(import.meta.dirname, '..', 'compare-out');
const ORIGIN = { origin: 'http://localhost:4173' };
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;
const THEMES = ['light', 'dark'] as const;

interface Demo {
  plan: [number, string, string?, string?][];
  contract: { no: string; sign: string; party: string };
  contractValue: number;
  vat: number;
  pays: { n: string; pc: number; date: string; dl: string[] }[];
  changes: { t: string; date: string; dur: number; val: number; desc: string; dl: string[] }[];
  lines: { dv: string; name: string; amt: number; desc: string; st: string; spent: number; date: string; who: string }[];
}

async function shoot(page: Page, file: string, of?: Locator): Promise<void> {
  await page.waitForTimeout(600);
  if (of) await of.screenshot({ path: file, animations: 'disabled', timeout: 30_000 });
  else await page.screenshot({ path: file, fullPage: true, animations: 'disabled', timeout: 30_000 });
}

const post = async (page: Page, url: string, data: unknown, method: 'post' | 'put' = 'post') => {
  const res = await page.request[method](url, { data, headers: ORIGIN });
  if (!res.ok()) throw new Error(`${method} ${url} ${res.status()} ${await res.text()}`);
  return res;
};

async function seed(page: Page, demo: Demo): Promise<string> {
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const client = await (await page.request.post('/api/clients', { data: { name: 'وزارة النقل والخدمات اللوجستية' }, headers: ORIGIN })).json();
  const made = await post(page, '/api/projects', { name: 'تطوير منتج معين', zohoCode: `30${Date.now() % 100000}`, clientId: client.id, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' });
  const id = ((await made.json()) as { id: string }).id;
  const items = demo.plan.map((r) => ({ level: r[0], name: r[1].replace(/\s*\(MN-\d+\)/, ''), start: r[2] ?? null, end: r[3] ?? null }));
  const plan = (await (await post(page, `/api/projects/${id}/plan`, { items, dateMode: 'manual' }, 'put')).json()) as { rows: { id: string; level: number; name: string }[] };
  const byCode = new Map(demo.plan.filter((r) => r[0] === 1).map((r) => [/\((MN-\d+)\)/.exec(r[1])?.[1] ?? '', r[1].replace(/\s*\(MN-\d+\)/, '')]));
  const idOf = (code: string) => plan.rows.find((r) => r.level === 1 && r.name === byCode.get(code))?.id;
  const ids = (codes: string[]) => codes.flatMap((c) => (idOf(c) ? [idOf(c) as string] : []));
  await post(page, `/api/projects/${id}/contract`, { contractNo: demo.contract.no, signedOn: demo.contract.sign, value: demo.contractValue, vatPercent: demo.vat, party: demo.contract.party, ourRole: 'solo' }, 'put');
  for (const c of demo.changes) await post(page, `/api/projects/${id}/changes`, { title: c.t, requestedOn: c.date, valueImpact: c.val, durationImpact: c.dur, description: c.desc, deliverableIds: ids(c.dl) });
  await post(page, `/api/projects/${id}/payments`, { payments: demo.pays.map((p) => ({ name: p.n, amount: Math.round(p.pc * demo.contractValue) / 100, dueOn: p.date, deliverableIds: ids(p.dl) })) }, 'put');
  const costs = (await (await page.request.get(`/api/projects/${id}/costs`)).json()) as { catalog: { id: string; name: string }[] };
  for (const l of demo.lines) {
    const item = costs.catalog.find((x) => x.name === l.name);
    const deliverableId = idOf(l.dv);
    if (!item || !deliverableId) continue;
    await post(page, `/api/projects/${id}/costs/lines`, { deliverableId, lines: [{ expenseItemId: item.id, description: l.desc, planned: l.amt, expectedOn: l.date || null, beneficiary: l.who, stage: l.st, spent: l.st === 'spent' || l.st === 'unsettled' ? l.spent : null }] });
  }
  await startFirstPayment(page, id);
  return id;
}

/** The first payment is put at the draft stage with its first steps done, as the artifact shows it (a step whose key the person lacks is left). */
async function startFirstPayment(page: Page, id: string): Promise<void> {
  const first = ((await (await page.request.get(`/api/projects/${id}/payments`)).json()) as { payments: { id: string }[] }).payments[0]?.id;
  if (!first) return;
  await page.request.put(`/api/projects/${id}/payments/${first}/stage`, { data: { stage: 'draft' }, headers: ORIGIN });
  for (const step of ['d1', 'd2']) await page.request.post(`/api/projects/${id}/payments/${first}/steps/${step}`, { data: {}, headers: ORIGIN });
}

test('captures the costs and the payments and contract pages of the artifact and the platform', async ({ browser }) => {
  mkdirSync(OUT, { recursive: true });
  const context = await browser.newContext({ storageState: ADMIN_STATE, locale: 'ar-SA' });
  const platform = await context.newPage();
  await adminModeOnViaApi(platform);
  const art = await browser.newContext({ locale: 'ar-SA' });
  const probe = await art.newPage();
  await probe.goto(`file://${ARTIFACT}#p-costs`);
  const demo = (await probe.evaluate(`(() => { const name = (id) => { const walk = (xs) => { for (const x of xs) { if (x.id === id) return x.n; const f = walk(x.ch || []); if (f) return f; } return null; }; return walk(EXP); };
    return { plan: PLAN, contract: { no: CTR.no, sign: CTR.sign, party: CTR.party }, contractValue: CONTRACT, vat: VAT,
      pays: PAYS.map((p) => ({ n: p.n, pc: p.pc, date: p.date, dl: p.dl })), changes: CHGS.map((c) => ({ t: c.t, date: c.date, dur: c.dur, val: c.val, desc: c.desc, dl: c.dl })),
      lines: bLines().map((l) => ({ dv: l.dv, name: name(l.item), amt: l.amt, desc: l.desc, st: l.st, spent: l.spent, date: l.date, who: l.who })) }; })()`)) as Demo;
  await probe.close();
  const id = await seed(platform, demo);
  /** Dialogs opened from the payments table: the artifact's row button and the platform's row action. */
  const OPEN: Record<string, [string, string]> = { path: ['[data-v="paypath:0"]', 'مسار الدفعة'], print: ['[data-v="pprint:0"]', 'طباعة فاتورة أو مسودة'] };
  const SHOTS: [string, string, string, string, string?][] = [
    ['costs-budget', 'costs', '', `A.ctab('budget')`],
    ['costs-items', 'costs', 'بنود الصرف', `A.ctab('items')`],
    ['costs-month', 'costs', 'حسب الشهر', `A.ctab('month')`],
    ['payments-contract', 'payments', '', `A.ptab('contract')`],
    ['payments-pays', 'payments', 'الدفعات', `A.ptab('pays')`],
    ['payments-path', 'payments', 'الدفعات', `A.ptab('pays')`, 'path'],
    ['payments-print', 'payments', 'الدفعات', `A.ptab('pays')`, 'print'],
  ];
  for (const [sizeName, viewport] of Object.entries(SIZES)) {
    for (const theme of THEMES) {
      await platform.setViewportSize(viewport);
      await platform.addInitScript((t) => window.localStorage.setItem('theme', t), theme);
      const a = await art.newPage();
      await a.setViewportSize(viewport);
      await a.addInitScript((t) => window.localStorage.setItem('pm-theme', t), theme);
      for (const [name, tab, label, call, dialog] of SHOTS.filter(([n]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(n))) {
        const stem = `${name}.${sizeName}.${theme}`;
        await platform.goto(`/projects/${id}/${tab}`);
        await platform.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
        await platform.waitForLoadState('networkidle');
        if (label) await platform.getByRole('tab', { name: label, exact: true }).click();
        if (dialog) await platform.getByRole('button', { name: (OPEN[dialog] as [string, string])[1] }).first().click();
        await shoot(platform, join(OUT, `${stem}.platform.png`), dialog ? platform.getByRole('dialog').last() : undefined);
        if (dialog) await platform.keyboard.press('Escape');
        await a.goto(`file://${ARTIFACT}#p-${tab}`);
        await a.evaluate(`document.documentElement.setAttribute('data-theme', '${theme}')`);
        await a.evaluate(call);
        if (dialog) await a.locator((OPEN[dialog] as [string, string])[0]).first().click();
        await shoot(a, join(OUT, `${stem}.artifact.png`), dialog ? a.locator('.dlg') : undefined);
        if (dialog) await a.locator('.dlg [data-a="dclose"]').first().click();
      }
      await a.close();
    }
  }
});
