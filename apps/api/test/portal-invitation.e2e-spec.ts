import type { OwnerInvitationDto, OwnerInvitationPreviewDto, PlanDto, PortalSummaryDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { PLAN } from './helpers/project-contract-fixtures';
import { portalWorld } from './helpers/portal-world';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { useTestApp } from './setup/test-app';

describe('The owner party portal: invitation e-mail and the team\'s preview (FR-272)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await portalWorld(t, 'مشروع الدعوة');
    const second = (await world.agent.post(`${world.base}/stakeholders`).send({ name: 'سارة', email: 's@client.example' }).expect(201)).body as { id: string };
    const link = `${world.base}/owner-link/invitations`;
    const body = (over: Record<string, unknown> = {}) => ({ to: [world.person.id, second.id], subject: 'دعوة {{اسم_المشروع}}', body: 'أ/ {{الاسم}} {{الرابط}} {{البريد}} {{كلمة_السر}}', separatePassword: false, ...over });
    return { ...world, second, link, body };
  }

  it('FR-272: the window opens with the stakeholders and the default message filled for the first of them, never showing a password', async () => {
    const { agent, link, person } = await setup();
    const preview = (await agent.get(`${link}/preview`).expect(200)).body as OwnerInvitationPreviewDto;
    expect(preview.recipients.map((r) => r.id)).toContain(person.id);
    expect(preview.renderedSubject).toBe('دعوة لمتابعة مشروع مشروع الدعوة');
    expect(preview.variables).toContain('{{كلمة_السر}}');
    expect(preview.renderedBody).toContain('••••');
  });

  it('FR-272: each recipient gets a new password that signs them in, in the same message, and the log keeps no password', async () => {
    const { agent, link, body, door, token, base } = await setup();
    const out = (await agent.post(link).send(body()).expect(201)).body as OwnerInvitationDto;
    expect(out).toMatchObject({ status: 'sent', separatePassword: false });
    expect(t.mail.sent).toHaveLength(2);
    expect(t.mail.sent.every((m) => m.purpose === 'owner_invitation')).toBe(true);
    const mail = t.mail.sent.find((m) => m.to === 's@client.example')!;
    const password = /([a-zA-Z2-9]{12})\s*$/.exec(mail.text)![1]!;
    expect(mail.text).toContain(`/portal/${token}`);
    await door.post(`/api/portal/${token}/login`).send({ email: 's@client.example', password }).expect(200);
    const listed = (await agent.get(link).expect(200)).body as OwnerInvitationDto[];
    expect(JSON.stringify(listed)).not.toContain(password);
    expect(listed[0]).toMatchObject({ id: out.id, recipients: [{ sent: true }, { sent: true }] });
    expect((await agent.get(`${base}/activity`).expect(200)).body.some((a: { action: string }) => a.action === 'owner_invited')).toBe(true);
  });

  it('FR-272: a separate password goes in its own message and the first one says so', async () => {
    const { agent, link, body, person } = await setup();
    await agent.post(link).send(body({ to: [person.id], separatePassword: true })).expect(201);
    expect(t.mail.sent).toHaveLength(2);
    expect(t.mail.sent[0]!.text).toContain('(في رسالة منفصلة)');
    expect(t.mail.sent[1]!.text).toMatch(/[a-zA-Z2-9]{12}/);
    expect(t.mail.sent[1]!.text).not.toContain('/portal/');
  });

  it('FR-272: a message that holds no password needs the separate message; only this project\'s people, only with an active link; strict body', async () => {
    const { agent, link, body, person, base } = await setup();
    await agent.post(link).send(body({ body: 'أ/ {{الاسم}} {{الرابط}}' })).expect(422);
    await agent.post(link).send(body({ to: [UNKNOWN] })).expect(422);
    await agent.post(link).send(body({ to: [] })).expect(400);
    await agent.post(link).send(body({ extra: 1 })).expect(400);
    await agent.post(link).send(body({ subject: '' })).expect(400);
    await agent.post(`${base}/owner-link/disable`).expect(200);
    await agent.post(link).send(body({ to: [person.id] })).expect(422);
    await agent.get(`${link}/preview`).expect(422);
    expect(t.mail.sent).toHaveLength(0);
  });

  it('FR-272: one bad address is marked failed and the others still go; 403 without the key and 404 for an unknown project', async () => {
    const { agent, maker, link, body, base } = await setup();
    const real = t.mail.send.bind(t.mail);
    const spy = vi.spyOn(t.mail, 'send').mockImplementation(async (mail) => {
      if (mail.to === 's@client.example') throw new Error('mailbox full');
      return real(mail);
    });
    const out = (await agent.post(link).send(body()).expect(201)).body as OwnerInvitationDto;
    spy.mockRestore();
    expect(out.status).toBe('partial');
    expect(out.recipients.map((r) => r.sent).sort()).toEqual([false, true]);
    await maker.get(`${link}/preview`).expect(403);
    await maker.post(link).send(body()).expect(403);
    await maker.get(`${base}/owner-preview/summary`).expect(403);
    await agent.get(`/api/projects/${UNKNOWN}/owner-link/invitations`).expect(404);
  });

  it('FR-272: the preview shows the team what the owner party reads, with the same sharing, and nothing is written', async () => {
    const { agent, base, share, maker } = await setup();
    await agent.put(`${base}/plan`).send(PLAN).expect(200);
    expect((await agent.get(`${base}/owner-preview/summary`).expect(200)).body).toMatchObject({ tabs: [], progress: null });
    await agent.get(`${base}/owner-preview/plan`).expect(404);
    await share(['plan']);
    const summary = (await agent.get(`${base}/owner-preview/summary`).expect(200)).body as PortalSummaryDto;
    expect(summary.tabs).toEqual(['plan']);
    const plan = (await agent.get(`${base}/owner-preview/plan`).expect(200)).body as { rows: object[] };
    expect(Object.keys(plan.rows[0]!).sort()).toEqual(['end', 'id', 'leaf', 'level', 'milestone', 'name', 'progress', 'start', 'status', 'wbs']);
    expect((await agent.get(`${base}/owner-preview/me`).expect(200)).body).toMatchObject({ preview: true, project: { name: 'مشروع الدعوة' } });
    await maker.get(`${base}/owner-preview/plan`).expect(403);
    await agent.get(`${base}/owner-preview/requests/not-an-id`).expect(400);
    await agent.get(`${base}/owner-preview/requests/${UNKNOWN}`).expect(404);
    const stored = (await agent.put(`${base}/plan`).send(PLAN).expect(200)).body as PlanDto;
    expect(stored.rows.length).toBe(plan.rows.length);
  });
});
