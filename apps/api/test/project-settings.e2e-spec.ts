import { CorePermission, type DeletedItemDto, type InvoiceSettingsDto, type ProjectDto, type StakeholderDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { ProjectDocumentsDefaultsService } from '../src/modules/project-documents/application/services/project-documents-defaults.service';
import { ProjectRolesDefaultsService } from '../src/modules/project-roles/application/services/project-roles-defaults.service';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const PLATFORM = [CorePermission.ProjectsView, CorePermission.ProjectsCreate, CorePermission.ProjectsOverviewView];
const grants = (keys: string[]) => keys.map((key) => ({ key, scope: ALL }));
const UNKNOWN = '00000000-0000-4000-8000-000000000999';

describe('Project settings: last plan level, visible sections, billing path, deleted items (FR-265)', () => {
  const t = useTestApp();

  async function setup() {
    await t.app.get(ProjectDocumentsDefaultsService).ensure();
    await t.app.get(ProjectRolesDefaultsService).ensure();
    const manager = await t.factories.user({ grants: grants(PLATFORM) });
    const maker = await t.factories.signIn(await t.factories.user({ grants: grants(PLATFORM) }));
    const project = (await maker.post('/api/projects').send({ name: 'مشروع الإعدادات', managerUserId: manager.id }).expect(201)).body as ProjectDto;
    return { project, agent: await t.factories.signIn(manager), maker, base: `/api/projects/${project.id}` };
  }

  it('FR-265: a project starts with the detailed last level and no hidden section; both are changed and read back', async () => {
    const { project, agent, base } = await setup();
    expect(project).toMatchObject({ planLastLevel: 3, hiddenSections: [] });
    await agent.put(`${base}/settings`).send({ planLastLevel: 2, hiddenSections: ['plan', 'chat'] }).expect(204);
    const read = (await agent.get(base).expect(200)).body as ProjectDto;
    expect(read).toMatchObject({ planLastLevel: 2, hiddenSections: ['plan', 'chat'] });
    await agent.put(`${base}/settings`).send({ planLastLevel: 5, hiddenSections: [] }).expect(400);
    await agent.put(`${base}/settings`).send({ planLastLevel: 3, hiddenSections: ['overview'] }).expect(400);
    await agent.put(`${base}/settings`).send({ planLastLevel: 3, hiddenSections: [], extra: 1 }).expect(400);
  });

  it('FR-265: the billing path has defaults, keeps a new order and durations, and refuses a repeated or missing stage (400)', async () => {
    const { agent, base } = await setup();
    const first = (await agent.get(`${base}/invoice-settings`).expect(200)).body as InvoiceSettingsDto;
    expect(first).toEqual({ stageOrder: ['deliv', 'draft', 'inv', 'cert', 'col'], effectiveFrom: null, issueDays: 3, certAlertDays: 30 });
    const next = { stageOrder: ['deliv', 'inv', 'draft', 'cert', 'col'], effectiveFrom: '2026-11-24', issueDays: 5, certAlertDays: 45 };
    await agent.put(`${base}/invoice-settings`).send(next).expect(200);
    expect((await agent.get(`${base}/invoice-settings`).expect(200)).body).toEqual(next);
    await agent.put(`${base}/invoice-settings`).send({ ...next, stageOrder: ['deliv', 'deliv', 'draft', 'cert', 'col'] }).expect(400);
    await agent.put(`${base}/invoice-settings`).send({ ...next, stageOrder: ['deliv', 'draft'] }).expect(400);
    await agent.put(`${base}/invoice-settings`).send({ ...next, issueDays: 0 }).expect(400);
  });

  it('FR-265: lists a deleted stakeholder and a deleted file with who deleted them, and restores them (a repeated e-mail refuses, 409)', async () => {
    const { project, agent, base } = await setup();
    // The seeded matrix gives «restore» to nobody (decision 14 of the plan: the restore is a suggestion), so the manager role is given it here.
    await t.db.query(`INSERT INTO project_role_keys (role_id, permission_key) SELECT id, 'projects.psettings.restore' FROM project_roles WHERE is_system ORDER BY created_at ASC LIMIT 1 ON CONFLICT DO NOTHING`);
    const holder = (await agent.post(`${base}/stakeholders`).send({ name: 'منى القحطاني', email: 'mona@mot.example' }).expect(201)).body as StakeholderDto;
    const code = (await agent.get(`${base}/files`).expect(200)).body.documents[0].code as string;
    await agent.post(`${base}/files/documents/${code}`).send({ url: 'https://example.com/x' }).expect(204);
    const entry = (await agent.get(`${base}/files`)).body.entries[0] as { id: string };
    expect((await agent.get(`${base}/deleted`).expect(200)).body).toEqual([]);
    await agent.delete(`${base}/stakeholders/${holder.id}`).expect(204);
    await agent.delete(`${base}/files/entries/${entry.id}`).expect(204);
    const deleted = (await agent.get(`${base}/deleted`).expect(200)).body as DeletedItemDto[];
    expect(deleted.map((d) => [d.kind, d.section]).sort()).toEqual([['file', 'files'], ['stakeholder', 'stake']]);
    expect(deleted.every((d) => d.deletedByNameAr !== null)).toBe(true);
    await agent.post(`${base}/stakeholders`).send({ name: 'بديل', email: 'mona@mot.example' }).expect(201);
    expect((await agent.post(`${base}/deleted/stakeholder/${holder.id}/restore`).expect(409)).body.code).toBe('PROJECT_RESTORE_CONFLICT');
    await agent.post(`${base}/deleted/file/${entry.id}/restore`).expect(204);
    expect(((await agent.get(`${base}/deleted`)).body as DeletedItemDto[]).map((d) => d.kind)).toEqual(['stakeholder']);
    expect(((await agent.get(`${base}/files`)).body.entries as unknown[]).length).toBe(1);
    await agent.post(`${base}/deleted/file/${UNKNOWN}/restore`).expect(404);
    expect(project.id).toBeTruthy();
  });

  it('FR-265: someone who is not on the team gets 403 on every settings route; an unknown project is 404', async () => {
    const { maker, base, agent } = await setup();
    await maker.put(`${base}/settings`).send({ planLastLevel: 2, hiddenSections: [] }).expect(403);
    await maker.get(`${base}/invoice-settings`).expect(403);
    await maker.put(`${base}/invoice-settings`).send({ stageOrder: ['deliv', 'draft', 'inv', 'cert', 'col'], issueDays: 3, certAlertDays: 30 }).expect(403);
    await maker.get(`${base}/deleted`).expect(403);
    await agent.get(`/api/projects/${UNKNOWN}/invoice-settings`).expect(404);
  });
});
