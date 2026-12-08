import { PROJECT_OWNER_UPDATE_TOPIC } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { OwnerUpdateMailService } from '../src/modules/projects/application/services/owner-update-mail.service';
import { portalWorld } from './helpers/portal-world';
import { due } from './helpers/project-request-fixtures';
import { useTestApp } from './setup/test-app';

const tomorrow = () => new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10);

describe('The owner party portal: the update e-mail (FR-272)', () => {
  const t = useTestApp();

  async function setup(notifyEmail: boolean) {
    const world = await portalWorld(t, 'مشروع التحديثات');
    await world.agent.put(`${world.base}/owner-link/settings`).send({ allowRequests: false, notifyEmail, expiresOn: tomorrow() }).expect(200);
    const queued = async () => (await t.app.get(DataSource).query(`SELECT payload FROM outbox_messages WHERE topic = $1 AND payload->>'projectId' = $2 ORDER BY created_at`, [PROJECT_OWNER_UPDATE_TOPIC, world.project.id])) as { payload: { requestId: string; kind: string } }[];
    const request = async (over: Record<string, unknown> = {}) => (await world.agent.post(`${world.base}/requests`).send({ type: 'info', title: 'نحتاج معلومة', description: '', dueAt: due(), ...over }).expect(201)).body.id as string;
    return { ...world, queued, request };
  }

  it('FR-272: with «notify by e-mail» on, what the team does on a shared request is queued, and the e-mail goes to the people whose access works, with the link and no conversation text', async () => {
    const { queued, request, agent, base, token, project } = await setup(true);
    const id = await request();
    await agent.post(`${base}/requests/${id}/messages`).send({ body: 'سر الفريق الداخلي' }).expect(201);
    await agent.post(`${base}/requests/${id}/cancel`).send({ reason: 'لم نعد نحتاجه' }).expect(204);
    expect((await queued()).map((q) => q.payload.kind)).toEqual(['created', 'message', 'cancelled']);
    await t.app.get(OwnerUpdateMailService).send({ projectId: project.id, requestId: id, kind: 'message' });
    expect(t.mail.sent).toHaveLength(1);
    const mail = t.mail.sent[0]!;
    expect(mail).toMatchObject({ to: 'Client@Example.com', purpose: 'owner_update' });
    expect(mail.text).toContain(`/portal/${token}`);
    expect(mail.text).not.toContain('سر الفريق الداخلي');
  });

  it('FR-272: nothing is queued while the switch is off, for a request that is not shared, or for the owner party\'s own actions; no e-mail goes to a person whose access is off', async () => {
    const off = await setup(false);
    const a = await off.request();
    await off.agent.post(`${off.base}/requests/${a}/messages`).send({ body: 'x' }).expect(201);
    expect(await off.queued()).toEqual([]);
    const on = await setup(true);
    const hidden = await on.request({ sharedWithOwner: false });
    await on.agent.post(`${on.base}/requests/${hidden}/messages`).send({ body: 'x' }).expect(422);
    expect(await on.queued()).toEqual([]);
    const shared = await on.request();
    await on.agent.delete(`${on.base}/stakeholders/${on.person.id}/access`).expect(200);
    await t.app.get(OwnerUpdateMailService).send({ projectId: on.project.id, requestId: shared, kind: 'created' });
    expect(t.mail.sent).toHaveLength(0);
  });

  it('FR-267: when the team records the owner party\'s answer or message for it, a «recorded» update is queued and the e-mail says so', async () => {
    const { queued, request, agent, base, project } = await setup(true);
    const id = await request();
    await agent.post(`${base}/requests/${id}/messages`).send({ body: 'قالوا هاتفيًا إنهم موافقون', onBehalf: true }).expect(201);
    await agent.post(`${base}/requests/${id}/respond`).send({ decision: 'accept', via: 'phone' }).expect(204);
    expect((await queued()).map((q) => q.payload.kind)).toEqual(['created', 'recorded', 'recorded']);
    await t.app.get(OwnerUpdateMailService).send({ projectId: project.id, requestId: id, kind: 'recorded' });
    expect(t.mail.sent[0]!.text).toContain('نيابةً عنكم');
  });
});
