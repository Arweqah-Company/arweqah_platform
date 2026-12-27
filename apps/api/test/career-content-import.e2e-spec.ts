import { CorePermission, type CareerContentImportResultDto, type CareerTitleContentDto, type PermissionGrant } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { complete } from './helpers/career-content';
import { chainScenario } from './helpers/title-chain';
import { useTestApp } from './setup/test-app';

const KEYS = [CorePermission.CareerContentView, CorePermission.CareerContentEdit, CorePermission.CareerContentImport];
const grants = (without?: string): PermissionGrant[] => KEYS.filter((k) => k !== without).map((key) => ({ key, scope: 'all' as const }));
const REQUIRED = { required: [{ when: 'أول شهر', lines: ['قراءة الدليل'], deadline: null }], ackText: 'إقرار جديد' };

describe('The content file of the career paths (FR-290)', () => {
  const t = useTestApp();

  async function setup(withGrants: PermissionGrant[] = grants()) {
    const s = await chainScenario(t);
    const hr = await t.factories.signIn(await t.factories.user({ grants: withGrants }));
    const post = (body: object) => hr.post('/api/career/content-import').send({ titleCode: s.rep.code, ...body });
    const save = () => hr.put(`/api/career/titles/${s.rep.id}/content`).send({ content: complete }).expect(200);
    const stored = async () => (await hr.get(`/api/career/titles/${s.rep.id}/content`).expect(200)).body as CareerTitleContentDto;
    return { ...s, hr, post, save, stored };
  }

  it('FR-290 a dry run (the default) reports the change and saves nothing', async () => {
    const s = await setup();
    await s.save();
    const res = (await s.post({ content: REQUIRED }).expect(200)).body as CareerContentImportResultDto;
    expect(res).toEqual({ dryRun: true, status: 'updated', reason: null, version: 1 });
    expect((await s.stored()).version).toBe(1);
  });

  it('FR-290 replaces only what the file holds, keeps the unit ids, and saves nothing the second time', async () => {
    const s = await setup();
    await s.save();
    const before = (await s.stored()).content;
    await s.post({ content: REQUIRED, dryRun: false, expectedVersion: 1 }).expect(200);
    const after = await s.stored();
    expect(after.version).toBe(2);
    expect(after.content).toEqual({ ...before, ...REQUIRED });
    const { periods } = before.learning;
    const sameUnits = periods.map((p) => ({ ...p, units: p.units.map((u) => ({ ...u, id: undefined, link: 'https://learn.example/u' })) }));
    await s.post({ content: { learning: { periods: sameUnits } }, dryRun: false, expectedVersion: 2 }).expect(200);
    expect((await s.stored()).content.learning.periods[0]!.units[0]!.id).toBe(periods[0]!.units[0]!.id);
    const again = (await s.post({ content: REQUIRED, dryRun: false, expectedVersion: 3 }).expect(200)).body as CareerContentImportResultDto;
    expect(again.status).toBe('unchanged');
    expect((await s.stored()).version).toBe(3);
  });

  it('FR-290 creates the content of a title that had none, as a draft', async () => {
    const s = await setup();
    await s.post({ content: REQUIRED, dryRun: false, expectedVersion: 0 }).expect(200);
    expect(await s.stored()).toMatchObject({ version: 1, status: 'draft', content: { ackText: 'إقرار جديد', summary: '' } });
  });

  it('FR-290 refuses an unknown code, an empty request, a wrong value and a person without the import key', async () => {
    const s = await setup();
    const unknown = (await s.post({ titleCode: 'XX.00', content: REQUIRED }).expect(200)).body as CareerContentImportResultDto;
    expect(unknown).toMatchObject({ status: 'rejected', reason: 'title_not_found' });
    await s.post({ content: {} }).expect(400);
    await s.post({ content: { ackText: 'x'.repeat(501) } }).expect(400);
    const other = await setup(grants(CorePermission.CareerContentImport));
    await other.post({ content: REQUIRED }).expect(403);
  });

  it('FR-290 refuses to save over an edit made after the preview, and saves against the previewed version', async () => {
    const s = await setup();
    await s.save();
    const preview = (await s.post({ content: REQUIRED }).expect(200)).body as { version: number };
    expect(preview.version).toBe(1);
    await s.hr.put(`/api/career/titles/${s.rep.id}/content`).send({ content: { ...complete, ackText: 'تعديل زميل' }, expectedVersion: 1 }).expect(200);
    const late = (await s.post({ content: REQUIRED, dryRun: false, expectedVersion: preview.version }).expect(200)).body as CareerContentImportResultDto;
    expect(late).toMatchObject({ status: 'rejected', reason: 'content_changed' });
    expect((await s.stored()).content.ackText).toBe('تعديل زميل');
    await s.post({ content: REQUIRED, dryRun: false }).expect(400);
  });
});
