import { CorePermission, type StageListDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { STAGE_LIST_SEED } from '../src/database/seeds/data/stage-lists.data';
import { ProjectDocumentsDefaultsService } from '../src/modules/project-documents/application/services/project-documents-defaults.service';
import { StageListsDefaultsService } from '../src/modules/stage-lists/application/services/stage-lists-defaults.service';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const KEYS = [CorePermission.StageListsView, CorePermission.StageListsCreate, CorePermission.StageListsUpdate, CorePermission.StageListsDelete, CorePermission.StageListsExport, CorePermission.StageListsImport];
const grants = (keys: string[] = KEYS) => keys.map((key) => ({ key, scope: ALL }));

describe('Stage lists: what is done and what is left under each stage (FR-260)', () => {
  const t = useTestApp();
  const as = async (keys?: string[]) => t.factories.signIn(await t.factories.user({ grants: grants(keys) }));

  it('adds items at the end of their stage, lists them by stage and order, edits and deletes (FR-260)', async () => {
    const agent = await as();
    const a = await agent.post('/api/stage-lists').send({ stage: 1, name: 'بند أول' }).expect(201);
    await agent.post('/api/stage-lists').send({ stage: 0, name: 'بند في التأسيس' }).expect(201);
    await agent.post('/api/stage-lists').send({ stage: 1, name: 'بند ثان', linkKind: 'condition', linkRef: 'plan' }).expect(201);
    expect(a.body).toMatchObject({ stage: 1, linkKind: 'none', linkRef: null, documentName: null });
    const list = (await agent.get('/api/stage-lists').expect(200)).body as StageListDto[];
    expect(list.map((i) => i.name)).toEqual(['بند في التأسيس', 'بند أول', 'بند ثان']);
    const edited = await agent.put(`/api/stage-lists/${a.body.id}`).send({ stage: 2, name: 'بند منقول', linkKind: 'none' }).expect(200);
    expect(edited.body).toMatchObject({ stage: 2, name: 'بند منقول' });
    await agent.delete(`/api/stage-lists/${a.body.id}`).expect(204);
    expect(((await agent.get('/api/stage-lists').expect(200)).body as StageListDto[]).map((i) => i.id)).not.toContain(a.body.id);
  });

  it('links an item to a document type by its code and returns the document name; refuses an unknown document (422)', async () => {
    await t.app.get(ProjectDocumentsDefaultsService).ensure();
    const agent = await as();
    const linked = await agent.post('/api/stage-lists').send({ stage: 0, name: 'الميثاق مرفوع', linkKind: 'document', linkRef: '0.1' }).expect(201);
    expect(linked.body).toMatchObject({ linkKind: 'document', linkRef: '0.1', documentName: 'ميثاق المشروع' });
    const unknown = await agent.post('/api/stage-lists').send({ stage: 0, name: 'وثيقة غير موجودة', linkKind: 'document', linkRef: '9.99' }).expect(422);
    expect(unknown.body.code).toBe('STAGE_ITEM_DOCUMENT_UNKNOWN');
  });

  it('refuses a name already used in the same stage (409) but allows it in another stage', async () => {
    const agent = await as();
    await agent.post('/api/stage-lists').send({ stage: 3, name: 'مكرر' }).expect(201);
    expect((await agent.post('/api/stage-lists').send({ stage: 3, name: ' مكرر ' }).expect(409)).body.code).toBe('STAGE_ITEM_NAME_TAKEN');
    await agent.post('/api/stage-lists').send({ stage: 4, name: 'مكرر' }).expect(201);
  });

  it('validates the link (400): a document needs its code, a condition a known key, no link takes no reference; and the stage, the name, the unknown fields', async () => {
    const agent = await as();
    await agent.post('/api/stage-lists').send({ stage: 0, name: 'بند', linkKind: 'document' }).expect(400);
    await agent.post('/api/stage-lists').send({ stage: 0, name: 'بند', linkKind: 'condition', linkRef: 'nothing' }).expect(400);
    await agent.post('/api/stage-lists').send({ stage: 0, name: 'بند', linkKind: 'none', linkRef: 'plan' }).expect(400);
    await agent.post('/api/stage-lists').send({ stage: 5, name: 'بند' }).expect(400);
    await agent.post('/api/stage-lists').send({ stage: 0, name: 'ب' }).expect(400);
    await agent.post('/api/stage-lists').send({ stage: 0, name: 'بند', extra: 1 }).expect(400);
  });

  it('returns 404 for an unknown item and 403 for every action without its key', async () => {
    const agent = await as();
    await agent.put('/api/stage-lists/00000000-0000-4000-8000-000000000999').send({ stage: 0, name: 'غير موجود' }).expect(404);
    await agent.delete('/api/stage-lists/00000000-0000-4000-8000-000000000999').expect(404);
    const keep = await agent.post('/api/stage-lists').send({ stage: 2, name: 'للمنع' }).expect(201);
    const plain = await as([]);
    await plain.get('/api/stage-lists').expect(403);
    await plain.post('/api/stage-lists').send({ stage: 2, name: 'ممنوع' }).expect(403);
    const viewer = await as([CorePermission.StageListsView]);
    await viewer.get('/api/stage-lists').expect(200);
    await viewer.put(`/api/stage-lists/${keep.body.id}`).send({ stage: 2, name: 'ممنوع تعديل' }).expect(403);
    await viewer.delete(`/api/stage-lists/${keep.body.id}`).expect(403);
  });

  it('records an audit entry for add, edit and delete', async () => {
    const agent = await as();
    const item = await agent.post('/api/stage-lists').send({ stage: 1, name: 'للتدقيق' }).expect(201);
    await agent.put(`/api/stage-lists/${item.body.id}`).send({ stage: 1, name: 'للتدقيق 2' }).expect(200);
    await agent.delete(`/api/stage-lists/${item.body.id}`).expect(204);
    await vi.waitFor(async () => {
      const rows: { action: string }[] = await t.db.query(`SELECT action FROM audit_logs WHERE entity_type = 'stage_list' AND entity_id = $1 ORDER BY seq`, [item.body.id]);
      expect(rows.map((r) => r.action)).toEqual(['stage_list.created', 'stage_list.updated', 'stage_list.deleted']);
    });
  });

  it('seeds the 21 default items once, in the five stages', async () => {
    const service = t.app.get(StageListsDefaultsService);
    await service.ensure();
    await service.ensure();
    const list = (await (await as()).get('/api/stage-lists').expect(200)).body as StageListDto[];
    expect(list).toHaveLength(STAGE_LIST_SEED.length);
    expect(new Set(list.map((i) => i.stage)).size).toBe(5);
  });
});
