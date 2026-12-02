import type { TicketDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import type { TestAgent } from './factories/factories';
import { TicketRepository } from '../src/modules/tickets/domain/contracts/ticket.repository';
import { TransactionRunner } from '../src/common/application/transaction-runner';
import { ticketWorld } from './helpers/ticket-world';
import { useTestApp } from './setup/test-app';

describe('Deleting one’s own reply in a ticket (FR-252)', () => {
  const t = useTestApp();
  type World = Awaited<ReturnType<typeof ticketWorld>>;

  const reply = async (agent: TestAgent, w: World, body: string, parentEventId?: string) => ((await agent.post(`/api/tickets/${w.ticket.id}/replies`).send({ body, parentEventId }).expect(201)).body as TicketDto).events.at(-1)!;
  const remove = (agent: TestAgent, w: World, eventId: string) => agent.delete(`/api/tickets/${w.ticket.id}/events/${eventId}`);

  it('clears the text, keeps the place and the answers under it, and tells everybody it was deleted', async () => {
    const w = await ticketWorld(t);
    const sent = await reply(w.agents.assignee, w, 'نص سيُحذف');
    const answer = await reply(w.agents.sender, w, 'رد على الرد', sent.id);
    expect(sent.mayDelete).toBe(true);
    const after = (await remove(w.agents.assignee, w, sent.id).expect(200)).body as TicketDto;
    const gone = after.events.find((e) => e.id === sent.id)!;
    expect(gone).toMatchObject({ isDeleted: true, body: null, mayDelete: false, mayEdit: false, attachments: [], mentions: [], reactions: [] });
    expect(after.events.find((e) => e.id === answer.id)).toMatchObject({ parentId: sent.id, body: 'رد على الرد' });
    expect(((await w.agents.sender.get(`/api/tickets/${w.ticket.id}`).expect(200)).body as TicketDto).events.find((e) => e.id === sent.id)).toMatchObject({ isDeleted: true, body: null });
    await expect.poll(async () => (await t.db.query(`SELECT 1 FROM audit_logs WHERE action = 'ticket.reply_deleted'`)).length).toBe(1);
  });

  it('removes the reactions, the mentions and the files of the deleted reply', async () => {
    const w = await ticketWorld(t);
    const sent = await reply(w.agents.assignee, w, `انظر {{mention:${w.sender.id}}}`);
    await w.agents.sender.put(`/api/tickets/${w.ticket.id}/events/${sent.id}/reaction`).send({ reaction: 'like' }).expect(200);
    await remove(w.agents.assignee, w, sent.id).expect(200);
    expect(await t.db.query('SELECT 1 FROM ticket_event_mentions WHERE event_id = $1', [sent.id])).toHaveLength(0);
    expect(await t.db.query(`SELECT 1 FROM conversation_reactions WHERE target_type = 'ticket_event' AND target_id = $1`, [sent.id])).toHaveLength(0);
    await w.agents.sender.put(`/api/tickets/${w.ticket.id}/events/${sent.id}/reaction`).send({ reaction: 'like' }).expect(404); // nothing to react to
    await w.agents.assignee.patch(`/api/tickets/${w.ticket.id}/events/${sent.id}`).send({ body: 'x' }).expect(404); // nothing to edit
  });

  it('lets only the author delete: somebody else’s reply is refused (403), a deleted, missing or non-reply entry is not found (404)', async () => {
    const w = await ticketWorld(t);
    const sent = await reply(w.agents.assignee, w, 'نص');
    expect((await remove(w.agents.sender, w, sent.id).expect(403)).body.code).toBe('TICKET_REPLY_DELETE_NOT_ALLOWED');
    await remove(w.agents.assignee, w, '00000000-0000-4000-8000-000000000000').expect(404);
    await remove(w.agents.assignee, w, w.ticket.events[0]!.id).expect(404); // the opening entry
    await remove(w.agents.assignee, w, sent.id).expect(200);
    await remove(w.agents.assignee, w, sent.id).expect(404); // already deleted
  });

  it('needs the key (403) and a ticket the person sees (404)', async () => {
    const w = await ticketWorld(t, { senderWithout: ['tickets.reply_delete'] });
    const own = await reply(w.agents.sender, w, 'ردي');
    expect(own.mayDelete).toBe(false);
    await remove(w.agents.sender, w, own.id).expect(403);
    const sent = await reply(w.agents.assignee, w, 'نص');
    await remove(w.agents.colleague, w, sent.id).expect(404);
  });

  it('refuses on a closed ticket (422) and does not offer it there', async () => {
    const w = await ticketWorld(t);
    const sent = await reply(w.agents.assignee, w, 'نص');
    await w.agents.assignee.post(`/api/tickets/${w.ticket.id}/close-without-execution`).send({}).expect(200);
    await remove(w.agents.assignee, w, sent.id).expect(422);
    expect(((await w.agents.assignee.get(`/api/tickets/${w.ticket.id}`).expect(200)).body as TicketDto).events.find((e) => e.id === sent.id)!.mayDelete).toBe(false);
  });

  it('accepts a reply that is only a file (no text), and refuses one with neither text nor file (FR-257)', async () => {
    const w = await ticketWorld(t);
    const file = (await w.agents.assignee.post('/api/files').attach('file', Buffer.from('a,b\n1,2'), 'rows.csv').expect(201)).body as { id: string };
    const posted = (await w.agents.assignee.post(`/api/tickets/${w.ticket.id}/replies`).send({ body: '', fileIds: [file.id] }).expect(201)).body as TicketDto;
    expect(posted.events.at(-1)).toMatchObject({ type: 'reply', body: null, attachments: [expect.objectContaining({ originalName: 'rows.csv' })] });
    await w.agents.assignee.post(`/api/tickets/${w.ticket.id}/replies`).send({ body: '  ', fileIds: [] }).expect(400);
  });

  it('an edit that read the reply before it was deleted writes nothing after the delete (no text, no mentions come back)', async () => {
    const w = await ticketWorld(t);
    const sent = await reply(w.agents.assignee, w, 'نص');
    await remove(w.agents.assignee, w, sent.id).expect(200);
    const wrote = await t.app.get(TransactionRunner).run((tx) => t.app.get(TicketRepository).editReply(sent.id, { body: 'عاد النص', editedAt: new Date(), mentionIds: [w.sender.id] }, tx));
    expect(wrote).toBe(false);
    expect((await t.db.query('SELECT body, edited_at FROM ticket_events WHERE id = $1', [sent.id]))[0]).toMatchObject({ body: null, edited_at: null });
    expect(await t.db.query('SELECT 1 FROM ticket_event_mentions WHERE event_id = $1', [sent.id])).toHaveLength(0);
  });
});
