import type { TicketDto, TicketFiguresDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import type { TestAgent } from './factories/factories';
import { TicketRepository } from '../src/modules/tickets/domain/contracts/ticket.repository';
import { TicketLifecycleService } from '../src/modules/tickets/application/services/ticket-lifecycle.service';
import { TransactionRunner } from '../src/common/application/transaction-runner';
import { ticketWorld } from './helpers/ticket-world';
import { useTestApp } from './setup/test-app';

describe('Stars when the sender confirms a closing (FR-251)', () => {
  const t = useTestApp();
  type World = Awaited<ReturnType<typeof ticketWorld>>;

  const askToClose = (w: World, id = w.ticket.id) => w.agents.assignee.post(`/api/tickets/${id}/request-close`).send({}).expect(200);
  const confirm = (agent: TestAgent, w: World, body: object, id = w.ticket.id) => agent.post(`/api/tickets/${id}/confirm-close`).send(body);
  const seenBy = async (agent: TestAgent, w: World) => (await agent.get(`/api/tickets/${w.ticket.id}`).expect(200)).body as TicketDto;
  const newTicket = async (w: World, title: string) => {
    const typeId = (await t.db.query('SELECT id FROM ticket_types WHERE desk_id = (SELECT desk_id FROM tickets WHERE id = $1) LIMIT 1', [w.ticket.id]))[0].id as string;
    return (await w.agents.sender.post('/api/tickets').send({ typeId, title, details: 'x' }).expect(201)).body as TicketDto;
  };

  it('saves the stars with the confirmation and shows them, with the person’s average, to the sender and to the unit', async () => {
    const w = await ticketWorld(t);
    await w.agents.assignee.post(`/api/tickets/${w.ticket.id}/replies`).send({ body: 'جارٍ العمل' }).expect(201); // takes the ticket
    await askToClose(w);
    const closed = (await confirm(w.agents.sender, w, { rating: 4 }).expect(200)).body as TicketDto;
    expect(closed.status).toBe('closed');
    expect(closed.rating).toMatchObject({ stars: 4, average: 4, count: 1, ratedUser: { id: w.assignee.id } });
    expect((await seenBy(w.agents.assignee, w)).rating).toMatchObject({ stars: 4, ratedUser: { id: w.assignee.id } });
    await w.agents.colleague.get(`/api/tickets/${w.ticket.id}`).expect(404); // outside the ticket: no rating leaks
  });

  it('averages every rating of the same person (one decimal)', async () => {
    const w = await ticketWorld(t);
    const other = await newTicket(w, 'ثانية');
    for (const [ticket, stars] of [[w.ticket, 5], [other, 2]] as const) {
      await w.agents.assignee.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'ok' }).expect(201);
      await askToClose(w, ticket.id);
      await confirm(w.agents.sender, w, { rating: stars }, ticket.id).expect(200);
    }
    expect((await seenBy(w.agents.assignee, w)).rating).toMatchObject({ stars: 5, average: 3.5, count: 2 });
  });

  it('files the stars under the department when nobody took the ticket (no person)', async () => {
    const w = await ticketWorld(t);
    await askToClose(w); // the unit side asks without a reply first
    await t.db.query('UPDATE tickets SET assignee_user_id = NULL WHERE id = $1', [w.ticket.id]);
    await confirm(w.agents.sender, w, { rating: 3 }).expect(200);
    expect((await seenBy(w.agents.sender, w)).rating).toMatchObject({ stars: 3, ratedUser: null, average: 3, count: 1 });
  });

  it('saves the stars of «send and confirm the closing» in the same transaction as the reply', async () => {
    const w = await ticketWorld(t);
    await askToClose(w);
    const done = (await w.agents.sender.post(`/api/tickets/${w.ticket.id}/replies`).send({ body: 'شكرًا', confirmClose: true, rating: 5 }).expect(201)).body as TicketDto;
    expect(done.status).toBe('closed');
    expect(done.rating).toMatchObject({ stars: 5 });
  });

  it('keeps «skip»: confirming without stars closes with no rating', async () => {
    const w = await ticketWorld(t);
    await askToClose(w);
    const closed = (await confirm(w.agents.sender, w, {}).expect(200)).body as TicketDto;
    expect(closed).toMatchObject({ status: 'closed', rating: null });
  });

  it('validates the stars: 0, 6, a fraction and a text are refused (400)', async () => {
    const w = await ticketWorld(t);
    await askToClose(w);
    for (const rating of [0, 6, 2.5, 'x']) await confirm(w.agents.sender, w, { rating }).expect(400);
    expect((await seenBy(w.agents.sender, w)).status).toBe('close_requested');
  });

  it('refuses stars with anything but a confirmation (422), and stars from somebody without the key (403)', async () => {
    const w = await ticketWorld(t);
    await w.agents.sender.post(`/api/tickets/${w.ticket.id}/replies`).send({ body: 'ردّ', rating: 5 }).expect(422);
    const none = await ticketWorld(t, { senderWithout: ['tickets.rate'] });
    await askToClose(none);
    await confirm(none.agents.sender, none, { rating: 5 }).expect(403);
    const closed = (await confirm(none.agents.sender, none, {}).expect(200)).body as TicketDto;
    expect(closed.status).toBe('closed');
  });

  it('shows the stars only to a holder of the viewing key', async () => {
    const w = await ticketWorld(t, { senderWithout: ['tickets.rating_view'] });
    await askToClose(w);
    await confirm(w.agents.sender, w, { rating: 4 }).expect(200);
    expect((await seenBy(w.agents.sender, w)).rating).toBeNull();
    expect((await seenBy(w.agents.assignee, w)).rating).toMatchObject({ stars: 4 });
  });

  it('gives no stars on an automatic closing or a closing without execution', async () => {
    const w = await ticketWorld(t);
    await w.agents.assignee.post(`/api/tickets/${w.ticket.id}/close-without-execution`).send({ rating: 5 }).expect(400);
    await w.agents.assignee.post(`/api/tickets/${w.ticket.id}/close-without-execution`).send({}).expect(200);
    expect((await seenBy(w.agents.sender, w)).rating).toBeNull();
  });

  it('keeps the first rating, and the closing audit names the stars only when they were stored (FR-251)', async () => {
    const w = await ticketWorld(t);
    await w.agents.assignee.post(`/api/tickets/${w.ticket.id}/replies`).send({ body: 'ok' }).expect(201);
    await askToClose(w);
    await confirm(w.agents.sender, w, { rating: 5 }).expect(200);
    await w.agents.sender.post(`/api/tickets/${w.ticket.id}/reopen`).send({}).expect(200);
    await askToClose(w);
    await confirm(w.agents.sender, w, { rating: 1 }).expect(200);
    expect((await seenBy(w.agents.sender, w)).rating).toMatchObject({ stars: 5 });
    await expect.poll(async () => (await t.db.query(`SELECT changes FROM audit_logs WHERE action = 'ticket.confirmed' AND entity_id = $1 ORDER BY created_at`, [w.ticket.id])).length).toBe(2);
    const audits = (await t.db.query(`SELECT changes FROM audit_logs WHERE action = 'ticket.confirmed' AND entity_id = $1 ORDER BY created_at`, [w.ticket.id])) as { changes: { stars?: number } }[];
    expect(audits.map((a) => a.changes.stars)).toEqual([5, undefined]);
  });

  it('files the stars under the person the reply just made the handler of the ticket', async () => {
    const w = await ticketWorld(t);
    await askToClose(w);
    await t.db.query('UPDATE tickets SET assignee_user_id = NULL WHERE id = $1', [w.ticket.id]);
    const found = (await t.db.query('SELECT revision FROM tickets WHERE id = $1', [w.ticket.id]))[0] as { revision: number };
    const row = (await t.app.get(TicketRepository).find(w.ticket.id)) as NonNullable<Awaited<ReturnType<TicketRepository['find']>>>;
    expect(found.revision).toBe(row.revision);
    await t.app.get(TransactionRunner).run((tx) => t.app.get(TicketLifecycleService).confirmWithin(row, { actorUserId: w.sender.id, rating: 4 }, tx, { assigneeUserId: w.assignee.id }));
    expect((await seenBy(w.agents.sender, w)).rating).toMatchObject({ stars: 4, ratedUser: { id: w.assignee.id } });
  });
});

