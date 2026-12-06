import type { ChangeEmailDto, ChangeEmailPreviewDto, ProjectContractPageDto, ProjectFilesDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { CONTRACT, PLAN, change } from './helpers/project-contract-fixtures';
import { UNKNOWN } from './helpers/project-request-fixtures';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

describe('Emailing a change request to the client (FR-271)', () => {
  const t = useTestApp();

  async function setup() {
    const world = await projectWorld(t, 'مشروع الإيميل');
    await world.agent.put(`${world.base}/plan`).send(PLAN).expect(200);
    await world.agent.put(`${world.base}/contract`).send(CONTRACT).expect(204);
    const one = (await world.agent.post(`${world.base}/stakeholders`).send({ name: 'عبدالعزيز', email: 'a@client.example' }).expect(201)).body as { email: string };
    const two = (await world.agent.post(`${world.base}/stakeholders`).send({ name: 'سارة', email: 's@client.example' }).expect(201)).body as { email: string };
    const sent = (await world.agent.post(`${world.base}/changes`).send(change({ send: true })).expect(201)).body.id as string;
    const draft = (await world.agent.post(`${world.base}/changes`).send(change({ title: 'مسودة' })).expect(201)).body.id as string;
    const url = (id: string) => `${world.base}/changes/${id}`;
    const body = (to: string[], over: Record<string, unknown> = {}) => ({ to, subject: 'طلب تغيير {{رقم_الطلب}} على مشروع {{اسم_المشروع}}', body: 'مرفق {{عنوان_الطلب}}', attachPdf: true, ...over });
    return { ...world, sent, draft, url, body, emails: [one.email, two.email] };
  }

  it('FR-271: the window opens with the stakeholders, the default subject filled with the request and the variables', async () => {
    const { agent, url, sent, emails } = await setup();
    const preview = (await agent.get(`${url(sent)}/email-preview`).expect(200)).body as ChangeEmailPreviewDto;
    expect(preview.recipients.map((r) => r.email).sort()).toEqual([...emails].sort());
    expect(preview.renderedSubject).toBe('طلب تغيير ت-001 على مشروع مشروع الإيميل');
    expect(preview.renderedBody).toContain('زيادة الكمية');
    expect(preview.variables).toContain('{{رقم_الطلب}}');
    expect(preview.pdfName).toBe('change-request-001.pdf');
  });

  it('FR-272: while the project has a working owner link the default message holds the link to open and answer the request; without one it does not', async () => {
    const { agent, base, url, sent, body, emails } = await setup();
    const before = (await agent.get(`${url(sent)}/email-preview`).expect(200)).body as ChangeEmailPreviewDto;
    expect(before.body).not.toContain('{{رابط_الجهة}}');
    const link = (await agent.post(`${base}/owner-link`).expect(201)).body as { url: string };
    const after = (await agent.get(`${url(sent)}/email-preview`).expect(200)).body as ChangeEmailPreviewDto;
    expect(after.body).toContain('{{رابط_الجهة}}');
    expect(after.renderedBody).toContain(link.url);
    expect(after.variables).toContain('{{رابط_الجهة}}');
    await agent.post(`${url(sent)}/emails`).send(body(emails, { body: after.body })).expect(201);
    expect(t.mail.sent[0]!.text).toContain(link.url);
  });

  it('FR-271: sends one mail per address with the PDF, logs it, keeps a copy under «Change log» and shows it on the request', async () => {
    const { agent, base, url, sent, body, emails } = await setup();
    const out = (await agent.post(`${url(sent)}/emails`).send(body(emails)).expect(201)).body as ChangeEmailDto;
    expect(out).toMatchObject({ status: 'sent', to: emails, attachPdf: true, subject: 'طلب تغيير ت-001 على مشروع مشروع الإيميل' });
    expect(t.mail.sent.map((m) => m.to).sort()).toEqual([...emails].sort());
    const mail = t.mail.sent[0]!;
    expect(mail).toMatchObject({ purpose: 'change_request', text: 'مرفق زيادة الكمية' });
    expect(mail.attachments?.[0]).toMatchObject({ filename: 'change-request-001.pdf', contentType: 'application/pdf' });
    expect(mail.attachments?.[0]?.content.subarray(0, 5).toString()).toBe('%PDF-');
    expect(((await agent.get(`${url(sent)}/emails`).expect(200)).body as ChangeEmailDto[]).map((e) => e.id)).toEqual([out.id]);
    const page = (await agent.get(`${base}/contract`).expect(200)).body as ProjectContractPageDto;
    expect(page.changes.find((c) => c.id === sent)?.email).toMatchObject({ status: 'sent', count: 1 });
    const files = (await agent.get(`${base}/files`).expect(200)).body as ProjectFilesDto;
    expect(files.entries.filter((e) => e.docCode === '0.5').map((e) => e.name)).toEqual(['change-request-001.pdf']);
  });

  it('FR-271: without the PDF nothing is attached or kept', async () => {
    const { agent, base, url, sent, body, emails } = await setup();
    await agent.post(`${url(sent)}/emails`).send(body([emails[0]!], { attachPdf: false })).expect(201);
    expect(t.mail.sent[0]?.attachments ?? []).toEqual([]);
    expect(((await agent.get(`${base}/files`).expect(200)).body as ProjectFilesDto).entries.filter((e) => e.docCode === '0.5')).toEqual([]);
  });

  it('FR-271: refuses a draft (422), an address that is not the client or a stakeholder (422), and a bad body (400)', async () => {
    const { agent, url, sent, draft, body, emails } = await setup();
    await agent.post(`${url(draft)}/emails`).send(body(emails)).expect(422);
    await agent.get(`${url(draft)}/email-preview`).expect(422);
    await agent.post(`${url(sent)}/emails`).send(body(['x@other.example'])).expect(422);
    await agent.post(`${url(sent)}/emails`).send(body([])).expect(400);
    await agent.post(`${url(sent)}/emails`).send(body(['bad'])).expect(400);
    await agent.post(`${url(sent)}/emails`).send(body(emails, { subject: '' })).expect(400);
    await agent.post(`${url(sent)}/emails`).send({ ...body(emails), extra: 1 }).expect(400);
    expect(t.mail.sent).toEqual([]);
  });

  it('FR-271: a failed address is logged as failed and a retry sends only to it', async () => {
    const { agent, url, sent, body, emails } = await setup();
    const real = t.mail.send.bind(t.mail);
    const spy = vi.spyOn(t.mail, 'send').mockImplementation(async (mail) => {
      if (mail.to === emails[1]) throw new Error('mailbox full');
      return real(mail);
    });
    const failed = (await agent.post(`${url(sent)}/emails`).send(body(emails)).expect(201)).body as ChangeEmailDto;
    expect(failed).toMatchObject({ status: 'failed', error: `${emails[1]}: mailbox full` });
    spy.mockRestore();
    const before = t.mail.sent.length;
    const retried = (await agent.post(`${url(sent)}/emails/${failed.id}/retry`).expect(201)).body as ChangeEmailDto;
    expect(retried).toMatchObject({ id: failed.id, status: 'sent', error: null });
    expect(t.mail.sent.slice(before).map((m) => m.to)).toEqual([emails[1]]);
    await agent.post(`${url(sent)}/emails/${failed.id}/retry`).expect(422);
    await agent.post(`${url(sent)}/emails/${UNKNOWN}/retry`).expect(404);
  });

  it('FR-271: someone not on the team gets 403 on every route, an unknown project 404, an unknown request 404', async () => {
    const { agent, maker, url, sent, body, emails, base } = await setup();
    await maker.get(`${url(sent)}/email-preview`).expect(403);
    await maker.get(`${url(sent)}/emails`).expect(403);
    await maker.post(`${url(sent)}/emails`).send(body(emails)).expect(403);
    await maker.post(`${url(sent)}/emails/${UNKNOWN}/retry`).expect(403);
    await maker.get(`/api/projects/${UNKNOWN}/changes/${sent}/emails`).expect(404);
    await agent.get(`${base}/changes/${UNKNOWN}/email-preview`).expect(404);
    await agent.get(`${base}/changes/${UNKNOWN}/emails`).expect(404);
  });
});
