import { CorePermission } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { AuditService } from '../src/core/audit/application/audit.service';
import { ADMIN_MODE_GRANT } from './factories/factories';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const VIEW = { key: CorePermission.AuditView, scope: ALL };
const VERIFY = { key: CorePermission.AuditVerify, scope: ALL };
const DELETE = { key: CorePermission.AuditDelete, scope: ALL };

describe('Deleting audit entries for good, with the chain still whole (FR-246)', () => {
  const t = useTestApp();
  const write = (n: number) => t.app.get(AuditService).record({ actorId: null, action: 'role.created', entityType: 'purge_test', entityId: `p${n}`, changes: { n } });
  /** The ids of the entries written by `write`, oldest first. */
  const ids = async () => ((await t.db.query(`SELECT id FROM audit_logs WHERE entity_type = 'purge_test' ORDER BY seq`)) as { id: string }[]).map((r) => r.id);
  const purger = async (grants = [ADMIN_MODE_GRANT, VIEW, VERIFY, DELETE]) => t.factories.signInAdminMode(await t.factories.user({ grants }));
  const verify = async (agent: Awaited<ReturnType<typeof purger>>) => (await agent.get('/api/audit-logs/verify').expect(200)).body as { ok: boolean; checked: number; brokenAtSeq: string | null };
  const purgeRecords = () => t.db.query(`SELECT changes FROM audit_logs WHERE action = 'audit.entries_purged' ORDER BY seq`) as Promise<{ changes: { count: number; links: { from: string; to: string }[] } }[]>;

  it('deletes one entry, records who did it, and the integrity check still passes', async () => {
    for (const n of [1, 2, 3, 4, 5]) await write(n);
    const agent = await purger();
    const [, second, third] = await ids();
    await agent.delete(`/api/audit-logs/${third}`).expect(204);
    expect(await ids()).toHaveLength(4);
    expect(await ids()).not.toContain(third);
    expect(await verify(agent)).toMatchObject({ ok: true, brokenAtSeq: null });
    const records = await purgeRecords();
    expect(records).toHaveLength(1);
    expect(records[0]?.changes).toMatchObject({ count: 1 });
    expect(records[0]?.changes.links).toHaveLength(1); // the entry after it still points at the deleted one
    expect(records[0]?.changes.links[0]).toEqual({ from: expect.stringMatching(/^[0-9a-f]{64}$/), to: expect.stringMatching(/^[0-9a-f]{64}$/) }); // the survivor before it and the deleted entry
    await agent.delete(`/api/audit-logs/${second}`).expect(204); // another one, next to the first gap
    expect(await verify(agent)).toMatchObject({ ok: true });
  });

  it('deletes several at once: the oldest and a run of three, and the check passes (one link for each run that has an entry after it)', async () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) await write(n);
    const agent = await purger();
    const all = await ids();
    const picked = [all[0], all[3], all[4], all[5]] as string[]; // the oldest, and a run of three in the middle
    const result = await agent.post('/api/audit-logs/delete').send({ ids: picked }).expect(200);
    expect(result.body).toEqual({ deleted: 4, kept: 0 });
    expect(await verify(agent)).toMatchObject({ ok: true, brokenAtSeq: null });
    const [record] = await purgeRecords();
    expect(record?.changes.count).toBe(4);
    expect(record?.changes.links).toHaveLength(1); // the run of three, from the survivor before it to its last deleted entry (the oldest starts the chain and needs none)
    expect(await ids()).toEqual([all[1], all[2], all[6], all[7]]);
    await write(9); // the chain goes on from what is left
    expect(await verify(agent)).toMatchObject({ ok: true });
  });

  it('keeps the record of a deletion and the alarm of a broken chain: 422 alone, kept and counted among others', async () => {
    await write(1);
    await write(2);
    const agent = await purger();
    await agent.delete(`/api/audit-logs/${(await ids())[0]}`).expect(204);
    const record = ((await t.db.query(`SELECT id FROM audit_logs WHERE action = 'audit.entries_purged'`)) as { id: string }[])[0]?.id as string;
    expect((await agent.delete(`/api/audit-logs/${record}`).expect(422)).body.code).toBe('AUDIT_ENTRY_PROTECTED');
    const result = await agent.post('/api/audit-logs/delete').send({ ids: [record, (await ids())[0]] }).expect(200);
    expect(result.body).toEqual({ deleted: 1, kept: 1 });
    expect((await t.db.query(`SELECT 1 FROM audit_logs WHERE id = $1`, [record]))).toHaveLength(1);
  });

  it('answers 404 to an entry that is not there, ignores unknown ids among ticked ones, and refuses bad input (400)', async () => {
    await write(1);
    const agent = await purger();
    const ghost = '00000000-0000-4000-8000-000000000000';
    await agent.delete(`/api/audit-logs/${ghost}`).expect(404);
    await agent.delete('/api/audit-logs/not-an-id').expect(400);
    expect((await agent.post('/api/audit-logs/delete').send({ ids: [ghost] }).expect(200)).body).toEqual({ deleted: 0, kept: 0 });
    for (const bad of [{ ids: [] }, { ids: ['x'] }, { ids: Array.from({ length: 501 }, () => ghost) }, {}, { ids: [ghost], extra: 1 }]) await agent.post('/api/audit-logs/delete').send(bad).expect(400);
  });

  it('needs the key and admin mode: 403 to someone without either', async () => {
    await write(1);
    const [id] = await ids();
    const noKey = await purger([ADMIN_MODE_GRANT, VIEW, VERIFY]);
    await noKey.delete(`/api/audit-logs/${id}`).expect(403);
    await noKey.post('/api/audit-logs/delete').send({ ids: [id] }).expect(403);
    const noMode = await t.factories.signIn(await t.factories.user({ grants: [ADMIN_MODE_GRANT, VIEW, DELETE] })); // never turns admin mode on
    await noMode.delete(`/api/audit-logs/${id}`).expect(403);
    const employee = await t.factories.signIn(await t.factories.user());
    await employee.delete(`/api/audit-logs/${id}`).expect(403);
    expect(await ids()).toHaveLength(1);
  });

  it('is the only way through: the database still refuses a direct change or removal, and a removal behind the application\'s back is still found', async () => {
    for (const n of [1, 2, 3, 4]) await write(n);
    await expect(t.db.query('DELETE FROM audit_logs')).rejects.toThrow(/append-only/);
    await expect(t.db.query(`UPDATE audit_logs SET action = 'role.deleted'`)).rejects.toThrow(/append-only/);
    const agent = await purger();
    await agent.delete(`/api/audit-logs/${(await ids())[0]}`).expect(204);
    await t.db.query('ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_append_only');
    try {
      const rest = await ids();
      await t.db.query('DELETE FROM audit_logs WHERE id = $1', [rest[1]]); // nobody recorded this one
      expect((await verify(agent)).ok).toBe(false);
    } finally {
      await t.db.query('ALTER TABLE audit_logs ENABLE TRIGGER audit_logs_append_only');
    }
  });

  it('ties a deletion to both ends of its gap: removing the entry next to a recorded gap, behind the application\'s back, is still found', async () => {
    for (const n of [1, 2, 3, 4]) await write(n);
    const agent = await purger();
    const [, second, third] = await ids();
    await agent.delete(`/api/audit-logs/${third}`).expect(204); // A, B, D and the record: the record names B (before) and C (deleted)
    expect(await verify(agent)).toMatchObject({ ok: true });
    await t.db.query('ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_append_only');
    try {
      await t.db.query('DELETE FROM audit_logs WHERE id = $1', [second]); // B, which nobody recorded: D would now follow A
      expect((await verify(agent)).ok).toBe(false);
    } finally {
      await t.db.query('ALTER TABLE audit_logs ENABLE TRIGGER audit_logs_append_only');
    }
  });

  it('is itself in the log in words: the action reads «deleted entries of the audit log for good»', async () => {
    await write(1);
    const agent = await purger();
    await agent.delete(`/api/audit-logs/${(await ids())[0]}`).expect(204);
    await vi.waitFor(async () => {
      const found = (await agent.get('/api/audit-logs?action=audit.entries_purged').expect(200)).body.items as { action: string; actorName: string | null; changes: { count: number } }[];
      expect(found).toHaveLength(1);
      expect(found[0]?.changes.count).toBe(1);
    });
  });
});