describe('Sender ratings and the report in the figures (FR-302)', () => {
  const t = useTestApp();

  it('takes the shares from the rated tickets only, narrows to a person, downloads a PDF, and refuses outside the reach', async () => {
    const w = await ticketWorld(t);
    const typeId = (await t.db.query('SELECT type_id FROM tickets WHERE id = $1', [w.ticket.id]))[0].type_id as string;
    const send = async (title: string) => (await w.agents.sender.post('/api/tickets').send({ typeId, title, details: 'x' }).expect(201)).body as TicketDto;
    for (const [ticket, rating] of [[w.ticket, 1], [await send('ثانية'), undefined]] as const) {
      await w.agents.assignee.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'ok' }).expect(201);
      await w.agents.assignee.post(`/api/tickets/${ticket.id}/request-close`).send({}).expect(200);
      await w.agents.sender.post(`/api/tickets/${ticket.id}/confirm-close`).send(rating ? { rating } : {}).expect(200);
    }
    const desk = (await w.managerAgent.get(`/api/tickets/figures?deskId=${w.desk}`).expect(200)).body as TicketFiguresDto;
    expect(desk.figures.ratings).toEqual({ closed: 2, rated: 1, average: 1, positive: 0, neutral: 0, negative: 1 });
    expect(desk.figures.ratingsByAssignee).toMatchObject([{ userId: w.assignee.id, rated: 1, negative: 1 }]);
    expect(desk.people.map((p) => p.id)).toContain(w.assignee.id);

    const person = (await w.managerAgent.get(`/api/tickets/figures?deskId=${w.desk}&userId=${w.assignee.id}`).expect(200)).body as TicketFiguresDto;
    expect(person.figures.personTickets).toHaveLength(2);
    const nobody = (await w.managerAgent.get(`/api/tickets/figures?deskId=${w.desk}&userId=${w.sender.id}`).expect(200)).body as TicketFiguresDto;
    expect(nobody.figures).toMatchObject({ openNow: 0, incoming: 0, taskMinutes: 0, personTickets: [], ratings: { closed: 0, rated: 0, average: null } });

    const report = await w.managerAgent.get(`/api/tickets/figures/report?deskId=${w.desk}&lang=ar`).expect(200);
    expect(report.headers['content-type']).toBe('application/pdf');
    await w.managerAgent.get(`/api/tickets/figures/report?deskId=${w.desk}&userId=${w.assignee.id}&lang=en`).expect(200);
    await w.managerAgent.get(`/api/tickets/figures/report?deskId=${w.org.otherDepartment}`).expect(404);
    await w.agents.sender.get('/api/tickets/figures/report').expect(403);
  });
});
