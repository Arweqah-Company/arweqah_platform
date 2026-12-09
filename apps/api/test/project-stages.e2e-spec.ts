import { projectKeyOf, type MoveStageResultDto, type ProjectStagesDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const UNKNOWN = '00000000-0000-4000-8000-000000000999';

describe('Project stages and their lists (FR-265)', () => {
  const t = useTestApp();

  async function setup() {
    const { project, agent, maker } = await projectWorld(t, 'مشروع المراحل');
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

  it('FR-265: the conditions of the plan, the budget and the payments plan unlock their items once the project has them (a deliverable is a second-level plan row)', async () => {
    const { project, agent, stages } = await setup();
    const item = async (ref: string) => (await stages()).stages.flatMap((st) => st.items).find((i) => i.linkKind === 'condition' && i.linkRef === ref);
    expect((await item('plan'))?.state).toBe('locked');
    const plan = { items: [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج', start: '2026-12-01', end: '2026-12-10' }] };
    await agent.put(`/api/projects/${project.id}/plan`).send(plan).expect(200);
    expect((await item('plan'))?.state).toBe('todo');
    expect((await item('budget'))?.state).toBe('locked');
    expect((await item('pays'))?.state).toBe('locked');
  });

  it('FR-265: an item linked to a document type unlocks when the project has a file or a link under that type, for every type, and locks again when it is deleted', async () => {
    const { project, agent, stages } = await setup();
    const types = (await agent.get(`/api/projects/${project.id}/files`).expect(200)).body.documents as { code: string; name: string }[];
    expect(types.length).toBeGreaterThan(10);
    for (const type of types) await agent.post(`/api/projects/${project.id}/stages/extras`).send({ stage: 2, name: `ملف ${type.code}`, linkKind: 'document', linkRef: type.code }).expect(204);
    const state = async (code: string) => (await stages()).stages[2]!.items.find((i) => i.linkRef === code && i.extra)?.state;
    for (const type of types) expect(await state(type.code), type.code).toBe('locked');
    for (const [index, type] of types.entries()) {
      await agent.post(`/api/projects/${project.id}/files/documents/${type.code}`).send({ url: `https://example.com/${index}` }).expect(204);
      expect(await state(type.code), type.code).toBe('todo');
    }
    const entries = (await agent.get(`/api/projects/${project.id}/files`)).body.entries as { id: string; docCode: string }[];
    await agent.delete(`/api/projects/${project.id}/files/entries/${entries.find((e) => e.docCode === types[0]!.code)!.id}`).expect(204);
    expect(await state(types[0]!.code)).toBe('locked');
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
