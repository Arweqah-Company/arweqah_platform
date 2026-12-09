import type { RecordDetailDto, RecordsDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { CONTRACT, change } from './helpers/project-contract-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

const meeting = (over: Record<string, unknown> = {}) => ({ type: 'meet', title: 'اجتماع اللجنة التوجيهية الأول', kind: 'steering', decisions: ['اعتماد الخطة'], actions: [{ title: 'إرسال المحضر', dueOn: '2020-01-01', done: false }, { title: 'حجز القاعة', dueOn: '2099-01-01', done: false }], ...over });
const stake = (over: Record<string, unknown> = {}) => ({ type: 'stake', title: 'عبدالعزيز الراشد', email: 'aziz@example.com', phone: '0500000000', ...over });

describe('Project records: meetings, people of the owner party and change requests (FR-273)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع الاجتماعات');
    const base = `${world.base}/records`;
    const add = async (body: Record<string, unknown>) => (await world.agent.post(base).send(body).expect(201)).body as RecordDetailDto;
    const list = async (query = '') => (await world.agent.get(`${base}${query}`).expect(200)).body as RecordsDto;
    return { ...world, base, add, list };
  }

  it('FR-273: a meeting keeps its decisions and actions; its status follows the actions; the open ones are listed and completed one by one', async () => {
    const { agent, base, add, list } = await setup();
    const made = await add(meeting());
    expect(made).toMatchObject({ type: 'meet', status: 'late', openActions: 2, data: { kind: 'steering', decisions: ['اعتماد الخطة'] } });
    const page = await list();
    expect(page.openActions.map((a) => [a.title, a.late])).toEqual([['إرسال المحضر', true], ['حجز القاعة', false]]);
    const done = (await agent.post(`${base}/${made.id}/actions/0/complete`).expect(200)).body as RecordDetailDto;
    expect(done).toMatchObject({ status: 'open', openActions: 1 });
    const actions = done.data.actions as { done: boolean; doneAt: string | null; doneBy: string | null }[];
    expect(actions[0]).toMatchObject({ done: true });
    expect(actions[0]!.doneAt && actions[0]!.doneBy).toBeTruthy();
    await agent.post(`${base}/${made.id}/actions/1/complete`).expect(200);
    expect((await list()).rows[0]).toMatchObject({ status: 'complete', openActions: 0 });
    expect((await list('?status=complete')).rows).toHaveLength(1);
    await agent.post(`${base}/${made.id}/actions/9/complete`).expect(404);
  });

  it('FR-273: editing a meeting keeps who finished an action and when', async () => {
    const { agent, base, add } = await setup();
    const made = await add(meeting());
    await agent.post(`${base}/${made.id}/actions/0/complete`).expect(200);
    const edited = (await agent.put(`${base}/${made.id}`).send(meeting({ title: 'اجتماع معدل', actions: [{ title: 'إرسال المحضر', dueOn: '2020-01-01', done: true }, { title: 'حجز القاعة', dueOn: '2099-01-01', done: false }] })).expect(200)).body as RecordDetailDto;
    const first = (edited.data.actions as { doneAt: string | null }[])[0]!;
    expect(first.doneAt).toBeTruthy();
    expect(edited).toMatchObject({ title: 'اجتماع معدل', openActions: 1 });
    await agent.put(`${base}/${made.id}`).send(meeting({ actions: [{ title: '', done: false }] })).expect(400);
  });

  it('FR-273: a person of the owner party is a record of the kind «stakeholder»: added, listed, edited and deleted here', async () => {
    const { agent, base, add, list } = await setup();
    const made = await add(stake());
    expect(made).toMatchObject({ type: 'stake', title: 'عبدالعزيز الراشد', status: 'none', data: { email: 'aziz@example.com' } });
    expect((await list('?type=stake')).rows.map((r) => r.title)).toEqual(['عبدالعزيز الراشد']);
    await agent.post(base).send(stake({ title: 'منى', email: 'AZIZ@example.com' })).expect(409);
    await agent.post(base).send(stake({ email: 'not-an-email' })).expect(400);
    const edited = (await agent.put(`${base}/${made.id}`).send(stake({ title: 'عبدالعزيز بن راشد' })).expect(200)).body as RecordDetailDto;
    expect(edited.title).toBe('عبدالعزيز بن راشد');
    await agent.delete(`${base}/${made.id}`).expect(204);
    expect((await list()).rows).toHaveLength(0);
    await agent.get(`${base}/${made.id}`).expect(404);
  });

  it('FR-273: change requests show in the list for view only, with their number, and cannot be edited or deleted here', async () => {
    const { agent, base, list, manager } = await setup();
    await agent.put(`${base.replace('/records', '')}/contract`).send(CONTRACT).expect(204);
    const id = (await agent.post(`${base.replace('/records', '')}/changes`).send(change({ send: true })).expect(201)).body.id as string;
    const rows = (await list('?type=chg')).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id, type: 'chg', status: 'sent', ownerUserId: manager.id });
    expect(rows[0]!.title).toMatch(/^ت-001 · /);
    expect((await agent.get(`${base}/${id}`).expect(200)).body).toMatchObject({ type: 'chg', data: { seq: 1 } });
    await agent.put(`${base}/${id}`).send(meeting()).expect(404);
    await agent.delete(`${base}/${id}`).expect(404);
  });

  it('FR-273: someone not on the team gets 403 for the new kinds', async () => {
    const { maker, base } = await setup();
    await maker.post(base).send(meeting()).expect(403);
    await maker.post(base).send(stake()).expect(403);
    await maker.post(`${base}/00000000-0000-4000-8000-000000000000/actions/0/complete`).expect(403);
  });
});
