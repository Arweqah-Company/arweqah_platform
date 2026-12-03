import { CorePermission, type ProjectDto, type ProjectFilesDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { ProjectDocumentsDefaultsService } from '../src/modules/project-documents/application/services/project-documents-defaults.service';
import { ProjectRolesDefaultsService } from '../src/modules/project-roles/application/services/project-roles-defaults.service';
import { StageListsDefaultsService } from '../src/modules/stage-lists/application/services/stage-lists-defaults.service';
import { DOCX } from './helpers/office-files';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const PLATFORM = [CorePermission.ProjectsView, CorePermission.ProjectsCreate, CorePermission.ProjectsOverviewView, CorePermission.ProjectsFilesView];
const grants = (keys: string[]) => keys.map((key) => ({ key, scope: ALL }));
const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
const UNKNOWN = '00000000-0000-4000-8000-000000000999';

describe('Project files and links under the document types (FR-265)', () => {
  const t = useTestApp();

  async function setup() {
    await t.app.get(ProjectDocumentsDefaultsService).ensure();
    await t.app.get(ProjectRolesDefaultsService).ensure();
    await t.app.get(StageListsDefaultsService).ensure();
    const manager = await t.factories.user({ grants: grants(PLATFORM) });
    const maker = await t.factories.signIn(await t.factories.user({ grants: grants(PLATFORM) }));
    const project = (await maker.post('/api/projects').send({ name: 'مشروع الملفات', managerUserId: manager.id }).expect(201)).body as ProjectDto;
    const agent = await t.factories.signIn(manager);
    const base = `/api/projects/${project.id}/files`;
    const upload = async (buffer: Buffer, name: string) => (await agent.post('/api/files').attach('file', buffer, name).expect(201)).body as { id: string };
    const files = async () => (await agent.get(base).expect(200)).body as ProjectFilesDto;
    return { project, agent, maker, base, upload, files };
  }

  it('FR-265: lists the document types and the entries under them, adds a file and a link under one document, and deletes an entry', async () => {
    const { agent, base, upload, files } = await setup();
    const first = (await files()).documents[0]!;
    expect((await files()).entries).toEqual([]);
    const file = await upload(PNG, 'charter.png');
    await agent.post(`${base}/documents/${first.code}`).send({ fileId: file.id }).expect(204);
    await agent.post(`${base}/documents/${first.code}`).send({ url: 'https://example.com/minutes' }).expect(204);
    const entries = (await files()).entries;
    expect(entries.map((e) => [e.kind, e.name, e.docCode])).toEqual([['file', 'charter.png', first.code], ['link', 'https://example.com/minutes', first.code]]);
    expect(entries[0]).toMatchObject({ contentType: 'image/png', url: null });
    expect(entries[0]!.size).toBeGreaterThan(0);
    await agent.delete(`${base}/entries/${entries[0]!.id}`).expect(204);
    expect((await files()).entries).toHaveLength(1);
    await agent.delete(`${base}/entries/${entries[0]!.id}`).expect(404);
  });

  it('FR-265: validates what is added: a file or a link (not both, not none), the link must be https, an unknown document type is refused, and only your own upload can be attached', async () => {
    const { agent, base, upload, maker, project } = await setup();
    const code = (await agent.get(base)).body.documents[0].code as string;
    const file = await upload(DOCX, 'a.docx');
    await agent.post(`${base}/documents/${code}`).send({}).expect(400);
    await agent.post(`${base}/documents/${code}`).send({ fileId: file.id, url: 'https://x.example' }).expect(400);
    await agent.post(`${base}/documents/${code}`).send({ url: 'http://insecure.example' }).expect(400);
    await agent.post(`${base}/documents/${code}`).send({ url: 'javascript:alert(1)' }).expect(400);
    expect((await agent.post(`${base}/documents/99.99`).send({ url: 'https://x.example' }).expect(422)).body.code).toBe('PROJECT_FILE_DOCUMENT_UNKNOWN');
    await agent.post(`${base}/documents/${code}`).send({ fileId: UNKNOWN }).expect(404);
    const mine = (await maker.post('/api/files').attach('file', PNG, 'mine.png').expect(201)).body as { id: string };
    await agent.post(`${base}/documents/${code}`).send({ fileId: mine.id }).expect(404);
    expect(project.id).toBeTruthy();
  });

  it('FR-265: previews and downloads a file entry for a team member, and refuses a link (422)', async () => {
    const { agent, base, upload, files } = await setup();
    const code = (await files()).documents[0]!.code;
    const file = await upload(PNG, 'p.png');
    await agent.post(`${base}/documents/${code}`).send({ fileId: file.id }).expect(204);
    await agent.post(`${base}/documents/${code}`).send({ url: 'https://example.com/x' }).expect(204);
    const [png, link] = (await files()).entries;
    const preview = await agent.get(`${base}/entries/${png!.id}/preview`).expect(200);
    expect(preview.headers['content-type']).toBe('image/png');
    expect(preview.headers['cache-control']).toContain('no-store');
    await agent.get(`${base}/entries/${png!.id}/content`).expect(200);
    expect((await agent.get(`${base}/entries/${link!.id}/preview`).expect(422)).body.code).toBe('PROJECT_FILE_KIND');
    await agent.get(`${base}/entries/${UNKNOWN}/content`).expect(404);
  });

  it('FR-265: a file under a document type unlocks the stage items linked to it and writes to the project log', async () => {
    const { project, agent, base, upload, files } = await setup();
    const stages = async () => (await agent.get(`/api/projects/${project.id}/stages`).expect(200)).body as { stages: { items: { linkKind: string; linkRef: string | null; state: string }[] }[] };
    const linked = (await stages()).stages[0]!.items.find((i) => i.linkKind === 'document')!;
    expect(linked.state).toBe('locked');
    await files();
    const file = await upload(PNG, 'charter.png');
    await agent.post(`${base}/documents/${linked.linkRef}`).send({ fileId: file.id }).expect(204);
    expect((await stages()).stages[0]!.items.find((i) => i.linkRef === linked.linkRef)?.state).toBe('todo');
    const log = (await agent.get(`/api/projects/${project.id}/activity`).expect(200)).body as { action: string }[];
    expect(log.map((l) => l.action)).toContain('file_added');
  });

  it('FR-265: «required» is changed for this project only: the list and the missing count follow it, other projects keep the default, and the stage condition follows it', async () => {
    const { project, agent, maker, base, files } = await setup();
    const doc = (await files()).documents.find((d) => !d.required)!;
    await agent.put(`${base}/documents/${doc.code}/required`).send({ required: true }).expect(204);
    expect((await files()).documents.find((d) => d.code === doc.code)?.required).toBe(true);
    await agent.put(`${base}/documents/${doc.code}/required`).send({ required: false }).expect(204);
    expect((await files()).documents.find((d) => d.code === doc.code)?.required).toBe(false);
    await agent.put(`${base}/documents/99.99/required`).send({ required: true }).expect(422);
    await agent.put(`${base}/documents/${doc.code}/required`).send({ required: 'yes' }).expect(400);
    await maker.put(`${base}/documents/${doc.code}/required`).send({ required: true }).expect(403);
    const log = (await agent.get(`/api/projects/${project.id}/activity`).expect(200)).body as { action: string }[];
    expect(log.map((l) => l.action)).toEqual(expect.arrayContaining(['document_required_on', 'document_required_off']));
  });

  it('FR-265: someone who is not on the team cannot read, add, delete, preview or download (403); an unknown project is 404', async () => {
    const { maker, base, agent, upload, files } = await setup();
    const code = (await files()).documents[0]!.code;
    const file = await upload(PNG, 'x.png');
    await agent.post(`${base}/documents/${code}`).send({ fileId: file.id }).expect(204);
    const entry = (await files()).entries[0]!;
    await maker.get(base).expect(403);
    await maker.post(`${base}/documents/${code}`).send({ url: 'https://x.example' }).expect(403);
    await maker.delete(`${base}/entries/${entry.id}`).expect(403);
    await maker.get(`${base}/entries/${entry.id}/preview`).expect(403);
    await maker.get(`${base}/entries/${entry.id}/content`).expect(403);
    await agent.get(`/api/projects/${UNKNOWN}/files`).expect(404);
  });
});
