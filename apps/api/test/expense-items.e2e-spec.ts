import { CorePermission, type ExpenseItemDto, type ExpenseStatsDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { EXPENSE_SEED } from '../src/database/seeds/data/expense-categories.data';
import { ExpenseItemsDefaultsService } from '../src/modules/expense-items/application/services/expense-items-defaults.service';
import { ExpenseUsagePort } from '../src/modules/expense-items/domain/contracts/expense-usage.port';
import { emptyUsage } from '../src/modules/expense-items/domain/rules/expense-usage';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const KEYS = [CorePermission.ExpenseItemsView, CorePermission.ExpenseItemsCreate, CorePermission.ExpenseItemsUpdate, CorePermission.ExpenseItemsDelete, CorePermission.ExpenseItemsStats, CorePermission.ExpenseItemsExport, CorePermission.ExpenseItemsImport];
const grants = (keys: string[] = KEYS) => keys.map((key) => ({ key, scope: ALL }));

describe('Expense items: the catalog of stamps, groups and items shared by every project (FR-261)', () => {
  const t = useTestApp();
  const as = async (keys?: string[]) => t.factories.signIn(await t.factories.user({ grants: grants(keys) }));

  it('adds a stamp, a group under it and an item under the group; the code follows the position and the figures are zero (FR-261)', async () => {
    const agent = await as();
    const stamp = await agent.post('/api/expense-items').send({ name: 'طابع اختبار' }).expect(201);
    const second = await agent.post('/api/expense-items').send({ name: 'طابع ثانٍ' }).expect(201);
    const group = await agent.post('/api/expense-items').send({ parentId: stamp.body.id, name: 'مجموعة أولى' }).expect(201);
    const group2 = await agent.post('/api/expense-items').send({ parentId: stamp.body.id, name: 'مجموعة ثانية' }).expect(201);
    const item = await agent.post('/api/expense-items').send({ parentId: group2.body.id, name: 'بند أول' }).expect(201);
    expect(stamp.body).toMatchObject({ level: 1, code: '1', parentId: null, path: ['طابع اختبار'], childrenCount: 0, selectable: false, projects: 0, budget: 0, spent: 0 });
    expect(second.body.code).toBe('2');
    expect(group.body).toMatchObject({ level: 2, code: '1.1', selectable: true });
    expect(group2.body.code).toBe('1.2');
    expect(item.body).toMatchObject({ level: 3, code: '1.2.1', path: ['طابع اختبار', 'مجموعة ثانية', 'بند أول'], selectable: true });
    const list = (await agent.get('/api/expense-items').expect(200)).body as ExpenseItemDto[];
    expect(list.map((n) => n.code)).toEqual(['1', '1.1', '1.2', '1.2.1', '2']);
    expect(list.find((n) => n.code === '1.2')).toMatchObject({ childrenCount: 1, selectable: false });
    expect(list[0]?.byStage.map((s) => s.stage)).toEqual(['planned', 'due', 'spent', 'unsettled', 'cancelled']);
  });

  it('never reuses the position of a deleted node', async () => {
    const agent = await as();
    const a = await agent.post('/api/expense-items').send({ name: 'أولى' }).expect(201);
    await agent.delete(`/api/expense-items/${a.body.id}`).expect(204);
    expect((await agent.post('/api/expense-items').send({ name: 'ثانية' }).expect(201)).body.code).toBe('2');
  });

  it('refuses a name already used in the same level under the same parent (409) but allows it elsewhere; a rename keeps the level and code', async () => {
    const agent = await as();
    const s1 = await agent.post('/api/expense-items').send({ name: 'طابع أ' }).expect(201);
    const s2 = await agent.post('/api/expense-items').send({ name: 'طابع ب' }).expect(201);
    expect((await agent.post('/api/expense-items').send({ name: ' طابع أ ' }).expect(409)).body.code).toBe('EXPENSE_NAME_TAKEN');
    const g = await agent.post('/api/expense-items').send({ parentId: s1.body.id, name: 'ضيافة' }).expect(201);
    expect((await agent.post('/api/expense-items').send({ parentId: s1.body.id, name: 'ضيافة' }).expect(409)).body.code).toBe('EXPENSE_NAME_TAKEN');
    await agent.post('/api/expense-items').send({ parentId: s2.body.id, name: 'ضيافة' }).expect(201);
    const renamed = await agent.put(`/api/expense-items/${g.body.id}`).send({ name: 'ضيافة وتجهيز' }).expect(200);
    expect(renamed.body).toMatchObject({ name: 'ضيافة وتجهيز', level: 2, code: '1.1' });
    expect((await agent.put(`/api/expense-items/${s2.body.id}`).send({ name: 'طابع أ' }).expect(409)).body.code).toBe('EXPENSE_NAME_TAKEN');
    await agent.put(`/api/expense-items/${s2.body.id}`).send({ name: 'طابع ب', parentId: s1.body.id }).expect(400);
  });

  it('adds nothing under an item and refuses an unknown parent', async () => {
    const agent = await as();
    const s = await agent.post('/api/expense-items').send({ name: 'طابع' }).expect(201);
    const g = await agent.post('/api/expense-items').send({ parentId: s.body.id, name: 'مجموعة' }).expect(201);
    const i = await agent.post('/api/expense-items').send({ parentId: g.body.id, name: 'بند' }).expect(201);
    expect((await agent.post('/api/expense-items').send({ parentId: i.body.id, name: 'تحت البند' }).expect(422)).body.code).toBe('EXPENSE_PARENT_NOT_ALLOWED');
    await agent.post('/api/expense-items').send({ parentId: '00000000-0000-4000-8000-000000000999', name: 'بلا أب' }).expect(404);
  });

  it('refuses to delete a node that has children, saying how many (422), and deletes it once they are gone', async () => {
    const agent = await as();
    const s = await agent.post('/api/expense-items').send({ name: 'طابع الحذف' }).expect(201);
    const g1 = await agent.post('/api/expense-items').send({ parentId: s.body.id, name: 'مجموعة 1' }).expect(201);
    await agent.post('/api/expense-items').send({ parentId: s.body.id, name: 'مجموعة 2' }).expect(201);
    const refused = await agent.delete(`/api/expense-items/${s.body.id}`).expect(422);
    expect(refused.body).toMatchObject({ code: 'EXPENSE_NODE_HAS_CHILDREN', details: { count: 2 } });
    await agent.delete(`/api/expense-items/${g1.body.id}`).expect(204);
    expect((await agent.delete(`/api/expense-items/${s.body.id}`).expect(422)).body.details).toEqual({ count: 1 });
  });

  it('refuses to delete a node the projects use (422) with the figures, through the usage port', async () => {
    const agent = await as();
    const s = await agent.post('/api/expense-items').send({ name: 'طابع مستخدم' }).expect(201);
    const port = t.app.get(ExpenseUsagePort);
    const spy = vi.spyOn(port, 'usageOf').mockImplementation((subtrees) => Promise.resolve(new Map([...subtrees.keys()].map((id) => [id, { ...emptyUsage(), projects: 2, budget: 5000, spent: 1200 }]))));
    const refused = await agent.delete(`/api/expense-items/${s.body.id}`).expect(422);
    expect(refused.body).toMatchObject({ code: 'EXPENSE_NODE_IN_USE', details: { projects: 2, budget: 5000, spent: 1200 } });
    spy.mockRestore();
    await agent.delete(`/api/expense-items/${s.body.id}`).expect(204);
  });

  it('returns the stats of a node: path, figures, five stages and the lines (zeros and empty until budgets exist)', async () => {
    const agent = await as();
    const s = await agent.post('/api/expense-items').send({ name: 'طابع الإحصاء' }).expect(201);
    const g = await agent.post('/api/expense-items').send({ parentId: s.body.id, name: 'مجموعة الإحصاء' }).expect(201);
    const stats = (await agent.get(`/api/expense-items/${g.body.id}/stats`).expect(200)).body as ExpenseStatsDto;
    expect(stats).toMatchObject({ id: g.body.id, name: 'مجموعة الإحصاء', path: ['طابع الإحصاء', 'مجموعة الإحصاء'], projects: 0, budget: 0, spent: 0, remaining: 0, lines: [] });
    expect(stats.byStage).toHaveLength(5);
    await agent.get('/api/expense-items/00000000-0000-4000-8000-000000000999/stats').expect(404);
  });

  it('validates the input (400): a short name, a bad parent id, an unknown field', async () => {
    const agent = await as();
    await agent.post('/api/expense-items').send({ name: 'أ' }).expect(400);
    await agent.post('/api/expense-items').send({ name: 'اسم صحيح', parentId: 'not-a-uuid' }).expect(400);
    await agent.post('/api/expense-items').send({ name: 'اسم صحيح', level: 2 }).expect(400);
  });

  it('returns 404 for an unknown node and 403 for every action without its key', async () => {
    const agent = await as();
    await agent.put('/api/expense-items/00000000-0000-4000-8000-000000000999').send({ name: 'غير موجود' }).expect(404);
    await agent.delete('/api/expense-items/00000000-0000-4000-8000-000000000999').expect(404);
    const keep = await agent.post('/api/expense-items').send({ name: 'للمنع' }).expect(201);
    const plain = await as([]);
    await plain.get('/api/expense-items').expect(403);
    await plain.post('/api/expense-items').send({ name: 'ممنوع' }).expect(403);
    const viewer = await as([CorePermission.ExpenseItemsView]);
    await viewer.get('/api/expense-items').expect(200);
    await viewer.get(`/api/expense-items/${keep.body.id}/stats`).expect(403);
    await viewer.put(`/api/expense-items/${keep.body.id}`).send({ name: 'ممنوع تعديل' }).expect(403);
    await viewer.delete(`/api/expense-items/${keep.body.id}`).expect(403);
  });

  it('records an audit entry for add, rename and delete', async () => {
    const agent = await as();
    const n = await agent.post('/api/expense-items').send({ name: 'للتدقيق' }).expect(201);
    await agent.put(`/api/expense-items/${n.body.id}`).send({ name: 'للتدقيق 2' }).expect(200);
    await agent.delete(`/api/expense-items/${n.body.id}`).expect(204);
    await vi.waitFor(async () => {
      const rows: { action: string }[] = await t.db.query(`SELECT action FROM audit_logs WHERE entity_type = 'expense_item' AND entity_id = $1 ORDER BY seq`, [n.body.id]);
      expect(rows.map((r) => r.action)).toEqual(['expense_item.created', 'expense_item.updated', 'expense_item.deleted']);
    });
  });

  it("seeds the owner's catalog once: 3 stamps, 31 groups, 70 items, codes by position, a group without items is picked itself", async () => {
    const service = t.app.get(ExpenseItemsDefaultsService);
    await service.ensure();
    await service.ensure();
    const agent = await as();
    const list = (await agent.get('/api/expense-items').expect(200)).body as ExpenseItemDto[];
    expect(list.filter((n) => n.level === 1)).toHaveLength(EXPENSE_SEED.length);
    expect(list.filter((n) => n.level === 2)).toHaveLength(31);
    expect(list.filter((n) => n.level === 3)).toHaveLength(70);
    expect(list.find((n) => n.name === 'رسوم وتصاريح حكومية')).toMatchObject({ code: '1.2', childrenCount: 5, selectable: false });
    expect(list.find((n) => n.name === 'ساعات عمل')).toMatchObject({ code: '1.1', selectable: true });
    expect(list.find((n) => n.name === 'تصاديق غرفة تجارية')?.code).toBe('1.2.2');
    expect(list.filter((n) => n.selectable)).toHaveLength(70 + list.filter((n) => n.level === 2 && n.childrenCount === 0).length);
  });
});
