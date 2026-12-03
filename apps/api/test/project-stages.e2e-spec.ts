import { CorePermission, projectKeyOf, type MoveStageResultDto, type ProjectDto, type ProjectStagesDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { StageListsDefaultsService } from '../src/modules/stage-lists/application/services/stage-lists-defaults.service';
import { ProjectDocumentsDefaultsService } from '../src/modules/project-documents/application/services/project-documents-defaults.service';
import { ProjectRolesDefaultsService } from '../src/modules/project-roles/application/services/project-roles-defaults.service';
import { useTestApp } from './setup/test-app';

const ALL = 'all' as const;
const PLATFORM = [CorePermission.ProjectsView, CorePermission.ProjectsCreate, CorePermission.ProjectsOverviewView];
const grants = (keys: string[]) => keys.map((key) => ({ key, scope: ALL }));
const UNKNOWN = '00000000-0000-4000-8000-000000000999';

describe('Project stages and their lists (FR-265)', () => {
  const t = useTestApp();

  async function setup() {
    await t.app.get(ProjectDocumentsDefaultsService).ensure();
    await t.app.get(ProjectRolesDefaultsService).ensure();
    await t.app.get(StageListsDefaultsService).ensure();
    const manager = await t.factories.user({ grants: grants(PLATFORM) });
    const maker = await t.factories.signIn(await t.factories.user({ grants: grants(PLATFORM) }));
    const project = (await maker.post('/api/projects').send({ name: 'مشروع المراحل', managerUserId: manager.id }).expect(201)).body as ProjectDto;
    const agent = await t.factories.signIn(manager);
    const stages = async () => (await agent.get(`/api/projects/${project.id}/stages`).expect(200)).body as ProjectStagesDto;
    return { project, agent, maker, stages };
  }

  it('FR-265: lists the five stages from the base lists with the state of every item (an item linked to a missing file is locked)', async () => {
    const { stages } = await setup();
    const s = await stages();
    expect(s.current).toBe(0);
    expect(s.stages).toHaveLength(5);
    const setupStage = s.stages[0]!;
    expect(setupStage.total).toBeGreaterThan(0);
    expect(setupStage.items.find((i) => i.linkKind === 'document')?.state).toBe('locked');
    expect(setupStage.items.find((i) => i.linkKind === 'condition' && i.linkRef === 'team')?.state).toBe('todo');
    expect(setupStage.items.find((i) => i.linkKind === 'none')?.state).toBe('todo');
  });

  it('FR-265: marks an item complete and takes it back; a locked item cannot be marked (422)', async () => {
    const { project, agent, stages } = await setup();
    const items = (await stages()).stages[0]!.items;
    const free = items.find((i) => i.linkKind === 'none')!;
    await agent.put(`/api/projects/${project.id}/stages/items/${free.id}/tick`).expect(204);
    expect((await stages()).stages[0]!.items.find((i) => i.id === free.id)?.state).toBe('done');
    await agent.delete(`/api/projects/${project.id}/stages/items/${free.id}/tick`).expect(204);
    expect((await stages()).stages[0]!.items.find((i) => i.id === free.id)?.state).toBe('todo');
    const locked = items.find((i) => i.state === 'locked')!;
    expect((await agent.put(`/api/projects/${project.id}/stages/items/${locked.id}/tick`).expect(422)).body.code).toBe('PROJECT_STAGE_ITEM_LOCKED');
    await agent.put(`/api/projects/${project.id}/stages/items/${UNKNOWN}/tick`).expect(404);
  });

  it('FR-265: skips an item with a reason, shows it as skipped, takes the skip back, and writes both to the project log', async () => {
    const { project, agent, stages } = await setup();
    const item = (await stages()).stages[0]!.items[0]!;
    await agent.put(`/api/projects/${project.id}/stages/items/${item.id}/skip`).send({ reason: 'لن ينفذ الآن' }).expect(204);
    expect((await stages()).stages[0]!.items.find((i) => i.id === item.id)).toMatchObject({ state: 'skipped', skipReason: 'لن ينفذ الآن' });
    await agent.delete(`/api/projects/${project.id}/stages/items/${item.id}/skip`).expect(204);
    const log = (await agent.get(`/api/projects/${project.id}/activity`).expect(200)).body as { action: string }[];
    expect(log.map((l) => l.action)).toEqual(expect.arrayContaining(['stage_item_skipped', 'stage_item_unskipped']));
    await agent.put(`/api/projects/${project.id}/stages/items/${item.id}/skip`).send({ reason: 'x'.repeat(301) }).expect(400);
  });

  it('FR-265: adds an exceptional item for this project only, edits it, and removes it; a document type that does not exist is refused (422)', async () => {
    const { project, agent, stages } = await setup();
    const before = (await stages()).stages[1]!.total;
    await agent.post(`/api/projects/${project.id}/stages/extras`).send({ stage: 1, name: 'موافقة جهة إضافية', linkKind: 'none' }).expect(204);
    const added = (await stages()).stages[1]!;
    expect(added.total).toBe(before + 1);
    const extra = added.items.find((i) => i.extra)!;
    expect(extra.name).toBe('موافقة جهة إضافية');
    await agent.put(`/api/projects/${project.id}/stages/extras/${extra.id}`).send({ stage: 1, name: 'موافقة معدلة', linkKind: 'none' }).expect(204);
    expect((await stages()).stages[1]!.items.find((i) => i.extra)?.name).toBe('موافقة معدلة');
    expect((await agent.post(`/api/projects/${project.id}/stages/extras`).send({ stage: 1, name: 'ربط', linkKind: 'document', linkRef: '99.99' }).expect(422)).body.code).toBe('PROJECT_STAGE_EXTRA_LINK_UNKNOWN');
    await agent.delete(`/api/projects/${project.id}/stages/extras/${extra.id}`).expect(204);
    expect((await stages()).stages[1]!.total).toBe(before);
    await agent.put(`/api/projects/${project.id}/stages/extras/${UNKNOWN}`).send({ stage: 1, name: 'لا وجود', linkKind: 'none' }).expect(404);
  });

  it('FR-265: moves to the next stage only when every item is done or skipped, counts the skipped ones, and never goes back or past the last stage', async () => {
    const { project, agent, stages } = await setup();
    const left = (await agent.post(`/api/projects/${project.id}/stages/move`).expect(422)).body;
    expect(left.code).toBe('PROJECT_STAGE_ITEMS_LEFT');
    for (const item of (await stages()).stages[0]!.items) await agent.put(`/api/projects/${project.id}/stages/items/${item.id}/skip`).send({ reason: null }).expect(204);
    const moved = (await agent.post(`/api/projects/${project.id}/stages/move`).expect(201)).body as MoveStageResultDto;
    expect(moved.stage).toBe(1);
    expect(moved.skipped).toBe((await stages()).stages[0]!.total);
    expect((await stages()).current).toBe(1);
    for (let stage = 1; stage < 4; stage += 1) {
      for (const item of (await stages()).stages[stage]!.items) await agent.put(`/api/projects/${project.id}/stages/items/${item.id}/skip`).send({ reason: null }).expect(204);
      await agent.post(`/api/projects/${project.id}/stages/move`).expect(201);
    }
    expect((await agent.post(`/api/projects/${project.id}/stages/move`).expect(422)).body.code).toBe('PROJECT_STAGE_LAST');
  });

  it('FR-265: a person who is not on the team cannot read or change the stages (403); an unknown project is 404', async () => {
    const { project, maker } = await setup();
    await maker.get(`/api/projects/${project.id}/stages`).expect(403);
    await maker.post(`/api/projects/${project.id}/stages/move`).expect(403);
    await maker.post(`/api/projects/${project.id}/stages/extras`).send({ stage: 1, name: 'ممنوع', linkKind: 'none' }).expect(403);
    await maker.get(`/api/projects/${UNKNOWN}/stages`).expect(404);
    expect(projectKeyOf('psettings', 'stage_skip')).toBe('projects.psettings.stage_skip');
  });
});
