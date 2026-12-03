import { CorePermission, type ProjectRoleDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { PROJECT_ROLE_SEED } from '../src/database/seeds/data/project-roles.data';
import { ProjectRolesDefaultsService } from '../src/modules/project-roles/application/services/project-roles-defaults.service';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const KEYS = [CorePermission.ProjectRolesView, CorePermission.ProjectRolesCreate, CorePermission.ProjectRolesRename, CorePermission.ProjectRolesDelete];
const grants = (keys: string[] = KEYS) => keys.map((key) => ({ key, scope: ALL }));

describe('Project roles: the team roles granted per project (FR-262)', () => {
  const t = useTestApp();
  const as = async (keys?: string[]) => t.factories.signIn(await t.factories.user({ grants: grants(keys) }));

  it('creates a role with its name only, with no members and no keys, and lists it (FR-262)', async () => {
    const agent = await as();
    const created = await agent.post('/api/project-roles').send({ name: '  مشرف الجودة ' }).expect(201);
    expect(created.body).toMatchObject({ name: 'مشرف الجودة', isSystem: false, members: 0, keys: [], keyTotal: 0 });
    const list = (await agent.get('/api/project-roles').expect(200)).body as ProjectRoleDto[];
    expect(list.map((r) => r.name)).toContain('مشرف الجودة');
  });

  it('renames a role, refuses a name already used (409) and keeps the role\'s own name allowed', async () => {
    const agent = await as();
    const a = await agent.post('/api/project-roles').send({ name: 'دور أول' }).expect(201);
    await agent.post('/api/project-roles').send({ name: 'دور ثان' }).expect(201);
    expect((await agent.post('/api/project-roles').send({ name: ' دور أول ' }).expect(409)).body.code).toBe('PROJECT_ROLE_NAME_TAKEN');
    expect((await agent.put(`/api/project-roles/${a.body.id}`).send({ name: 'دور ثان' }).expect(409)).body.code).toBe('PROJECT_ROLE_NAME_TAKEN');
    expect((await agent.put(`/api/project-roles/${a.body.id}`).send({ name: 'دور أول معدل' }).expect(200)).body.name).toBe('دور أول معدل');
    await agent.put(`/api/project-roles/${a.body.id}`).send({ name: 'دور أول معدل' }).expect(200);
  });

  it('deletes a role it created, frees its name, and refuses to delete a seeded role (422) while allowing its rename', async () => {
    const agent = await as();
    await t.app.get(ProjectRolesDefaultsService).ensure();
    const created = await agent.post('/api/project-roles').send({ name: 'للحذف' }).expect(201);
    await agent.delete(`/api/project-roles/${created.body.id}`).expect(204);
    await agent.post('/api/project-roles').send({ name: 'للحذف' }).expect(201);
    const seeded = ((await agent.get('/api/project-roles').expect(200)).body as ProjectRoleDto[]).find((r) => r.isSystem) as ProjectRoleDto;
    expect((await agent.delete(`/api/project-roles/${seeded.id}`).expect(422)).body.code).toBe('PROJECT_ROLE_SYSTEM');
    await agent.put(`/api/project-roles/${seeded.id}`).send({ name: `${seeded.name} (معدل)` }).expect(200);
  });

  it('validates the input (400): a short name, a missing name, an unknown field', async () => {
    const agent = await as();
    await agent.post('/api/project-roles').send({ name: 'أ' }).expect(400);
    await agent.post('/api/project-roles').send({}).expect(400);
    await agent.post('/api/project-roles').send({ name: 'دور صحيح', keys: ['x'] }).expect(400);
  });

  it('returns 404 for an unknown role and 403 for every action without its key', async () => {
    const agent = await as();
    await agent.put('/api/project-roles/00000000-0000-4000-8000-000000000999').send({ name: 'غير موجود' }).expect(404);
    await agent.delete('/api/project-roles/00000000-0000-4000-8000-000000000999').expect(404);
    const keep = await agent.post('/api/project-roles').send({ name: 'للمنع' }).expect(201);
    const plain = await as([]);
    await plain.get('/api/project-roles').expect(403);
    await plain.post('/api/project-roles').send({ name: 'ممنوع' }).expect(403);
    const viewer = await as([CorePermission.ProjectRolesView]);
    await viewer.get('/api/project-roles').expect(200);
    await viewer.post('/api/project-roles').send({ name: 'ممنوع' }).expect(403);
    await viewer.put(`/api/project-roles/${keep.body.id}`).send({ name: 'ممنوع تعديل' }).expect(403);
    await viewer.delete(`/api/project-roles/${keep.body.id}`).expect(403);
  });

  it('records an audit entry for add, rename and delete', async () => {
    const agent = await as();
    const r = await agent.post('/api/project-roles').send({ name: 'للتدقيق' }).expect(201);
    await agent.put(`/api/project-roles/${r.body.id}`).send({ name: 'للتدقيق 2' }).expect(200);
    await agent.delete(`/api/project-roles/${r.body.id}`).expect(204);
    await vi.waitFor(async () => {
      const rows: { action: string }[] = await t.db.query(`SELECT action FROM audit_logs WHERE entity_type = 'project_role' AND entity_id = $1 ORDER BY seq`, [r.body.id]);
      expect(rows.map((x) => x.action)).toEqual(['project_role.created', 'project_role.renamed', 'project_role.deleted']);
    });
  });

  it('seeds the owner\'s eight roles once, all marked as seeded', async () => {
    const service = t.app.get(ProjectRolesDefaultsService);
    await service.ensure();
    await service.ensure();
    const list = (await (await as()).get('/api/project-roles').expect(200)).body as ProjectRoleDto[];
    expect(list.filter((r) => r.isSystem).map((r) => r.name)).toEqual([...PROJECT_ROLE_SEED]);
  });
});
