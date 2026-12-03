import { CorePermission, PROJECT_DOCUMENT_SECTIONS, type ProjectDocumentDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { PROJECT_DOCUMENT_SEED } from '../src/database/seeds/data/project-documents.data';
import { ProjectDocumentsDefaultsService } from '../src/modules/project-documents/application/services/project-documents-defaults.service';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const KEYS = [CorePermission.ProjectDocumentsView, CorePermission.ProjectDocumentsCreate, CorePermission.ProjectDocumentsUpdate, CorePermission.ProjectDocumentsDelete, CorePermission.ProjectDocumentsExport, CorePermission.ProjectDocumentsImport];
const grants = (keys: string[] = KEYS) => keys.map((key) => ({ key, scope: ALL }));

describe('Document types: the catalog of the documents uploaded inside every project (FR-259)', () => {
  const t = useTestApp();
  const as = async (keys?: string[]) => t.factories.signIn(await t.factories.user({ grants: grants(keys) }));

  it('numbers the code by the main section: the first type of a section is x.1, then x.2; a section counts on its own (FR-259)', async () => {
    const agent = await as();
    const a = await agent.post('/api/project-documents').send({ mainSection: 3, name: 'ميزانية فرعية' }).expect(201);
    const b = await agent.post('/api/project-documents').send({ mainSection: 3, name: 'ميزانية فرعية ثانية', description: 'وصف', required: true }).expect(201);
    const c = await agent.post('/api/project-documents').send({ mainSection: 5, name: 'وثيقة قسم آخر' }).expect(201);
    expect(a.body).toMatchObject({ code: '3.1', mainSection: 3, required: false, description: null });
    expect(b.body).toMatchObject({ code: '3.2', required: true, description: 'وصف' });
    expect(c.body.code).toBe('5.1');
    expect(((await agent.get('/api/project-documents').expect(200)).body as ProjectDocumentDto[]).map((d) => d.code)).toEqual(['3.1', '3.2', '5.1']);
  });

  it('never reuses the code of a deleted type', async () => {
    const agent = await as();
    const a = await agent.post('/api/project-documents').send({ mainSection: 1, name: 'أولى' }).expect(201);
    await agent.delete(`/api/project-documents/${a.body.id}`).expect(204);
    expect((await agent.post('/api/project-documents').send({ mainSection: 1, name: 'ثانية' }).expect(201)).body.code).toBe('1.2');
  });

  it('refuses a name already used in the same main section (409) but allows it in another; the edit keeps the main section', async () => {
    const agent = await as();
    const a = await agent.post('/api/project-documents').send({ mainSection: 2, name: 'تقرير' }).expect(201);
    expect((await agent.post('/api/project-documents').send({ mainSection: 2, name: ' تقرير ' }).expect(409)).body.code).toBe('PROJECT_DOCUMENT_NAME_TAKEN');
    await agent.post('/api/project-documents').send({ mainSection: 4, name: 'تقرير' }).expect(201);
    const edited = await agent.put(`/api/project-documents/${a.body.id}`).send({ name: 'تقرير معدّل', required: true }).expect(200);
    expect(edited.body).toMatchObject({ code: '2.1', mainSection: 2, name: 'تقرير معدّل', required: true });
    await agent.put(`/api/project-documents/${a.body.id}`).send({ name: 'تقرير', mainSection: 7 }).expect(400);
  });

  it('validates the input (400): a short name, a section outside 0…10, an unknown field', async () => {
    const agent = await as();
    await agent.post('/api/project-documents').send({ mainSection: 1, name: 'أ' }).expect(400);
    await agent.post('/api/project-documents').send({ mainSection: 11, name: 'وثيقة صحيحة' }).expect(400);
    await agent.post('/api/project-documents').send({ mainSection: 1, name: 'وثيقة صحيحة', extra: 1 }).expect(400);
  });

  it('returns 404 for an unknown type and 403 for every action without its key', async () => {
    const agent = await as();
    await agent.put('/api/project-documents/00000000-0000-4000-8000-000000000999').send({ name: 'غير موجود' }).expect(404);
    await agent.delete('/api/project-documents/00000000-0000-4000-8000-000000000999').expect(404);
    const keep = await agent.post('/api/project-documents').send({ mainSection: 9, name: 'للمنع' }).expect(201);
    const plain = await as([]);
    await plain.get('/api/project-documents').expect(403);
    await plain.post('/api/project-documents').send({ mainSection: 9, name: 'ممنوع' }).expect(403);
    const viewer = await as([CorePermission.ProjectDocumentsView]);
    await viewer.get('/api/project-documents').expect(200);
    await viewer.put(`/api/project-documents/${keep.body.id}`).send({ name: 'ممنوع تعديل' }).expect(403);
    await viewer.delete(`/api/project-documents/${keep.body.id}`).expect(403);
  });

  it('records an audit entry for add, edit and delete', async () => {
    const agent = await as();
    const d = await agent.post('/api/project-documents').send({ mainSection: 6, name: 'للتدقيق' }).expect(201);
    await agent.put(`/api/project-documents/${d.body.id}`).send({ name: 'للتدقيق 2' }).expect(200);
    await agent.delete(`/api/project-documents/${d.body.id}`).expect(204);
    await vi.waitFor(async () => {
      const rows: { action: string }[] = await t.db.query(`SELECT action FROM audit_logs WHERE entity_type = 'project_document' AND entity_id = $1 ORDER BY seq`, [d.body.id]);
      expect(rows.map((r) => r.action)).toEqual(['project_document.created', 'project_document.updated', 'project_document.deleted']);
    });
  });

  it('seeds the owner\'s 54 types in the 11 sections once, with the seven required ones', async () => {
    const service = t.app.get(ProjectDocumentsDefaultsService);
    await service.ensure();
    await service.ensure();
    const agent = await as();
    const list = (await agent.get('/api/project-documents').expect(200)).body as ProjectDocumentDto[];
    expect(list).toHaveLength(PROJECT_DOCUMENT_SEED.length);
    expect(new Set(list.map((d) => d.mainSection)).size).toBe(PROJECT_DOCUMENT_SECTIONS.length);
    expect(list.filter((d) => d.required).map((d) => d.code)).toEqual(['0.1', '0.2', '1.1', '2.1', '3.1', '10.2', '10.4']);
  });
});
