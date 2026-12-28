import { CorePermission, ORG_ADMIN_PERMISSIONS, addWorkingDays, riyadhToday, type TicketCatalogDto, type TicketDeskDto, type TicketDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { ScheduledJobRelay } from '../src/core/messaging/infrastructure/typeorm-job-scheduler';
import { OutboxRelay } from '../src/core/messaging/infrastructure/typeorm-outbox';
import { TicketLifecycleService } from '../src/modules/tickets/application/services/ticket-lifecycle.service';
import { TICKET_DESK_ADMIN_GRANTS, TICKET_PLATFORM_ADMIN_GRANTS, type TestAgent, type TestUser } from './factories/factories';
import { codeFor } from './helpers/totp';
import { useTestApp } from './setup/test-app';

const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
const DAY = 86_400_000;

const SETTINGS = { receptionStatus: 'active', descriptionAr: 'نصيحة', descriptionEn: 'Tip', acceptsPersonal: false, defaultDueDays: 3, minLeadDays: 0, autoCloseDays: 4, reopenWindowDays: 7, staleAfterDays: 14 };
const TYPE = { nameAr: 'مشكلة تقنية', nameEn: 'Technical problem', descriptionAr: null, descriptionEn: null, dueDays: null, isPersonal: false, isActive: true };

const ADMIN_MODE_GRANT_FOR_SCOPES = { key: CorePermission.AdminModeUse, scope: 'all' as const };

describe('Tickets (FR-36 … FR-41)', () => {
  const t = useTestApp();

  /** A department with a manager, an assignee, a sender, and a stranger; the manager has admin mode on. */
  async function world() {
    const org = await t.factories.org();
    const manager = await t.factories.user({ unit: org.unitA, grants: TICKET_DESK_ADMIN_GRANTS });
    const assignee = await t.factories.user({ unit: org.unitA });
    await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [org.department, assignee.employeeId]); // handlers sit directly in the desk
    const sender = await t.factories.user({ unit: org.unitB });
    const stranger = await t.factories.user({ unit: org.unitC });
    await t.db.query('UPDATE org_nodes SET manager_id = $1 WHERE id = $2', [manager.employeeId, org.department]);
    const agents = {
      manager: await t.factories.signIn(manager),
      assignee: await t.factories.signIn(assignee),
      sender: await t.factories.signIn(sender),
      stranger: await t.factories.signIn(stranger),
    };
    await adminModeOn(agents.manager, manager);
    return { org, desk: org.department, manager, assignee, sender, stranger, agents };
  }

  /** The authenticator code of the next 30-second step (the sign-in used the current one). */
  async function adminModeOn(agent: TestAgent, user: TestUser): Promise<void> {
    await agent.post('/api/admin-mode/activate').send({ code: codeFor(user.secret, Date.now() + 30_000) }).expect(200);
  }

  const setupDesk = (agent: TestAgent, desk: string, overrides: Record<string, unknown> = {}) => agent.put(`/api/tickets/setup/desks/${desk}`).send({ ...SETTINGS, ...overrides });
  const addType = (agent: TestAgent, desk: string, overrides: Record<string, unknown> = {}) => agent.post(`/api/tickets/setup/desks/${desk}/types`).send({ ...TYPE, ...overrides });
  const send = (agent: TestAgent, typeId: string, overrides: Record<string, unknown> = {}) => agent.post('/api/tickets').send({ typeId, title: 'الطابعة لا تعمل', details: 'تفاصيل المشكلة', ...overrides });

  /** An active desk with one type handled by `assignee`. */
  async function openDesk(w: Awaited<ReturnType<typeof world>>, typeOverrides: Record<string, unknown> = {}, deskOverrides: Record<string, unknown> = {}) {
    await setupDesk(w.agents.manager, w.desk, deskOverrides).expect(200);
    const type = (await addType(w.agents.manager, w.desk, { handlerUserIds: [w.assignee.id], ...typeOverrides }).expect(201)).body;
    return type.id as string;
  }

  async function sendOne(w: Awaited<ReturnType<typeof world>>, typeId: string, overrides: Record<string, unknown> = {}): Promise<TicketDto> {
    return (await send(w.agents.sender, typeId, overrides).expect(201)).body;
  }

  describe('Setting up a department (FR-36)', () => {
    it('lists a department nobody set up as stopped, and lets its manager activate it with types', async () => {
      const w = await world();
      const listed = (await w.agents.manager.get('/api/tickets/setup/desks').expect(200)).body as TicketDeskDto[];
      expect(listed).toHaveLength(6); // the department and the five units below it (its manager leads them all)
      expect(listed.find((d) => d.orgNodeId === w.desk)).toMatchObject({ orgNodeId: w.desk, manager: { id: w.manager.id }, settings: { receptionStatus: 'stopped', defaultDueDays: 3, autoCloseDays: 4, reopenWindowDays: 7, staleAfterDays: 14, minLeadDays: 0 }, types: [] });
      const saved = await setupDesk(w.agents.manager, w.desk, { descriptionAr: 'نصيحة', autoCloseDays: 6 }).expect(200);
      expect(saved.body.settings).toMatchObject({ receptionStatus: 'active', autoCloseDays: 6, descriptionAr: 'نصيحة' });
      const type = await addType(w.agents.manager, w.desk, { handlerUserIds: [w.assignee.id], dueDays: 5 }).expect(201);
      expect(type.body).toMatchObject({ nameEn: 'Technical problem', dueDays: 5, handlers: [expect.objectContaining({ id: w.assignee.id })], isActive: true });
    });

    it('needs no admin mode: a unit head without it sees the setup and the figures of their unit and below, and an out-of-reach desk is 404', async () => {
      const w = await world();
      const leader = await t.factories.user({ unit: w.org.unitC, grants: TICKET_DESK_ADMIN_GRANTS.filter((g) => g.key !== CorePermission.AdminModeUse).map((g) => ({ ...g, scope: 'subtree' as const })) });
      await t.db.query('UPDATE org_nodes SET manager_id = $1 WHERE id = $2', [leader.employeeId, w.org.sectionAB]);
      const agent = await t.factories.signIn(leader); // never turns admin mode on
      const ids = ((await agent.get('/api/tickets/setup/desks').expect(200)).body as TicketDeskDto[]).map((d) => d.orgNodeId);
      expect(ids).toEqual(expect.arrayContaining([w.org.sectionAB, w.org.unitA.id]));
      expect(ids).not.toContain(w.desk);
      await agent.get(`/api/tickets/setup/desks/${w.desk}`).expect(404);
      await agent.get('/api/tickets/figures').expect(200);
    });

    it('works for the departments a person manages, with no admin mode (a platform manager: all of them)', async () => {
      const w = await world();
      await t.factories.freshStep(w.manager);
      await (await t.factories.signIn(w.manager)).get('/api/tickets/setup/desks').expect(200);
      expect((await w.agents.assignee.post('/api/admin-mode/activate').send({ code: codeFor(w.assignee.secret, Date.now() + 30_000) }).expect(403)).body.code).toBe('ADMIN_MODE_NOT_ALLOWED');
      const otherManager = await t.factories.user({ unit: w.org.unitC, grants: TICKET_DESK_ADMIN_GRANTS });
      await t.db.query('UPDATE org_nodes SET manager_id = $1 WHERE id = $2', [otherManager.employeeId, w.org.otherDepartment]);
      const otherAgent = await t.factories.signIn(otherManager);
      await adminModeOn(otherAgent, otherManager);
      await otherAgent.get(`/api/tickets/setup/desks/${w.desk}`).expect(404);
      await setupDesk(otherAgent, w.desk).expect(404);
      const platform = await t.factories.user({ grants: [...TICKET_PLATFORM_ADMIN_GRANTS, { key: CorePermission.AdminModeUse, scope: 'all' }] });
      const platformAgent = await t.factories.signIn(platform);
      await adminModeOn(platformAgent, platform);
      const all = (await platformAgent.get('/api/tickets/setup/desks').expect(200)).body as TicketDeskDto[];
      const ids = all.map((d) => d.orgNodeId);
      expect(ids).toEqual(expect.arrayContaining([w.desk, w.org.otherDepartment, w.org.sectionAB, w.org.unitA.id])); // any unit type is a desk
      expect(all.find((d) => d.orgNodeId === w.org.sectionAB)?.parentId).toBe(w.desk); // the setup page drills down by parent
      await platformAgent.get(`/api/tickets/setup/desks/00000000-0000-4000-8000-000000000000`).expect(404);
    });

    it('lets the leader of a unit set up that unit and every unit below it, and none above or beside it (FR-36)', async () => {
      const w = await world();
      const leader = await t.factories.user({ unit: w.org.unitC, grants: TICKET_DESK_ADMIN_GRANTS });
      await t.db.query('UPDATE org_nodes SET manager_id = $1 WHERE id = $2', [leader.employeeId, w.org.sectionAB]);
      const agent = await t.factories.signIn(leader);
      await adminModeOn(agent, leader);
      const ids = ((await agent.get('/api/tickets/setup/desks').expect(200)).body as TicketDeskDto[]).map((d) => d.orgNodeId);
      expect(ids).toEqual(expect.arrayContaining([w.org.sectionAB, w.org.unitA.id, w.org.unitB.id]));
      expect(ids).not.toContain(w.org.sectionC);
      expect(ids).not.toContain(w.desk);
      await agent.get(`/api/tickets/setup/desks/${w.org.unitA.id}`).expect(200);
      await agent.get(`/api/tickets/setup/desks/${w.desk}`).expect(404);
    });

    it('lets a ticket type sit on any unit of the structure: a section or a unit (FR-36)', async () => {
      const w = await world();
      const platform = await t.factories.user({ grants: [...TICKET_PLATFORM_ADMIN_GRANTS, { key: CorePermission.AdminModeUse, scope: 'all' }] });
      const agent = await t.factories.signIn(platform);
      await adminModeOn(agent, platform);
      for (const node of [w.org.unitA.id, w.org.sectionAB]) {
        await t.db.query('UPDATE org_nodes SET manager_id = $1 WHERE id = $2', [w.manager.employeeId, node]);
        await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [node, w.assignee.employeeId]); // handlers sit directly in the desk
        await setupDesk(agent, node).expect(200);
        const type = (await addType(agent, node, { handlerUserIds: [w.assignee.id] }).expect(201)).body;
        expect(type).toMatchObject({ isActive: true });
        expect(((await agent.get(`/api/tickets/setup/desks/${node}`).expect(200)).body as TicketDeskDto).types).toHaveLength(1);
      }
    });

    it('refuses to activate a department without a manager, and bad numbers or assignees', async () => {
      const w = await world();
      await t.db.query('UPDATE org_nodes SET manager_id = NULL WHERE id = $1', [w.desk]);
      const platform = await t.factories.user({ grants: [...TICKET_PLATFORM_ADMIN_GRANTS, { key: CorePermission.AdminModeUse, scope: 'all' }] });
      const agent = await t.factories.signIn(platform);
      await adminModeOn(agent, platform);
      expect((await setupDesk(agent, w.desk).expect(422)).body.code).toBe('DESK_NO_MANAGER');
      await setupDesk(agent, w.desk, { receptionStatus: 'paused' }).expect(200);
      for (const bad of [{ autoCloseDays: 0 }, { autoCloseDays: 31 }, { defaultDueDays: 0 }, { reopenWindowDays: 1.5 }, { staleAfterDays: 91 }, { minLeadDays: -1 }, { receptionStatus: 'open' }, { unknown: 1 }]) {
        await setupDesk(agent, w.desk, bad).expect(400);
      }
      await t.db.query('UPDATE org_nodes SET manager_id = $1 WHERE id = $2', [w.manager.employeeId, w.desk]);
      const inactive = await t.factories.user({ unit: w.org.unitA, active: false });
      await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [w.desk, inactive.employeeId]);
      expect((await addType(agent, w.desk, { handlerUserIds: [inactive.id] }).expect(422)).body.code).toBe('ASSIGNEE_INVALID');
      expect((await addType(agent, w.desk, { isPersonal: true }).expect(422)).body.code).toBe('TYPE_NO_HANDLER');
    });

    it('deactivates a type that has tickets and deletes one that has none; changes are audited', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const spare = (await addType(w.agents.manager, w.desk, { nameEn: 'Spare' }).expect(201)).body.id;
      await sendOne(w, typeId);
      expect((await w.agents.manager.delete(`/api/tickets/setup/desks/${w.desk}/types/${typeId}`).expect(200)).body).toEqual({ deleted: false });
      expect((await w.agents.manager.delete(`/api/tickets/setup/desks/${w.desk}/types/${spare}`).expect(200)).body).toEqual({ deleted: true });
      const desk = (await w.agents.manager.get(`/api/tickets/setup/desks/${w.desk}`).expect(200)).body as TicketDeskDto;
      expect(desk.types.map((x) => [x.id, x.isActive])).toEqual([[typeId, false]]);
      await new Promise((resolve) => setTimeout(resolve, 300));
      const audit = JSON.stringify(await t.db.query(`SELECT action, changes FROM audit_logs WHERE action LIKE 'ticket.%' ORDER BY created_at`));
      expect(audit).toContain('ticket.desk.updated');
    });
    it('keeps a department whose desk takes tickets (or has open tickets) where it is, in the structure', async () => {
      const w = await world();
      const parentId = ((await t.db.query<{ parent_id: string }[]>('SELECT parent_id FROM org_nodes WHERE id = $1', [w.desk]))[0] as { parent_id: string }).parent_id;
      const orgAdmin = await t.factories.signInAdminMode(await t.factories.user({ grants: [ADMIN_MODE_GRANT_FOR_SCOPES, ...ORG_ADMIN_PERMISSIONS.map((key) => ({ key, scope: 'all' as const }))] }));
      await setupDesk(w.agents.manager, w.desk).expect(200);
      const move = () => orgAdmin.post(`/api/org/nodes/${w.desk}/move`).send({ parentId });
      expect((await move().expect(422)).body.code).toBe('ORG_NODE_HAS_TICKETS');
      await setupDesk(w.agents.manager, w.desk, { receptionStatus: 'stopped' }).expect(200);
      await move().expect(200);
      const typeId = (await addType(w.agents.manager, w.desk).expect(201)).body.id;
      await setupDesk(w.agents.manager, w.desk).expect(200);
      await sendOne(w, typeId);
      await setupDesk(w.agents.manager, w.desk, { receptionStatus: 'stopped' }).expect(200);
      expect((await move().expect(422)).body.code).toBe('ORG_NODE_HAS_TICKETS');
    });
  });

  describe('Sending a ticket (FR-37)', () => {
    it('sends to a department: number, needed-by date in working days, the unit is told, the sender sees it', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const ticket = await sendOne(w, typeId, { priority: 1, urgentReason: 'عاجل' });
      expect(ticket).toMatchObject({ status: 'open', priority: 1, title: 'الطابعة لا تعمل', isNew: true, sender: { id: w.sender.id }, assignee: { id: w.assignee.id }, relations: ['sender'] });
      expect(ticket.number).toBeGreaterThan(0);
      expect(ticket.neededBy).toBe(addWorkingDays(riyadhToday(), 3));
      expect(ticket.events.map((e) => e.type)).toEqual(['created']);
      expect((await w.agents.sender.get('/api/tickets?tab=mine').expect(200)).body.items).toHaveLength(1);
      const noticed = (await w.agents.assignee.get('/api/notifications').expect(200)).body.items as { link: string; bodyEn: string }[];
      expect(noticed).toHaveLength(1);
      expect(noticed[0]?.link).toBe(`/tickets/${ticket.id}`);
      expect(JSON.stringify(noticed)).not.toContain('الطابعة'); // the title is never in a notice
    });

    it('offers the catalog: paused departments disabled, stopped hidden, personal types only where accepted', async () => {
      const w = await world();
      const typeId = await openDesk(w, {}, { acceptsPersonal: false });
      await addType(w.agents.manager, w.desk, { nameEn: 'Complaint', isPersonal: true, handlerUserIds: [w.assignee.id] }).expect(201);
      let catalog = (await w.agents.sender.get('/api/tickets/catalog').expect(200)).body as TicketCatalogDto;
      expect(catalog.today).toBe(riyadhToday());
      expect(catalog.desks).toHaveLength(1);
      expect(catalog.desks[0]).toMatchObject({ deskId: w.desk, unavailableReason: null, descriptionAr: 'نصيحة' });
      expect(catalog.desks[0]?.types.map((x) => x.id)).toEqual([typeId]);
      expect(catalog.desks[0]?.types[0]).toMatchObject({ dueDays: 3, handlers: [expect.objectContaining({ id: w.assignee.id })], available: true });
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: true }).expect(200);
      catalog = (await w.agents.sender.get('/api/tickets/catalog').expect(200)).body;
      expect(catalog.desks[0]?.types).toHaveLength(2);
      await setupDesk(w.agents.manager, w.desk, { receptionStatus: 'paused', acceptsPersonal: true }).expect(200);
      catalog = (await w.agents.sender.get('/api/tickets/catalog').expect(200)).body;
      expect(catalog.desks[0]?.unavailableReason).toBe('paused');
      await setupDesk(w.agents.manager, w.desk, { receptionStatus: 'stopped' }).expect(200);
      expect(((await w.agents.sender.get('/api/tickets/catalog').expect(200)).body as TicketCatalogDto).desks).toHaveLength(0);
    });

    it('refuses a department that is stopped, paused, not started yet or without a manager, each with its own code', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const code = async (): Promise<string> => (await send(w.agents.sender, typeId).expect(422)).body.code;
      await setupDesk(w.agents.manager, w.desk, { receptionStatus: 'stopped' }).expect(200);
      expect(await code()).toBe('DESK_STOPPED');
      await setupDesk(w.agents.manager, w.desk, { receptionStatus: 'paused' }).expect(200);
      expect(await code()).toBe('DESK_PAUSED');
      await setupDesk(w.agents.manager, w.desk).expect(200);
      await t.db.query(`UPDATE org_nodes SET start_date = current_date + 30 WHERE id = $1`, [w.desk]);
      expect(await code()).toBe('DESK_NOT_STARTED');
      await t.db.query(`UPDATE org_nodes SET start_date = '2024-01-01', manager_id = NULL WHERE id = $1`, [w.desk]);
      expect(await code()).toBe('DESK_NO_MANAGER');
    });

    it('validates the input, the needed-by date and the minimum lead (400, 422)', async () => {
      const w = await world();
      const typeId = await openDesk(w, {}, { minLeadDays: 2 });
      for (const bad of [{ title: '' }, { title: 'x'.repeat(201) }, { priority: 2 }, { neededBy: 'soon' }, { fileIds: Array(6).fill('11111111-1111-4111-8111-111111111111') }, { extra: 1 }]) {
        await send(w.agents.sender, typeId, bad).expect(400);
      }
      await send(w.agents.sender, 'not-a-uuid').expect(400);
      const tooEarly = await send(w.agents.sender, typeId, { neededBy: riyadhToday() }).expect(422);
      expect(tooEarly.body).toMatchObject({ code: 'DUE_DATE_TOO_EARLY', details: { earliest: addWorkingDays(riyadhToday(), 2) } });
      const chosen = addWorkingDays(riyadhToday(), 10);
      expect((await sendOne(w, typeId, { neededBy: chosen })).neededBy).toBe(chosen);
    });

    it('counts Friday and Saturday as days off when it suggests the date', async () => {
      expect(addWorkingDays('2026-10-22', 3)).toBe('2026-10-27'); // Thursday + 3 working days = Tuesday
      expect(addWorkingDays('2026-10-24', 0)).toBe('2026-10-24');
      expect(addWorkingDays('2026-10-23', 1)).toBe('2026-10-25'); // Friday -> Sunday
    });

    it('handles personal types: the department must accept them and an active assignee must exist', async () => {
      const w = await world();
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: false }).expect(200);
      const personal = (await addType(w.agents.manager, w.desk, { isPersonal: true, handlerUserIds: [w.assignee.id] }).expect(201)).body.id as string;
      expect((await send(w.agents.sender, personal).expect(422)).body.code).toBe('PERSONAL_NOT_ACCEPTED');
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: true }).expect(200);
      await t.db.query('UPDATE users SET is_active = false WHERE id = $1', [w.assignee.id]);
      expect((await send(w.agents.sender, personal).expect(422)).body.code).toBe('TYPE_NO_HANDLER');
    });

    it('attaches the sender\'s own files, readable by the people of the ticket and nobody else', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const file = (await w.agents.sender.post('/api/files').attach('file', PNG, 'screen.png').expect(201)).body;
      const strangerFile = (await w.agents.stranger.post('/api/files').attach('file', PNG, 'other.png').expect(201)).body;
      await send(w.agents.sender, typeId, { fileIds: [strangerFile.id] }).expect(404);
      const ticket = (await send(w.agents.sender, typeId, { fileIds: [file.id] }).expect(201)).body as TicketDto;
      expect(ticket.events[0]?.attachments).toEqual([{ fileId: file.id, originalName: 'screen.png', contentType: 'image/png', size: PNG.length }]);
      for (const who of ['sender', 'assignee', 'manager'] as const) await w.agents[who].get(`/api/tickets/${ticket.id}/attachments/${file.id}`).expect(200);
      await w.agents.stranger.get(`/api/tickets/${ticket.id}/attachments/${file.id}`).expect(404);
      await w.agents.sender.get(`/api/tickets/${ticket.id}/attachments/${strangerFile.id}`).expect(404);
    });
  });

  describe('Who sees a ticket, lists and filters (FR-38)', () => {
    it('shows a ticket to its sender, its assignee and the manager of the department, and to nobody else (404)', async () => {
      const w = await world();
      const ticket = await sendOne(w, await openDesk(w));
      expect((await w.agents.assignee.get(`/api/tickets/${ticket.id}`).expect(200)).body.relations).toEqual(['assignee']);
      expect((await w.agents.manager.get(`/api/tickets/${ticket.id}`).expect(200)).body.relations).toEqual(['manager']);
      await w.agents.stranger.get(`/api/tickets/${ticket.id}`).expect(404);
      await w.agents.stranger.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'hello' }).expect(404);
      await w.agents.stranger.post(`/api/tickets/${ticket.id}/request-close`).send({}).expect(404);
      await w.agents.stranger.get('/api/tickets/00000000-0000-4000-8000-000000000999').expect(404);
      await w.agents.stranger.get('/api/tickets').expect(200).expect((res) => expect(res.body.items).toHaveLength(0));
    });

    it('hides a personal ticket from the manager (and from a platform manager): only the sender and the assignee', async () => {
      const w = await world();
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: true }).expect(200);
      const personal = (await addType(w.agents.manager, w.desk, { isPersonal: true, handlerUserIds: [w.assignee.id] }).expect(201)).body.id as string;
      const ticket = await sendOne(w, personal);
      expect(ticket.isPersonal).toBe(true);
      await w.agents.manager.get(`/api/tickets/${ticket.id}`).expect(404);
      expect((await w.agents.manager.get('/api/tickets?tab=inbox').expect(200)).body.items).toHaveLength(0);
      await w.agents.manager.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'peek' }).expect(404);
      expect((await w.agents.assignee.get('/api/tickets?tab=inbox').expect(200)).body.items).toHaveLength(1);
      await w.agents.assignee.get(`/api/tickets/${ticket.id}`).expect(200);
      const platform = await t.factories.user({ grants: [...TICKET_PLATFORM_ADMIN_GRANTS, { key: CorePermission.AdminModeUse, scope: 'all' }] });
      const platformAgent = await t.factories.signIn(platform);
      await adminModeOn(platformAgent, platform);
      await platformAgent.get(`/api/tickets/${ticket.id}`).expect(404);
      await new Promise((resolve) => setTimeout(resolve, 300));
      const manager = (await w.agents.manager.get('/api/notifications').expect(200)).body.items as unknown[];
      expect(manager).toHaveLength(0);
    });

    it('splits the inbox from "my tickets", and filters, searches and groups', async () => {
      const w = await world();
      const typeA = await openDesk(w);
      const typeB = (await addType(w.agents.manager, w.desk, { nameEn: 'Second', nameAr: 'نوع ثانٍ' }).expect(201)).body.id as string;
      const first = await sendOne(w, typeA, { title: 'طابعة المكتب' });
      await sendOne(w, typeB, { title: 'تجديد الإقامة' });
      expect((await w.agents.manager.get('/api/tickets?tab=mine').expect(200)).body.items).toHaveLength(0);
      expect((await w.agents.manager.get('/api/tickets?tab=inbox').expect(200)).body.total).toBe(2);
      expect((await w.agents.assignee.get('/api/tickets?tab=inbox').expect(200)).body.total).toBe(1); // typeB has no assignee: the manager's
      const q = (await w.agents.sender.get('/api/tickets?tab=mine&search=%D8%B7%D8%A7%D8%A8%D8%B9%D8%A9').expect(200)).body.items as { id: string }[];
      expect(q.map((x) => x.id)).toEqual([first.id]);
      expect((await w.agents.sender.get(`/api/tickets?tab=mine&search=TKT-${String(first.number).padStart(6, '0')}`).expect(200)).body.total).toBe(1);
      expect((await w.agents.sender.get(`/api/tickets?tab=mine&typeId=${typeB}`).expect(200)).body.total).toBe(1);
      expect((await w.agents.sender.get('/api/tickets?tab=mine&status=closed').expect(200)).body.total).toBe(0);
      const grouped = (await w.agents.manager.get('/api/tickets?tab=inbox&groupBy=assignee').expect(200)).body;
      expect(grouped.groupBy).toBe('assignee');
      expect((await w.agents.manager.get('/api/tickets?tab=inbox&pageSize=1&page=2').expect(200)).body).toMatchObject({ total: 2, page: 2, pageSize: 1 });
      await w.agents.sender.get('/api/tickets?tab=other').expect(400);
      await w.agents.sender.get('/api/tickets?groupBy=color').expect(400);
      const options = (await w.agents.manager.get('/api/tickets/options').expect(200)).body;
      expect(options.hasInbox).toBe(true);
      expect(options.desks).toEqual([{ id: w.desk, nameAr: 'Department', nameEn: 'Department' }]);
      expect((await w.agents.sender.get('/api/tickets/options').expect(200)).body.hasInbox).toBe(false);
    });

    it('marks overdue and stale tickets', async () => {
      const w = await world();
      const ticket = await sendOne(w, await openDesk(w));
      await t.db.query(`UPDATE tickets SET needed_by = current_date - 3, last_activity_at = now() - interval '20 days' WHERE id = $1`, [ticket.id]);
      const item = (await w.agents.sender.get('/api/tickets?tab=mine').expect(200)).body.items[0];
      expect(item).toMatchObject({ overdue: true, stale: true, isNew: true });
    });
  });

  describe('Answering, closing and reopening (FR-39)', () => {
    it('answers: the first answer of the unit ends "new", the sender is told, an outsider cannot answer', async () => {
      const w = await world();
      const ticket = await sendOne(w, await openDesk(w));
      const answered = (await w.agents.assignee.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'جاري العمل' }).expect(201)).body as TicketDto;
      expect(answered.isNew).toBe(false);
      expect(answered.events.map((e) => e.type)).toEqual(['created', 'reply']);
      const senderNotices = (await w.agents.sender.get('/api/notifications').expect(200)).body.items as unknown[];
      expect(senderNotices).toHaveLength(1);
      const again = (await w.agents.sender.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'شكرًا' }).expect(201)).body as TicketDto;
      expect(again.status).toBe('open');
      await w.agents.sender.post(`/api/tickets/${ticket.id}/replies`).send({ body: '' }).expect(400);
      const firstResponse = await t.db.query('SELECT first_response_at FROM tickets WHERE id = $1', [ticket.id]);
      expect(firstResponse[0]?.first_response_at).not.toBeNull();
    });

    it('closes by request and confirmation, or the sender declines, or answers (both reopen it)', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const a = await sendOne(w, typeId);
      await w.agents.sender.post(`/api/tickets/${a.id}/request-close`).send({}).expect(422); // the sender cannot ask for the closing
      await w.agents.sender.post(`/api/tickets/${a.id}/confirm-close`).send({}).expect(422); // nothing to confirm yet
      const requested = (await w.agents.assignee.post(`/api/tickets/${a.id}/request-close`).send({ message: 'تم التنفيذ' }).expect(200)).body as TicketDto;
      expect(requested).toMatchObject({ status: 'close_requested', abilities: { confirmClose: false } });
      expect(requested.events.at(-1)).toMatchObject({ type: 'close_requested', body: 'تم التنفيذ' });
      expect((await w.agents.sender.get(`/api/tickets/${a.id}`).expect(200)).body.abilities).toMatchObject({ confirmClose: true, declineClose: true, reply: true });
      const jobs = await t.db.query(`SELECT status FROM scheduled_jobs WHERE dedupe_key = $1`, [`ticket:${a.id}:auto-close`]);
      expect(jobs.map((j: { status: string }) => j.status)).toEqual(['pending']);
      const confirmed = (await w.agents.sender.post(`/api/tickets/${a.id}/confirm-close`).send({}).expect(200)).body as TicketDto;
      expect(confirmed).toMatchObject({ status: 'closed', closeReason: 'confirmed' });
      expect((await t.db.query(`SELECT status FROM scheduled_jobs WHERE dedupe_key = $1`, [`ticket:${a.id}:auto-close`]))[0]?.status).toBe('cancelled');
      await w.agents.assignee.post(`/api/tickets/${a.id}/replies`).send({ body: 'late' }).expect(422); // closed tickets take no replies

      const b = await sendOne(w, typeId);
      await w.agents.assignee.post(`/api/tickets/${b.id}/request-close`).send({}).expect(200);
      expect((await w.agents.sender.post(`/api/tickets/${b.id}/decline-close`).send({ message: 'لم يعمل' }).expect(200)).body.status).toBe('open');
      await w.agents.assignee.post(`/api/tickets/${b.id}/request-close`).send({}).expect(200);
      expect((await w.agents.sender.post(`/api/tickets/${b.id}/replies`).send({ body: 'ما زالت المشكلة' }).expect(201)).body.status).toBe('open');
      await w.agents.manager.post(`/api/tickets/${b.id}/close-without-execution`).send({ message: 'خارج النطاق' }).expect(200);
      expect((await w.agents.sender.get(`/api/tickets/${b.id}`).expect(200)).body).toMatchObject({ status: 'closed', closeReason: 'not_executed' });
    });

    it('closes by itself when the sender does not answer in time, and not when they did', async () => {
      const w = await world();
      const typeId = await openDesk(w, {}, { autoCloseDays: 2 });
      const quiet = await sendOne(w, typeId);
      const answered = await sendOne(w, typeId);
      await w.agents.assignee.post(`/api/tickets/${quiet.id}/request-close`).send({}).expect(200);
      await w.agents.assignee.post(`/api/tickets/${answered.id}/request-close`).send({}).expect(200);
      await w.agents.sender.post(`/api/tickets/${answered.id}/confirm-close`).send({}).expect(200);
      expect(await t.app.get(ScheduledJobRelay).releaseDue(new Date(Date.now() + 1 * DAY))).toBe(0); // not yet due
      expect(await t.app.get(ScheduledJobRelay).releaseDue(new Date(Date.now() + 3 * DAY))).toBe(1); // only the one still waiting
      await t.app.get(OutboxRelay).flush();
      expect((await w.agents.sender.get(`/api/tickets/${quiet.id}`).expect(200)).body).toMatchObject({ status: 'closed', closeReason: 'auto' });
      const kept = (await w.agents.sender.get(`/api/tickets/${answered.id}`).expect(200)).body as TicketDto;
      expect(kept.closeReason).toBe('confirmed');
      expect((await w.agents.sender.get(`/api/tickets/${quiet.id}`).expect(200)).body.events.at(-1)).toMatchObject({ type: 'auto_closed', actor: null });
      await new Promise((resolve) => setTimeout(resolve, 300));
      const actions = (await t.db.query(`SELECT action FROM audit_logs WHERE action LIKE 'ticket.%closed%' OR action = 'ticket.confirmed'`)).map((r: { action: string }) => r.action);
      expect(actions).toContain('ticket.auto_closed');
    });

    it('reopens within the reopen window only, by the sender only', async () => {
      const w = await world();
      const ticket = await sendOne(w, await openDesk(w, {}, { reopenWindowDays: 3 }));
      await w.agents.sender.post(`/api/tickets/${ticket.id}/reopen`).send({}).expect(422); // not closed
      await w.agents.manager.post(`/api/tickets/${ticket.id}/close-without-execution`).send({}).expect(200);
      await w.agents.manager.post(`/api/tickets/${ticket.id}/reopen`).send({}).expect(422); // only the sender
      const closed = (await w.agents.sender.get(`/api/tickets/${ticket.id}`).expect(200)).body as TicketDto;
      expect(closed.reopenDaysLeft).toBe(3);
      expect(closed.abilities.reopen).toBe(true);
      const reopened = (await w.agents.sender.post(`/api/tickets/${ticket.id}/reopen`).send({ message: 'ما زلت أحتاجه' }).expect(200)).body as TicketDto;
      expect(reopened).toMatchObject({ status: 'open', closeReason: null });
      expect(reopened.events.at(-1)?.type).toBe('reopened');
      await w.agents.manager.post(`/api/tickets/${ticket.id}/close-without-execution`).send({}).expect(200);
      await t.db.query(`UPDATE tickets SET closed_at = now() - interval '4 days' WHERE id = $1`, [ticket.id]);
      expect((await w.agents.sender.post(`/api/tickets/${ticket.id}/reopen`).send({}).expect(422)).body.code).toBe('REOPEN_WINDOW_EXPIRED');
      expect((await t.db.query('SELECT reopen_count FROM tickets WHERE id = $1', [ticket.id]))[0]?.reopen_count).toBe(1);
    });

    it('lets only one of two conflicting changes win (the other is refused, never applied twice)', async () => {
      const w = await world();
      const ticket = await sendOne(w, await openDesk(w));
      await w.agents.assignee.post(`/api/tickets/${ticket.id}/request-close`).send({}).expect(200);
      const results = await Promise.all([
        w.agents.sender.post(`/api/tickets/${ticket.id}/confirm-close`).send({}),
        w.agents.sender.post(`/api/tickets/${ticket.id}/decline-close`).send({}),
        w.agents.manager.post(`/api/tickets/${ticket.id}/close-without-execution`).send({}),
      ]);
      expect(results.filter((r) => r.status === 200)).toHaveLength(1);
      expect(results.filter((r) => r.status !== 200).every((r) => [409, 422].includes(r.status))).toBe(true);
      const events = (await t.db.query(`SELECT count(*)::int AS n FROM ticket_events WHERE ticket_id = $1 AND type IN ('confirmed', 'close_declined', 'closed_not_executed')`, [ticket.id]))[0];
      expect(events.n).toBe(1);
    });

    it('tells the assignee and the manager once about a ticket that has been quiet too long', async () => {
      const w = await world();
      const ticket = await sendOne(w, await openDesk(w, {}, { staleAfterDays: 5 }));
      const lifecycle = t.app.get(TicketLifecycleService);
      expect(await lifecycle.announceStale()).toBe(0);
      await t.db.query(`UPDATE tickets SET last_activity_at = now() - interval '6 days' WHERE id = $1`, [ticket.id]);
      expect(await lifecycle.announceStale()).toBe(1);
      expect(await lifecycle.announceStale()).toBe(0);
      for (const who of ['assignee', 'manager'] as const) {
        const notices = (await w.agents[who].get('/api/notifications').expect(200)).body.items as { titleEn: string }[];
        expect(notices.some((n) => n.titleEn.includes('stale'))).toBe(true);
      }
    });

    it('moves open personal tickets to the new assignee when the old one left, without showing them to the manager', async () => {
      const w = await world();
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: true }).expect(200);
      const personal = (await addType(w.agents.manager, w.desk, { isPersonal: true, handlerUserIds: [w.assignee.id] }).expect(201)).body as { id: string; nameAr: string; nameEn: string };
      const ticket = await sendOne(w, personal.id);
      await t.db.query('UPDATE users SET is_active = false WHERE id = $1', [w.assignee.id]);
      const successor = await t.factories.user({ unit: w.org.unitA });
      await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [w.desk, successor.employeeId]);
      const updated = await w.agents.manager
        .put(`/api/tickets/setup/desks/${w.desk}/types/${personal.id}`)
        .send({ ...TYPE, nameAr: personal.nameAr, nameEn: personal.nameEn, isPersonal: true, handlerUserIds: [successor.id] })
        .expect(200);
      expect(updated.body.handlers[0].id).toBe(successor.id);
      expect((await t.db.query('SELECT assignee_user_id FROM tickets WHERE id = $1', [ticket.id]))[0]?.assignee_user_id).toBe(successor.id);
      await w.agents.manager.get(`/api/tickets/${ticket.id}`).expect(404);
      const successorAgent = await t.factories.signIn(successor);
      await successorAgent.get(`/api/tickets/${ticket.id}`).expect(200);
    });

    it('keeps titles and details out of the audit log', async () => {
      const w = await world();
      const ticket = await sendOne(w, await openDesk(w), { title: 'عنوان سري جدًا', details: 'تفاصيل سرية جدًا' });
      await w.agents.assignee.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'ردّ سري جدًا' }).expect(201);
      await new Promise((resolve) => setTimeout(resolve, 300));
      const audit = JSON.stringify(await t.db.query(`SELECT changes FROM audit_logs WHERE entity_type = 'ticket'`));
      expect(audit).not.toContain('سري جدًا');
      expect(audit).toContain('"deskId"');
    });
  });

  describe('Figures of a department (FR-40)', () => {
    it('counts the last 30 days, never lists personal tickets, and works for the manager of that department without admin mode', async () => {
      const w = await world();
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: true }).expect(200);
      const typeId = (await addType(w.agents.manager, w.desk, { handlerUserIds: [w.assignee.id] }).expect(201)).body.id as string;
      const personalId = (await addType(w.agents.manager, w.desk, { nameEn: 'Private', isPersonal: true, handlerUserIds: [w.assignee.id] }).expect(201)).body.id as string;
      const a = await sendOne(w, typeId);
      await sendOne(w, typeId);
      await sendOne(w, personalId);
      await w.agents.assignee.post(`/api/tickets/${a.id}/replies`).send({ body: 'ok' }).expect(201);
      await w.agents.assignee.post(`/api/tickets/${a.id}/request-close`).send({}).expect(200);
      await w.agents.sender.post(`/api/tickets/${a.id}/confirm-close`).send({}).expect(200);
      await t.db.query(`UPDATE tickets SET needed_by = current_date - 2 WHERE title = $1 AND status = 'open' AND NOT is_personal`, ['الطابعة لا تعمل']);
      const response = (await w.agents.manager.get('/api/tickets/figures').expect(200)).body;
      expect(response.windowDays).toBe(30);
      expect(response.desks.map((d: { id: string }) => d.id)).toContain(w.desk);
      expect(response.desks).toHaveLength(6);
      expect(response.scope).toBe('all');
      const desk = response.figures;
      expect(desk).toMatchObject({ openNow: 2, incoming: 3, personalCount: 1, outcomes: { confirmed: 1, auto: 0, notExecuted: 0, reopened: 0 } });
      expect(desk.avgFirstResponseHours).not.toBeNull();
      expect(desk.byType.map((x: { typeId: string; count: number }) => [x.typeId, x.count]).sort()).toEqual([[personalId, 1], [typeId, 2]].sort());
      expect(desk.byType[0]).toHaveProperty('deskNameAr');
      expect(desk.byAssignee[0]).toMatchObject({ userId: w.assignee.id, deskId: w.desk });
      expect(desk.needsAttention).toHaveLength(1); // the open overdue one; the personal ticket is never listed
      expect(desk.needsAttention[0]).toHaveProperty('deskNameAr');
      expect(JSON.stringify(desk.needsAttention)).not.toContain('"isPersonal":true');
      // A platform manager chooses among every department of the structure, also those never set up for tickets; "all" adds them up.
      const platform = await t.factories.user({ grants: [...TICKET_PLATFORM_ADMIN_GRANTS, { key: CorePermission.AdminModeUse, scope: 'all' }] });
      const platformAgent = await t.factories.signIn(platform);
      await adminModeOn(platformAgent, platform);
      const everything = (await platformAgent.get('/api/tickets/figures').expect(200)).body;
      expect(everything.desks.map((d: { id: string }) => d.id)).toEqual(expect.arrayContaining([w.desk, w.org.otherDepartment]));
      expect(everything).toMatchObject({ scope: 'all', figures: { openNow: 2, incoming: 3 } });
      const unset = (await platformAgent.get(`/api/tickets/figures?deskId=${w.org.otherDepartment}`).expect(200)).body;
      expect(unset).toMatchObject({ scope: 'desk', figures: { openNow: 0, incoming: 0 } });
      await w.agents.manager.get(`/api/tickets/figures?deskId=${w.desk}`).expect(200);
      await w.agents.manager.get(`/api/tickets/figures?deskId=${w.org.otherDepartment}`).expect(404);
      await w.agents.sender.get('/api/tickets/figures').expect(403);
      await (await t.factories.signIn(w.manager)).get('/api/tickets/figures').expect(200); // no admin mode needed
    });
  });

  describe('Scopes of the ticket permissions (FR-48)', () => {
    const grant = (key: string, scope: 'own' | 'unit' | 'subtree' | 'company' | 'all') => ({ key, scope });

    it('shows the tickets of the people in the scope of tickets.view in the team tab, never a personal one, and nothing beyond the scope', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const personal = (await addType(w.agents.manager, w.desk, { nameEn: 'Private', isPersonal: true, handlerUserIds: [w.assignee.id] }).expect(201)).body.id as string;
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: true }).expect(200);
      const fromB = await sendOne(w, typeId, { title: 'من الوحدة ب' });
      await sendOne(w, personal, { title: 'خاصة' });
      const viewerAt = async (unit: typeof w.org.unitA, scope: 'own' | 'unit' | 'subtree' | 'company' | 'all') => t.factories.signIn(await t.factories.user({ unit, grants: [grant('tickets.view', scope)] }));
      const team = async (agent: Awaited<ReturnType<typeof viewerAt>>) => (await agent.get('/api/tickets?tab=team').expect(200)).body.items.map((x: { id: string }) => x.id) as string[];

      const own = await viewerAt(w.org.unitB, 'own'); // the narrowest: only what they sent or handle
      expect((await own.get('/api/tickets/options').expect(200)).body.hasTeam).toBe(false);
      expect(await team(own)).toEqual([]);
      await own.get(`/api/tickets/${fromB.id}`).expect(404);

      const unit = await viewerAt(w.org.unitB, 'unit'); // a colleague of the sender
      expect((await unit.get('/api/tickets/options').expect(200)).body.hasTeam).toBe(true);
      expect(await team(unit)).toEqual([fromB.id]);
      expect((await unit.get(`/api/tickets/${fromB.id}`).expect(200)).body.relations).toEqual(['team']);

      expect(await team(await viewerAt(w.org.unitC, 'unit'))).toEqual([]); // another unit
      expect(await team(await viewerAt(w.org.unitC, 'subtree'))).toEqual([]); // another section
      expect(await team(await viewerAt({ ...w.org.unitA, id: w.desk }, 'unit'))).toEqual([fromB.id]); // the assignee sits in the department: a ticket is in sight through its assignee too
      expect(await team(await viewerAt(w.org.unitC, 'company'))).toEqual([fromB.id]); // the whole company
      expect(await team(await viewerAt(w.org.unitOther, 'company'))).toEqual([]); // another company
      expect(await team(await viewerAt(w.org.unitOther, 'all'))).toEqual([fromB.id]);
    });

    it('lets people whose tickets.reply scope reaches a department handle its tickets, and refuses the narrow scope', async () => {
      const w = await world();
      const ticket = await sendOne(w, await openDesk(w));
      const helper = async (scope: 'own' | 'company' | 'all') => t.factories.signIn(await t.factories.user({ unit: w.org.unitC, grants: [grant('tickets.reply', scope), grant('tickets.request_close', 'all'), grant('tickets.close_without_execution', 'all')] }));
      const narrow = await helper('own');
      await narrow.get(`/api/tickets/${ticket.id}`).expect(404);
      await narrow.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'x' }).expect(404);
      const wide = await helper('company');
      expect((await wide.get('/api/tickets?tab=inbox').expect(200)).body.items.map((x: { id: string }) => x.id)).toEqual([ticket.id]);
      const answered = (await wide.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'من الإدارة' }).expect(201)).body as TicketDto;
      expect(answered.relations).toContain('desk');
      expect(answered.isNew).toBe(false);
      expect((await wide.post(`/api/tickets/${ticket.id}/request-close`).send({}).expect(200)).body.status).toBe('close_requested');
      const other = await t.factories.signIn(await t.factories.user({ unit: w.org.unitOther, grants: [grant('tickets.reply', 'company')] }));
      await other.get(`/api/tickets/${ticket.id}`).expect(404); // a department of another company is outside its scope
    });

    it('sets up and reads the figures of the departments inside the scope of the setup and figures keys', async () => {
      const w = await world();
      const company = await t.factories.user({ unit: w.org.unitC, grants: [ADMIN_MODE_GRANT_FOR_SCOPES, grant('tickets.setup_view', 'company'), grant('tickets.figures_view', 'company')] });
      const agent = await t.factories.signInAdminMode(company);
      const ids = ((await agent.get('/api/tickets/setup/desks').expect(200)).body as { orgNodeId: string }[]).map((d) => d.orgNodeId);
      expect(ids).toContain(w.desk); // a department of their company, though they do not manage it
      expect(ids).not.toContain(w.org.otherDepartment);
      await agent.get(`/api/tickets/setup/desks/${w.org.otherDepartment}`).expect(404);
      expect((await agent.get(`/api/tickets/figures?deskId=${w.desk}`).expect(200)).body.scope).toBe('desk');
      await agent.get(`/api/tickets/figures?deskId=${w.org.otherDepartment}`).expect(404);
    });
  });

  describe('Reassigning a ticket to someone on the team (FR-130)', () => {
    const REASSIGN = [{ key: CorePermission.TicketsView, scope: 'subtree' as const }, { key: CorePermission.TicketsReply, scope: 'subtree' as const }, { key: CorePermission.TicketsReassign, scope: 'subtree' as const }];

    /** A leader of the whole department (the desk), who holds the keys at subtree, and an open ticket sent to it. */
    async function leaderWorld() {
      const w = await world();
      const typeId = await openDesk(w);
      const ticket = await sendOne(w, typeId);
      const leader = await t.factories.user({ unit: { ...w.org.unitA, id: w.org.department }, grants: REASSIGN });
      const mate = await t.factories.user({ unit: w.org.unitC });
      return { ...w, ticket, leader, mate, leaderAgent: await t.factories.signIn(leader) };
    }

    it('lets a leader hand a ticket of the unit to one of their team: the new assignee is told, the history says who and to whom, and the old one is no longer the assignee', async () => {
      const w = await leaderWorld();
      expect((await w.leaderAgent.get(`/api/tickets/${w.ticket.id}`).expect(200)).body.abilities.reassign).toBe(true);
      const names = ((await w.leaderAgent.get(`/api/tickets/${w.ticket.id}/assignees`).expect(200)).body as { id: string }[]).map((p) => p.id);
      expect(names).toContain(w.mate.id);
      expect(names).not.toContain(w.assignee.id); // never the current assignee
      const moved = (await w.leaderAgent.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: w.mate.id }).expect(200)).body as TicketDto;
      expect(moved.assignee?.id).toBe(w.mate.id);
      expect(moved.events.at(-1)).toMatchObject({ type: 'reassigned', actor: { id: w.leader.id }, replyTo: { id: w.mate.id } });
      const mateAgent = await t.factories.signIn(w.mate);
      const noticed = (await mateAgent.get('/api/notifications').expect(200)).body.items as { link: string }[];
      expect(noticed.some((n) => n.link === `/tickets/${w.ticket.id}`)).toBe(true);
      expect((await mateAgent.get(`/api/tickets/${w.ticket.id}`).expect(200)).body.relations).toContain('assignee');
    });

    it('refuses a person outside the leader’s reach, the current assignee, an unknown person and a malformed body', async () => {
      const w = await leaderWorld();
      const outside = await t.factories.user({ unit: { ...w.org.unitOther } });
      for (const id of [outside.id, w.assignee.id, '00000000-0000-4000-8000-000000000000']) {
        expect((await w.leaderAgent.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: id }).expect(422)).body.code).toBe('TICKET_REASSIGN_TARGET');
      }
      await w.leaderAgent.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: 'not-an-id' }).expect(400);
      await w.leaderAgent.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: w.mate.id, extra: 1 }).expect(400);
    });

    it('is 403 without the key, 404 for a ticket the person cannot see, and refused when the desk is outside the key’s reach or the ticket is closed', async () => {
      const w = await leaderWorld();
      const keyless = await t.factories.signIn(await t.factories.user({ unit: w.org.unitB, without: ['tickets.reassign'] }));
      await keyless.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: w.mate.id }).expect(403);
      await keyless.get(`/api/tickets/${w.ticket.id}/assignees`).expect(403);
      expect((await w.agents.sender.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: w.mate.id }).expect(422)).body.code).toBe('TICKET_STATE_INVALID'); // the «own» key reaches only the assignee
      expect((await w.agents.sender.get(`/api/tickets/${w.ticket.id}`).expect(200)).body.abilities.reassign).toBe(false);
      const stranger = await t.factories.signIn(await t.factories.user({ unit: w.org.unitOther, grants: REASSIGN }));
      await stranger.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: w.mate.id }).expect(404);
      const sectionLeader = await t.factories.signIn(await t.factories.user({ unit: { ...w.org.unitA, id: w.org.sectionAB }, grants: REASSIGN }));
      expect((await sectionLeader.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: w.mate.id }).expect(422)).body.code).toBe('TICKET_STATE_INVALID'); // sees it through the sender, but the desk is above their unit
      await w.agents.assignee.post(`/api/tickets/${w.ticket.id}/close-without-execution`).send({}).expect(200);
      expect((await w.leaderAgent.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: w.mate.id }).expect(422)).body.code).toBe('TICKET_STATE_INVALID');
    });
  });
  describe('Open tickets first and «assigned to me» (FR-293)', () => {
    it('lists open, then waiting, then closed tickets whatever their last activity, and narrows to the not closed and to mine', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const closed = await sendOne(w, typeId, { title: 'مغلقة' });
      const waiting = await sendOne(w, typeId, { title: 'بانتظار التأكيد' });
      const open = await sendOne(w, typeId, { title: 'مفتوحة' });
      await w.agents.assignee.post(`/api/tickets/${waiting.id}/request-close`).send({}).expect(200);
      await w.agents.assignee.post(`/api/tickets/${closed.id}/close-without-execution`).send({}).expect(200); // the newest activity
      const ids = async (agent: TestAgent, query: string) => ((await agent.get(`/api/tickets?${query}`).expect(200)).body.items as { id: string }[]).map((x) => x.id);
      expect(await ids(w.agents.assignee, 'tab=inbox')).toEqual([open.id, waiting.id, closed.id]);
      expect(await ids(w.agents.assignee, 'tab=inbox&sort=created&dir=asc')).toEqual([open.id, waiting.id, closed.id]);
      expect(await ids(w.agents.assignee, 'tab=inbox&status=not_closed')).toEqual([open.id, waiting.id]);
      expect(await ids(w.agents.manager, 'tab=inbox')).toHaveLength(3);
      expect(await ids(w.agents.manager, 'tab=inbox&assignedToMe=true')).toEqual([]);
      expect(await ids(w.agents.assignee, 'tab=inbox&assignedToMe=true&status=not_closed')).toEqual([open.id, waiting.id]);
      expect((await w.agents.assignee.get('/api/tickets/options').expect(200)).body.assignedToMe).toBe(2);
      await w.agents.assignee.get('/api/tickets?status=done').expect(400);
    });
  });

  describe('The assignee reassigns, and why somebody cannot (FR-294)', () => {
    /** A ticket whose assignee holds the reassign key at «own» (every employee does), and a system account placed in the desk's unit. */
    async function ownWorld() {
      const w = await world();
      const typeId = await openDesk(w);
      const ticket = await sendOne(w, typeId);
      const admin = await t.factories.user({ unit: w.org.unitC });
      await t.db.query('UPDATE employees SET is_system_account = true WHERE id = $1', [admin.employeeId]);
      return { ...w, ticket, admin, agent: w.agents.assignee };
    }

    it('offers the unit and below, including a system account placed there, and hands the ticket over with the reason in its history', async () => {
      const w = await ownWorld();
      const outside = await t.factories.user({ unit: w.org.unitOther });
      const names = ((await w.agent.get(`/api/tickets/${w.ticket.id}/assignees`).expect(200)).body as { id: string }[]).map((p) => p.id);
      expect(names).toContain(w.admin.id);
      expect(names).not.toContain(outside.id);
      expect((await w.agent.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: outside.id }).expect(422)).body.code).toBe('TICKET_REASSIGN_TARGET');
      await w.agent.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: w.admin.id, reason: 'x'.repeat(501) }).expect(400);
      await w.agent.post(`/api/tickets/${w.ticket.id}/reassign`).send({ assigneeUserId: w.admin.id, reason: 'إجازة' }).expect(204); // they no longer see it
      await w.agent.get(`/api/tickets/${w.ticket.id}`).expect(404);
      const moved = (await w.agents.manager.get(`/api/tickets/${w.ticket.id}`).expect(200)).body as TicketDto;
      expect(moved.events.at(-1)).toMatchObject({ type: 'reassigned', body: 'إجازة', replyTo: { id: w.admin.id } });
    });

    it('says why a holder of the key cannot: a closed ticket, or a ticket outside their reach', async () => {
      const w = await ownWorld();
      const manager = (await w.agents.manager.get(`/api/tickets/${w.ticket.id}`).expect(200)).body as TicketDto; // the desk's manager with the «own» key only, and not the assignee
      expect(manager.abilities).toMatchObject({ reassign: false, reassignBlocked: 'forbidden' });
      await w.agent.post(`/api/tickets/${w.ticket.id}/close-without-execution`).send({}).expect(200);
      expect((await w.agent.get(`/api/tickets/${w.ticket.id}`).expect(200)).body.abilities).toMatchObject({ reassign: false, reassignBlocked: 'closed' });
      expect((await w.agents.sender.get(`/api/tickets/${w.ticket.id}`).expect(200)).body.abilities.reassignBlocked).toBeUndefined(); // the sender is not told anything
    });
  });

  describe('Deleting a ticket (FR-158)', () => {
    const DELETE = [{ key: CorePermission.TicketsView, scope: 'subtree' as const }, { key: CorePermission.TicketsDelete, scope: 'subtree' as const }];

    async function deleterWorld() {
      const w = await world();
      const typeId = await openDesk(w);
      const ticket = await sendOne(w, typeId);
      const leader = await t.factories.user({ unit: { ...w.org.unitA, id: w.org.department }, grants: DELETE });
      return { ...w, typeId, ticket, leader, leaderAgent: await t.factories.signIn(leader) };
    }

    it('lets the holder of the key hide a ticket of their department: it leaves every list, its page, the figures and the filters, and the record stays with who deleted it in the audit log', async () => {
      const w = await deleterWorld();
      expect((await w.agents.manager.get('/api/tickets/figures').expect(200)).body.figures.openNow).toBe(1);
      const abilities = (await w.leaderAgent.get(`/api/tickets/${w.ticket.id}`).expect(200)).body.abilities;
      expect(abilities.delete).toBe(true);
      await w.leaderAgent.delete(`/api/tickets/${w.ticket.id}`).expect(204);
      await w.agents.sender.get(`/api/tickets/${w.ticket.id}`).expect(404);
      await w.leaderAgent.get(`/api/tickets/${w.ticket.id}`).expect(404);
      for (const tab of ['mine', 'inbox']) {
        const agent = tab === 'mine' ? w.agents.sender : w.agents.assignee;
        expect(((await agent.get(`/api/tickets?tab=${tab}`).expect(200)).body.items as { id: string }[]).map((x) => x.id)).not.toContain(w.ticket.id);
      }
      const rows = (await t.db.query('SELECT deleted_at FROM tickets WHERE id = $1', [w.ticket.id])) as { deleted_at: Date | null }[];
      expect(rows[0]?.deleted_at).not.toBeNull(); // hidden, never erased
      expect((await w.agents.manager.get('/api/tickets/figures').expect(200)).body.figures.openNow).toBe(0);
    });

    it('is 403 for who sees the ticket but lacks the key (the sender, the assignee), 404 for who cannot see it, and the button is not offered', async () => {
      const w = await deleterWorld();
      await w.agents.sender.delete(`/api/tickets/${w.ticket.id}`).expect(403);
      expect((await w.agents.sender.get(`/api/tickets/${w.ticket.id}`).expect(200)).body.abilities.delete).toBe(false);
      await w.agents.assignee.delete(`/api/tickets/${w.ticket.id}`).expect(403);
      const stranger = await t.factories.signIn(await t.factories.user({ unit: w.org.unitOther, grants: DELETE }));
      await stranger.delete(`/api/tickets/${w.ticket.id}`).expect(404);
      await w.leaderAgent.delete('/api/tickets/00000000-0000-4000-8000-000000000000').expect(404);
      const [row] = (await t.db.query('SELECT deleted_at FROM tickets WHERE id = $1', [w.ticket.id])) as { deleted_at: Date | null }[];
      expect(row?.deleted_at).toBeNull();
    });

    it('refuses a ticket whose department is above the unit of the key (403) and deletes a closed one too', async () => {
      const w = await deleterWorld();
      const sectionLeader = await t.factories.signIn(await t.factories.user({ unit: { ...w.org.unitA, id: w.org.sectionAB }, grants: DELETE }));
      await sectionLeader.delete(`/api/tickets/${w.ticket.id}`).expect(403); // sees it through the sender, but the desk is above their unit
      await w.agents.assignee.post(`/api/tickets/${w.ticket.id}/close-without-execution`).send({}).expect(200);
      await w.leaderAgent.delete(`/api/tickets/${w.ticket.id}`).expect(204);
    });
  });

  describe('Several handlers for a type (FR-133)', () => {
    async function sharedWorld() {
      const w = await world();
      const second = await t.factories.user({ unit: w.org.unitA });
      await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [w.desk, second.employeeId]);
      const secondAgent = await t.factories.signIn(second);
      const typeId = await openDesk(w, { handlerUserIds: [w.assignee.id, second.id] });
      return { ...w, second, secondAgent, typeId };
    }

    it('lists the department manager and every employee of it and of the units below, any title, as candidates (FR-133)', async () => {
      const w = await sharedWorld();
      const sub = await t.factories.user({ unit: w.org.unitA }); // sits below the desk: a candidate
      const outsider = await t.factories.user({ unit: w.org.unitOther }); // another company: not a candidate
      const found = (await w.agents.manager.get(`/api/tickets/setup/desks/${w.desk}/assignees`).expect(200)).body as { id: string }[];
      expect(found.map((p) => p.id)).toEqual(expect.arrayContaining([w.manager.id, w.assignee.id, w.second.id, sub.id]));
      expect(found.map((p) => p.id)).not.toContain(outsider.id);
    });

    it('lists and accepts a system account placed in the department, such as the seeded administrator who works there (FR-133)', async () => {
      const w = await sharedWorld();
      const admin = await t.factories.user({ unit: w.org.unitA });
      await t.db.query('UPDATE employees SET is_system_account = true WHERE id = $1', [admin.employeeId]);
      const found = (await w.agents.manager.get(`/api/tickets/setup/desks/${w.desk}/assignees`).expect(200)).body as { id: string }[];
      expect(found.map((p) => p.id)).toContain(admin.id);
      await addType(w.agents.manager, w.desk, { handlerUserIds: [admin.id] }).expect(201);
    });

    it('accepts an employee of a unit below the department as a handler (FR-133)', async () => {
      const w = await sharedWorld();
      const sub = await t.factories.user({ unit: w.org.unitA });
      const outsider = await t.factories.user({ unit: w.org.unitOther });
      await addType(w.agents.manager, w.desk, { handlerUserIds: [sub.id] }).expect(201);
      expect((await addType(w.agents.manager, w.desk, { handlerUserIds: [outsider.id] }).expect(422)).body.code).toBe('ASSIGNEE_INVALID');
    });

    it('leaves a ticket of a type with two handlers unassigned, in both inboxes, and the first to reply takes it', async () => {
      const w = await sharedWorld();
      const ticket = await sendOne(w, w.typeId);
      expect(ticket.assignee).toBeNull();
      for (const agent of [w.agents.assignee, w.secondAgent]) {
        expect((await agent.get('/api/tickets?tab=inbox').expect(200)).body.total).toBe(1);
        expect((await agent.get(`/api/tickets/${ticket.id}`).expect(200)).body.relations).toEqual(['assignee']);
      }
      const answered = (await w.secondAgent.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'أنا أتولاها' }).expect(201)).body as TicketDto;
      expect(answered.assignee).toMatchObject({ id: w.second.id });
      // Once somebody has the ticket it leaves the other handlers: they no longer see it nor answer it.
      expect((await w.agents.assignee.get('/api/tickets?tab=inbox').expect(200)).body.total).toBe(0);
      await w.agents.assignee.get(`/api/tickets/${ticket.id}`).expect(404);
      await w.agents.assignee.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'ردّ ثانٍ' }).expect(404);
      expect((await w.agents.manager.get(`/api/tickets/${ticket.id}`).expect(200)).body.assignee).toMatchObject({ id: w.second.id });
    });

    describe('Choosing the handler of a ticket nobody has taken (FR-179)', () => {
      /** The shared world with a head who sits in the department (view, reply and the choose key at «unit and below»). */
      async function headWorld() {
        const w = await sharedWorld();
        const head = await t.factories.user({ unit: w.org.unitA, grants: [{ key: CorePermission.TicketsView, scope: 'subtree' }, { key: CorePermission.TicketsReply, scope: 'subtree' }, { key: CorePermission.TicketsChooseHandler, scope: 'subtree' }] });
        await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [w.desk, head.employeeId]); // the head sits in the department itself
        return { ...w, head, headAgent: await t.factories.signIn(head) };
      }

      it('shows the button to the head only; picking a handler gives them the ticket and takes it from the other handlers', async () => {
        const w = await headWorld();
        const ticket = await sendOne(w, w.typeId);
        const seen = (await w.headAgent.get(`/api/tickets/${ticket.id}`).expect(200)).body as TicketDto;
        expect(seen.abilities.chooseHandler).toBe(true);
        expect(seen.handlers.map((h) => h.id).sort()).toEqual([w.assignee.id, w.second.id].sort());
        expect(((await w.agents.assignee.get(`/api/tickets/${ticket.id}`).expect(200)).body as TicketDto).abilities.chooseHandler).toBe(false);
        const chosen = (await w.headAgent.post(`/api/tickets/${ticket.id}/handler`).send({ handlerUserId: w.second.id }).expect(200)).body as TicketDto;
        expect(chosen.assignee).toMatchObject({ id: w.second.id });
        expect(chosen.abilities.chooseHandler).toBe(false);
        expect(chosen.handlers).toEqual([]);
        expect((await w.secondAgent.get('/api/tickets?tab=inbox').expect(200)).body.total).toBe(1);
        expect((await w.agents.assignee.get('/api/tickets?tab=inbox').expect(200)).body.total).toBe(0);
        await w.agents.assignee.get(`/api/tickets/${ticket.id}`).expect(404);
        await w.secondAgent.post(`/api/tickets/${ticket.id}/replies`).send({ body: 'أتولاها' }).expect(201);
      });

      it('refuses someone who is not a handler of the type, a second choice, a person without the key, and a ticket of a type with one handler', async () => {
        const w = await headWorld();
        const ticket = await sendOne(w, w.typeId);
        expect((await w.headAgent.post(`/api/tickets/${ticket.id}/handler`).send({ handlerUserId: w.sender.id }).expect(422)).body.code).toBe('TICKET_CHOOSE_HANDLER');
        await w.agents.assignee.post(`/api/tickets/${ticket.id}/handler`).send({ handlerUserId: w.second.id }).expect(403);
        await w.headAgent.post(`/api/tickets/${ticket.id}/handler`).send({ handlerUserId: w.assignee.id }).expect(200);
        expect((await w.headAgent.post(`/api/tickets/${ticket.id}/handler`).send({ handlerUserId: w.second.id }).expect(422)).body.code).toBe('TICKET_CHOOSE_HANDLER');
        const single = await openDesk(w, { nameEn: 'Single', nameAr: 'واحد', handlerUserIds: [w.assignee.id] });
        const one = await sendOne(w, single);
        expect(one.assignee).toMatchObject({ id: w.assignee.id });
        expect(((await w.headAgent.get(`/api/tickets/${one.id}`).expect(200)).body as TicketDto).abilities.chooseHandler).toBe(false);
        await w.headAgent.post(`/api/tickets/${one.id}/handler`).send({ handlerUserId: w.assignee.id }).expect(422);
      });

      it('answers 404 for a ticket the person cannot see, and 400 for a malformed body', async () => {
        const w = await headWorld();
        const ticket = await sendOne(w, w.typeId);
        const outsider = await t.factories.signIn(await t.factories.user({ unit: w.org.unitOther, grants: [{ key: CorePermission.TicketsChooseHandler, scope: 'all' }] }));
        await outsider.post(`/api/tickets/${ticket.id}/handler`).send({ handlerUserId: w.second.id }).expect(404);
        await w.headAgent.post(`/api/tickets/${ticket.id}/handler`).send({ handlerUserId: 'nobody' }).expect(400);
      });
    });

    it('tells every handler about a new ticket, and gives a type with one handler its assignee at once', async () => {
      const w = await sharedWorld();
      await sendOne(w, w.typeId);
      for (const agent of [w.agents.assignee, w.secondAgent]) expect((await agent.get('/api/notifications').expect(200)).body.items).toHaveLength(1);
      const single = (await addType(w.agents.manager, w.desk, { nameEn: 'Single', nameAr: 'فردي', handlerUserIds: [w.assignee.id] }).expect(201)).body.id as string;
      expect((await sendOne(w, single)).assignee).toMatchObject({ id: w.assignee.id });
    });

    it('refuses a handler outside the unit and its sub-units, a personal type with two handlers, and one without keys', async () => {
      const w = await sharedWorld();
      const outsider = await t.factories.user({ unit: w.org.unitOther });
      expect((await addType(w.agents.manager, w.desk, { handlerUserIds: [w.assignee.id, outsider.id] }).expect(422)).body.code).toBe('ASSIGNEE_INVALID');
      expect((await addType(w.agents.manager, w.desk, { isPersonal: true, handlerUserIds: [w.assignee.id, w.second.id] }).expect(422)).body.code).toBe('TYPE_PERSONAL_ONE_HANDLER');
      await addType(w.agents.manager, w.desk, { handlerUserIds: ['not-an-id'] }).expect(400);
      await addType(w.agents.sender, w.desk, { handlerUserIds: [w.assignee.id] }).expect(403);
    });
  });
  describe('Instructions for the sender on a type (FR-134)', () => {
    it('saves formatted instructions, cleans anything unsafe, and hands them to the new-ticket catalog', async () => {
      const w = await world();
      await setupDesk(w.agents.manager, w.desk).expect(200);
      const dirty = '<p>أرفق <strong>لقطة شاشة</strong></p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">x</a><a href="https://example.com">ok</a>';
      const type = (await addType(w.agents.manager, w.desk, { handlerUserIds: [w.assignee.id], instructionsAr: dirty, instructionsEn: '<p></p>' }).expect(201)).body;
      expect(type.instructionsAr).toContain('<strong>لقطة شاشة</strong>');
      expect(type.instructionsAr).toContain('href="https://example.com"');
      for (const bad of ['<script', 'onerror', '<img', 'javascript:']) expect(type.instructionsAr).not.toContain(bad);
      expect(type.instructionsEn).toBeNull();
      const catalog = (await w.agents.sender.get('/api/tickets/catalog').expect(200)).body as TicketCatalogDto;
      expect(catalog.desks[0]?.types[0]).toMatchObject({ instructionsAr: type.instructionsAr, instructionsEn: null });
      const edited = await w.agents.manager.put(`/api/tickets/setup/desks/${w.desk}/types/${type.id}`).send({ ...TYPE, handlerUserIds: [w.assignee.id], instructionsEn: '<ul><li>One</li></ul>' }).expect(200);
      expect(edited.body).toMatchObject({ instructionsAr: null, instructionsEn: '<ul><li>One</li></ul>' });
    });

    it('refuses instructions over 5000 characters (400) and a person without the keys (403)', async () => {
      const w = await world();
      await addType(w.agents.manager, w.desk, { instructionsAr: 'x'.repeat(5001) }).expect(400);
      await addType(w.agents.sender, w.desk, { instructionsAr: '<p>x</p>' }).expect(403);
    });
  });
  describe('Handlers after a type changes (CodeRabbit on the FR-133 release)', () => {
    it('does not give a personal ticket to the new handler of its type, in the detail or in the inbox', async () => {
      const w = await world();
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: true }).expect(200);
      const personal = (await addType(w.agents.manager, w.desk, { isPersonal: true, handlerUserIds: [w.assignee.id] }).expect(201)).body as { id: string; nameAr: string; nameEn: string };
      const ticket = await sendOne(w, personal.id);
      const next = await t.factories.user({ unit: w.org.unitA });
      await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [w.desk, next.employeeId]);
      await w.agents.manager.put(`/api/tickets/setup/desks/${w.desk}/types/${personal.id}`).send({ ...TYPE, nameAr: personal.nameAr, nameEn: personal.nameEn, isPersonal: true, handlerUserIds: [next.id] }).expect(200);
      const nextAgent = await t.factories.signIn(next);
      await nextAgent.get(`/api/tickets/${ticket.id}`).expect(404);
      expect((await nextAgent.get('/api/tickets?tab=inbox').expect(200)).body.total).toBe(0);
      await w.agents.assignee.get(`/api/tickets/${ticket.id}`).expect(200); // the stored assignee still has it
    });

    it('lists as unavailable a personal type whose only handler no longer belongs to the unit', async () => {
      const w = await world();
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: true }).expect(200);
      const personal = (await addType(w.agents.manager, w.desk, { isPersonal: true, handlerUserIds: [w.assignee.id] }).expect(201)).body as { id: string };
      await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [w.org.unitOther.id, w.assignee.employeeId]); // moved out of the desk's branch
      const catalog = (await w.agents.sender.get('/api/tickets/catalog').expect(200)).body as TicketCatalogDto;
      const entry = catalog.desks[0]?.types.find((x) => x.id === personal.id);
      expect(entry).toMatchObject({ available: false, handlers: [] });
    });
  });
  describe('Exporting the ticket list: each ticket\'s text rides with the rows only when asked, and only for the export key (FR-184)', () => {
    const EXPORT = [{ key: CorePermission.TicketsExport, scope: 'all' as const }];

    it('sends no text with the rows by default, and the text of each ticket when `withDetails` is true for who holds the export key', async () => {
      const w = await world();
      const exporter = await t.factories.signIn(await t.factories.user({ unit: w.org.unitB, grants: EXPORT }));
      const ticket = (await send(exporter, await openDesk(w), { details: 'الطابعة في الطابق الثاني تطبع صفحات فارغة' }).expect(201)).body as TicketDto;
      const plain = (await exporter.get('/api/tickets').expect(200)).body.items;
      expect(plain).toHaveLength(1);
      expect(plain[0]).not.toHaveProperty('details');
      const detailed = (await exporter.get('/api/tickets?withDetails=true').expect(200)).body.items;
      expect(detailed[0]).toMatchObject({ id: ticket.id, details: 'الطابعة في الطابق الثاني تطبع صفحات فارغة' });
      const off = (await exporter.get('/api/tickets?withDetails=false').expect(200)).body.items;
      expect(off[0]).not.toHaveProperty('details');
    });

    it('refuses the text (403) to who sees the list but lacks the export key, and a value that is not true or false (400)', async () => {
      const w = await world();
      await sendOne(w, await openDesk(w));
      await w.agents.sender.get('/api/tickets?withDetails=true').expect(403);
      await w.agents.sender.get('/api/tickets').expect(200); // the plain list is untouched
      await w.agents.sender.get('/api/tickets?withDetails=maybe').expect(400);
    });

    it('does not widen who sees what: a stranger with the key gets nothing', async () => {
      const w = await world();
      await sendOne(w, await openDesk(w));
      const stranger = await t.factories.signIn(await t.factories.user({ unit: w.org.unitC, grants: EXPORT }));
      expect((await stranger.get('/api/tickets?withDetails=true').expect(200)).body.items).toHaveLength(0);
    });
  });

  describe('Deleting only the tickets I sent (FR-185)', () => {
    const OWN = [{ key: CorePermission.TicketsView, scope: 'own' as const }, { key: CorePermission.TicketsCreate, scope: 'all' as const }, { key: CorePermission.TicketsReply, scope: 'own' as const }, { key: CorePermission.TicketsDelete, scope: 'own' as const }];

    it('lets the holder of «delete» at «own» hide a ticket they sent, and the page offers it', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const me = await t.factories.user({ unit: w.org.unitB, grants: OWN });
      const mine = await t.factories.signIn(me);
      const ticket = (await send(mine, typeId).expect(201)).body as TicketDto;
      expect((await mine.get(`/api/tickets/${ticket.id}`).expect(200)).body.abilities.delete).toBe(true);
      await mine.delete(`/api/tickets/${ticket.id}`).expect(204);
      await mine.get(`/api/tickets/${ticket.id}`).expect(404);
      const rows = (await t.db.query('SELECT deleted_at FROM tickets WHERE id = $1', [ticket.id])) as { deleted_at: Date | null }[];
      expect(rows[0]?.deleted_at).not.toBeNull();
    });

    it('does not let them delete a ticket someone else sent, even one they handle (403) or cannot see (404)', async () => {
      const w = await world();
      await setupDesk(w.agents.manager, w.desk).expect(200);
      const handler = await t.factories.user({ unit: w.org.unitA, grants: OWN });
      await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [w.org.department, handler.employeeId]);
      const typeId = (await addType(w.agents.manager, w.desk, { handlerUserIds: [handler.id] }).expect(201)).body.id as string;
      const ticket = await sendOne(w, typeId);
      const handlerAgent = await t.factories.signIn(handler);
      expect((await handlerAgent.get(`/api/tickets/${ticket.id}`).expect(200)).body.abilities.delete).toBe(false);
      await handlerAgent.delete(`/api/tickets/${ticket.id}`).expect(403);
      const stranger = await t.factories.signIn(await t.factories.user({ unit: w.org.unitC, grants: OWN }));
      await stranger.delete(`/api/tickets/${ticket.id}`).expect(404);
      await w.agents.sender.get(`/api/tickets/${ticket.id}`).expect(200); // still there
    });

    it('marks on the list rows which tickets the viewer may delete, so the row can offer the trash icon', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const me = await t.factories.user({ unit: w.org.unitB, grants: OWN });
      const mine = await t.factories.signIn(me);
      const own = (await send(mine, typeId).expect(201)).body as TicketDto;
      const rows = (await mine.get('/api/tickets').expect(200)).body.items as { id: string; canDelete: boolean }[];
      expect(rows.find((r) => r.id === own.id)?.canDelete).toBe(true);
      const other = await sendOne(w, typeId);
      const senderRows = (await w.agents.sender.get('/api/tickets').expect(200)).body.items as { id: string; canDelete: boolean }[];
      expect(senderRows.find((r) => r.id === other.id)?.canDelete).toBe(false); // no key
    });

    it('does not offer «delete» on their own ticket without the key', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const ticket = await sendOne(w, typeId);
      expect((await w.agents.sender.get(`/api/tickets/${ticket.id}`).expect(200)).body.abilities.delete).toBe(false);
      await w.agents.sender.delete(`/api/tickets/${ticket.id}`).expect(403);
    });
  });
  describe('Replying and confirming the closing in one step (FR-186)', () => {
    async function waiting(w: Awaited<ReturnType<typeof world>>) {
      const ticket = await sendOne(w, await openDesk(w));
      await w.agents.assignee.post(`/api/tickets/${ticket.id}/request-close`).send({}).expect(200);
      return ticket;
    }
    const reply = (agent: TestAgent, id: string, extra: Record<string, unknown> = {}) => agent.post(`/api/tickets/${id}/replies`).send({ body: 'أؤكد الإغلاق مع شكري', fileIds: [], ...extra });

    it('closes the ticket with the sender\'s reply: the reply is in the history, the status is closed «confirmed», the auto-closing job is cancelled', async () => {
      const w = await world();
      const ticket = await waiting(w);
      const res = (await reply(w.agents.sender, ticket.id, { confirmClose: true }).expect(201)).body as TicketDto;
      expect(res).toMatchObject({ status: 'closed', closeReason: 'confirmed' });
      expect(res.events.map((e) => e.type)).toEqual(expect.arrayContaining(['reply', 'confirmed']));
      expect(res.events.find((e) => e.type === 'reply')?.body).toBe('أؤكد الإغلاق مع شكري');
    });

    it('keeps today\'s behaviour without the flag: the sender\'s reply returns the ticket to «open»', async () => {
      const w = await world();
      const ticket = await waiting(w);
      expect((await reply(w.agents.sender, ticket.id).expect(201)).body).toMatchObject({ status: 'open', closeReason: null });
    });

    it('lets a sender who also manages the receiving department send the reply and confirm (the owner\'s case: «this action cannot be done in the ticket\'s current state»)', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const ticket = (await send(w.agents.manager, typeId).expect(201)).body as TicketDto;
      await w.agents.assignee.post(`/api/tickets/${ticket.id}/request-close`).send({}).expect(200);
      expect((await w.agents.manager.get(`/api/tickets/${ticket.id}`).expect(200)).body.relations).toEqual(expect.arrayContaining(['sender', 'manager']));
      const res = (await reply(w.agents.manager, ticket.id, { confirmClose: true }).expect(201)).body as TicketDto;
      expect(res).toMatchObject({ status: 'closed', closeReason: 'confirmed' });
    });

    it('saves the reply and the closing together: when the closing fails nothing is kept, so a resend cannot post the reply twice', async () => {
      const w = await world();
      const ticket = await waiting(w);
      const lifecycle = t.app.get(TicketLifecycleService);
      const spy = vi.spyOn(lifecycle, 'confirmWithin').mockRejectedValueOnce(new Error('boom'));
      await reply(w.agents.sender, ticket.id, { confirmClose: true, body: 'رد واحد فقط' }).expect(500);
      spy.mockRestore();
      const after = (await w.agents.sender.get(`/api/tickets/${ticket.id}`).expect(200)).body as TicketDto;
      expect(after.status).toBe('close_requested');
      expect(after.events.filter((e) => e.body === 'رد واحد فقط')).toHaveLength(0);
      const retry = (await reply(w.agents.sender, ticket.id, { confirmClose: true, body: 'رد واحد فقط' }).expect(201)).body as TicketDto;
      expect(retry.events.filter((e) => e.type === 'reply' && e.body === 'رد واحد فقط')).toHaveLength(1);
      expect(retry.status).toBe('closed');
    });

    it('treats the reply of a sender who also manages the desk as the sender\'s: the ticket returns to «open», the unit side is told, and the closing is not left to run out', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const ticket = (await send(w.agents.manager, typeId).expect(201)).body as TicketDto;
      await w.agents.assignee.post(`/api/tickets/${ticket.id}/request-close`).send({}).expect(200);
      const res = (await reply(w.agents.manager, ticket.id).expect(201)).body as TicketDto;
      expect(res).toMatchObject({ status: 'open', closeReason: null });
      const told = await t.db.query(`SELECT 1 FROM notifications WHERE user_id = $1 AND link = $2`, [w.assignee.id, `/tickets/${ticket.id}`]);
      expect(told.length).toBeGreaterThan(0); // the handler hears of the reply
    });

    it('keeps what the reply writes when it also confirms: a handler of the type who sends the ticket and answers takes it as theirs', async () => {
      const w = await world();
      await setupDesk(w.agents.manager, w.desk).expect(200);
      const second = await t.factories.user({ unit: w.org.unitA });
      await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [w.org.department, second.employeeId]);
      const typeId = (await addType(w.agents.manager, w.desk, { handlerUserIds: [w.assignee.id, second.id] }).expect(201)).body.id as string;
      const secondAgent = await t.factories.signIn(second);
      const ticket = (await send(secondAgent, typeId).expect(201)).body as TicketDto;
      await t.db.query('UPDATE tickets SET status = $1, close_requested_at = now(), assignee_user_id = NULL WHERE id = $2', ['close_requested', ticket.id]);
      const res = (await reply(secondAgent, ticket.id, { confirmClose: true }).expect(201)).body as TicketDto;
      expect(res.status).toBe('closed');
      const [row] = await t.db.query('SELECT assignee_user_id FROM tickets WHERE id = $1', [ticket.id]);
      expect(row.assignee_user_id).toBe(second.id);
    });

    it('refuses the flag when the ticket does not wait for the sender (open ticket; the unit side) and to someone without the confirm key (403)', async () => {
      const w = await world();
      const open = await sendOne(w, await openDesk(w));
      await reply(w.agents.sender, open.id, { confirmClose: true }).expect(422);
      expect((await w.agents.sender.get(`/api/tickets/${open.id}`).expect(200)).body.status).toBe('open');
      await w.agents.assignee.post(`/api/tickets/${open.id}/request-close`).send({}).expect(200);
      await reply(w.agents.assignee, open.id, { confirmClose: true }).expect(422);
      expect((await w.agents.sender.get(`/api/tickets/${open.id}`).expect(200)).body.status).toBe('close_requested');
      const noKey = await t.factories.user({ unit: w.org.unitB, without: [CorePermission.TicketsConfirmClose] });
      const mine = await t.factories.signIn(noKey);
      const ticket = (await send(mine, await openDesk(w)).expect(201)).body as TicketDto;
      await w.agents.assignee.post(`/api/tickets/${ticket.id}/request-close`).send({}).expect(200);
      await reply(mine, ticket.id, { confirmClose: true }).expect(403);
      expect((await mine.get(`/api/tickets/${ticket.id}`).expect(200)).body.status).toBe('close_requested');
    });
  });

  describe('Order by date (FR-210)', () => {
    it('orders by when the ticket was sent, oldest or newest first, and keeps the last activity as the default', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const first = await sendOne(w, typeId, { title: 'الأولى' });
      const second = await sendOne(w, typeId, { title: 'الثانية' });
      const third = await sendOne(w, typeId, { title: 'الثالثة' });
      await w.agents.sender.post(`/api/tickets/${first.id}/replies`).send({ body: 'إضافة' }).expect(201); // the first one is now the latest by activity
      const ids = async (q: string) => ((await w.agents.sender.get(`/api/tickets?tab=mine${q}`).expect(200)).body.items as { id: string }[]).map((i) => i.id);
      expect(await ids('')).toEqual([first.id, third.id, second.id]);
      expect(await ids('&sort=created&dir=desc')).toEqual([third.id, second.id, first.id]);
      expect(await ids('&sort=created&dir=asc')).toEqual([first.id, second.id, third.id]);
      expect(await ids('&sort=activity&dir=asc')).toEqual([second.id, third.id, first.id]);
      expect(await ids('&groupBy=status&sort=created&dir=asc')).toEqual([first.id, second.id, third.id]);
      await w.agents.sender.get('/api/tickets?sort=title').expect(400);
      await w.agents.sender.get('/api/tickets?sort=created&dir=sideways').expect(400);
    });
  });
  describe('Archiving closed tickets, for each person (FR-233)', () => {
    const ids = async (agent: TestAgent, q = '') => ((await agent.get(`/api/tickets?tab=mine${q}`).expect(200)).body.items as { id: string }[]).map((i) => i.id);
    const closed = async (w: Awaited<ReturnType<typeof world>>, typeId: string, overrides: Record<string, unknown> = {}): Promise<TicketDto> => {
      const ticket = await sendOne(w, typeId, overrides);
      await w.agents.manager.post(`/api/tickets/${ticket.id}/close-without-execution`).send({}).expect(200);
      return ticket;
    };

    it('archives a closed ticket for the person only: the sender no longer lists it, the unit still does, and the archive lists it (FR-233)', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const ticket = await closed(w, typeId);
      await w.agents.sender.post(`/api/tickets/${ticket.id}/archive`).expect(204);
      expect(await ids(w.agents.sender)).not.toContain(ticket.id);
      expect(await ids(w.agents.sender, '&archived=true')).toEqual([ticket.id]);
      expect(((await w.agents.manager.get('/api/tickets?tab=inbox').expect(200)).body.items as { id: string }[]).map((i) => i.id)).toContain(ticket.id);
      expect(((await w.agents.sender.get(`/api/tickets/${ticket.id}`).expect(200)).body as TicketDto).archived).toBe(true);
      expect(((await w.agents.manager.get(`/api/tickets/${ticket.id}`).expect(200)).body as TicketDto).archived).toBe(false);
      expect((await w.agents.sender.get('/api/tickets?tab=mine&archived=true').expect(200)).body.total).toBe(1);
    });

    it('refuses an open ticket (422), a ticket out of reach (404) and a person without the key (403) (FR-233)', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const open = await sendOne(w, typeId);
      expect((await w.agents.sender.post(`/api/tickets/${open.id}/archive`).expect(422)).body.code).toBe('TICKET_NOT_CLOSED');
      const done = await closed(w, typeId);
      await w.agents.stranger.post(`/api/tickets/${done.id}/archive`).expect(404);
      await w.agents.stranger.post(`/api/tickets/${done.id}/restore`).expect(404);
      const plain = await t.factories.user({ unit: w.org.unitB, without: ['tickets.archive', 'tickets.restore'] });
      const plainAgent = await t.factories.signIn(plain);
      await plainAgent.post(`/api/tickets/${done.id}/archive`).expect(403);
      await plainAgent.post(`/api/tickets/${done.id}/restore`).expect(403);
      await plainAgent.post('/api/tickets/archive-closed').send({}).expect(403);
      await plainAgent.get('/api/tickets?tab=mine&archived=true').expect(403);
    });

    it('archives every closed ticket the tab and the filters show, only for the person, and says how many (FR-233)', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const a = await closed(w, typeId);
      const b = await closed(w, typeId, { title: 'تذكرة أخرى' });
      const open = await sendOne(w, typeId, { title: 'مفتوحة' });
      const some = await w.agents.sender.post('/api/tickets/archive-closed').send({ tab: 'mine', search: 'أخرى' }).expect(200);
      expect(some.body).toEqual({ archived: 1 });
      expect(await ids(w.agents.sender, '&archived=true')).toEqual([b.id]);
      expect((await w.agents.sender.post('/api/tickets/archive-closed').send({ tab: 'mine' }).expect(200)).body).toEqual({ archived: 1 });
      expect((await w.agents.sender.post('/api/tickets/archive-closed').send({ tab: 'mine' }).expect(200)).body).toEqual({ archived: 0 });
      expect(await ids(w.agents.sender)).toEqual([open.id]);
      expect((await ids(w.agents.sender, '&archived=true')).sort()).toEqual([a.id, b.id].sort());
      expect(await ids(w.agents.manager, '&archived=true')).toEqual([]);
      await w.agents.sender.post('/api/tickets/archive-closed').send({ tab: 'mine', status: 'open' }).expect(400);
    });

    it('restores a ticket for the person only, and archives it again by itself after the platform days from the restore (FR-233)', async () => {
      const w = await world();
      const ticket = await closed(w, await openDesk(w));
      await w.agents.sender.post(`/api/tickets/${ticket.id}/archive`).expect(204);
      await w.agents.sender.post(`/api/tickets/${ticket.id}/restore`).expect(204);
      expect(await ids(w.agents.sender)).toEqual([ticket.id]);
      expect(await ids(w.agents.sender, '&archived=true')).toEqual([]);
      await t.db.query(`UPDATE ticket_archives SET restored_at = now() - interval '31 days' WHERE ticket_id = $1`, [ticket.id]);
      expect(await ids(w.agents.sender)).toEqual([]);
      expect(await ids(w.agents.sender, '&archived=true')).toEqual([ticket.id]);
      await w.agents.sender.post(`/api/tickets/${ticket.id}/archive`).expect(204); // archiving again after a restore
      await w.agents.sender.post(`/api/tickets/${ticket.id}/restore`).expect(204);
      expect(await ids(w.agents.sender)).toEqual([ticket.id]);
    });

    it('takes a closed ticket out of everyone\'s lists after the platform days, and the setting changes it (FR-233)', async () => {
      const w = await world();
      const typeId = await openDesk(w, {}, { reopenWindowDays: 3 });
      const old = await closed(w, typeId);
      const recent = await closed(w, typeId, { title: 'قريبة' });
      await t.db.query(`UPDATE tickets SET closed_at = now() - interval '31 days' WHERE id = $1`, [old.id]);
      await t.db.query(`UPDATE tickets SET closed_at = now() - interval '29 days' WHERE id = $1`, [recent.id]);
      expect(await ids(w.agents.sender)).toEqual([recent.id]);
      expect(await ids(w.agents.sender, '&archived=true')).toEqual([old.id]);
      expect(((await w.agents.manager.get('/api/tickets?tab=inbox').expect(200)).body.items as { id: string }[]).map((i) => i.id)).toEqual([recent.id]); // the unit too
      const admin = await t.factories.user({ grants: [{ key: CorePermission.TicketsSettingsEdit, scope: 'all' }] });
      const adminAgent = await t.factories.signIn(admin);
      expect((await adminAgent.put('/api/tickets/setup/archive').send({ archiveAfterDays: 60 }).expect(200)).body.archiveAfterDays).toBe(60);
      expect((await ids(w.agents.sender)).sort()).toEqual([old.id, recent.id].sort());
      await w.agents.sender.post(`/api/tickets/${old.id}/archive`).expect(204); // a mark of the person's own beats the number
      expect(await ids(w.agents.sender)).toEqual([recent.id]);
    });

    it('brings a reopened ticket back to everyone\'s lists, with every mark dropped (FR-233)', async () => {
      const w = await world();
      const ticket = await closed(w, await openDesk(w));
      await w.agents.sender.post(`/api/tickets/${ticket.id}/archive`).expect(204);
      await w.agents.sender.post(`/api/tickets/${ticket.id}/reopen`).send({}).expect(200);
      expect(await ids(w.agents.sender)).toEqual([ticket.id]);
      expect((await t.db.query('SELECT count(*)::int AS n FROM ticket_archives WHERE ticket_id = $1', [ticket.id]))[0]?.n).toBe(0);
      expect(((await w.agents.sender.get(`/api/tickets/${ticket.id}`).expect(200)).body as TicketDto).archived).toBe(false);
    });

    it('keeps the number of days in the settings: only whoever holds the key, within the range, and never below the longest reopen window (FR-233)', async () => {
      const w = await world();
      await openDesk(w, {}, { reopenWindowDays: 14 });
      const admin = await t.factories.user({ grants: [{ key: CorePermission.TicketsSettingsEdit, scope: 'all' }] });
      const agent = await t.factories.signIn(admin);
      const first = (await agent.get('/api/tickets/setup/archive').expect(200)).body as { archiveAfterDays: number; minDays: number };
      expect(first).toMatchObject({ archiveAfterDays: 30 });
      expect(first.minDays).toBeGreaterThanOrEqual(14);
      expect((await agent.put('/api/tickets/setup/archive').send({ archiveAfterDays: first.minDays - 1 }).expect(422)).body.code).toBe('ARCHIVE_DAYS_TOO_LOW');
      for (const bad of [0, 366, 1.5, 'x']) await agent.put('/api/tickets/setup/archive').send({ archiveAfterDays: bad }).expect(400);
      await agent.put('/api/tickets/setup/archive').send({ archiveAfterDays: 90, extra: 1 }).expect(400);
      expect((await agent.put('/api/tickets/setup/archive').send({ archiveAfterDays: 90 }).expect(200)).body).toMatchObject({ archiveAfterDays: 90 });
      await vi.waitFor(async () => expect((await t.db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action = 'ticket.archive_settings_updated'`))[0]?.n).toBe(1));
      await w.agents.sender.get('/api/tickets/setup/archive').expect(403);
      await w.agents.sender.put('/api/tickets/setup/archive').send({ archiveAfterDays: 90 }).expect(403);
    });
  });
  describe('Archiving several tickets, and how far the archive keys reach (FR-244, FR-245)', () => {
    const closedOf = async (w: Awaited<ReturnType<typeof world>>, typeId: string, title: string): Promise<TicketDto> => {
      const ticket = await sendOne(w, typeId, { title });
      await w.agents.manager.post(`/api/tickets/${ticket.id}/close-without-execution`).send({}).expect(200);
      return ticket;
    };
    const rows = async (agent: TestAgent, q: string) => (await agent.get(`/api/tickets?${q}`).expect(200)).body.items as { id: string; canArchive?: boolean }[];
    /** Somebody sitting above the sender's unit, who sees the sender's tickets in the team tab; `grants` set what their archive keys reach. */
    async function leader(w: Awaited<ReturnType<typeof world>>, grants: { key: string; scope: 'own' | 'subtree' | 'all' }[]) {
      const user = await t.factories.user({ unit: w.org.unitC, without: ['tickets.archive', 'tickets.restore'], grants: [{ key: CorePermission.TicketsView, scope: 'subtree' }, ...grants] });
      await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [w.org.sectionAB, user.employeeId]);
      return t.factories.signIn(user);
    }

    it('archives only the ticked tickets, only the closed ones among them, and says how many (FR-244)', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const [a, b, c] = [await closedOf(w, typeId, 'أ'), await closedOf(w, typeId, 'ب'), await closedOf(w, typeId, 'ج')];
      const open = await sendOne(w, typeId, { title: 'مفتوحة' });
      const done = await w.agents.sender.post('/api/tickets/archive-closed').send({ tab: 'mine', ids: [a.id, b.id, open.id] }).expect(200);
      expect(done.body).toEqual({ archived: 2 });
      expect((await rows(w.agents.sender, 'tab=mine')).map((r) => r.id).sort()).toEqual([c.id, open.id].sort());
      expect((await rows(w.agents.sender, 'tab=mine&archived=true')).map((r) => r.id).sort()).toEqual([a.id, b.id].sort());
      expect((await w.agents.sender.post('/api/tickets/archive-closed').send({ tab: 'mine', ids: [a.id, b.id] }).expect(200)).body).toEqual({ archived: 0 }); // already archived
      expect((await w.agents.stranger.post('/api/tickets/archive-closed').send({ tab: 'mine', ids: [c.id] }).expect(200)).body).toEqual({ archived: 0 }); // not theirs: nothing, and nothing revealed
      expect((await rows(w.agents.sender, 'tab=mine')).map((r) => r.id)).toContain(c.id);
    });

    it('refuses an empty list, too many tickets and something that is not an id (400) (FR-244)', async () => {
      const w = await world();
      for (const ids of [[], Array.from({ length: 101 }, () => '00000000-0000-4000-8000-000000000000'), ['x']]) await w.agents.sender.post('/api/tickets/archive-closed').send({ tab: 'mine', ids }).expect(400);
    });

    it('lets an employee archive their own tickets and nobody else\'s, and marks which rows may be archived (FR-245)', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const mine = await closedOf(w, typeId, 'تذكرتي');
      const open = await sendOne(w, typeId, { title: 'مفتوحة' });
      const listed = await rows(w.agents.sender, 'tab=mine');
      expect(listed.find((r) => r.id === mine.id)?.canArchive).toBe(true);
      expect(listed.find((r) => r.id === open.id)?.canArchive).toBe(false); // open: nothing to archive
      expect(((await w.agents.sender.get(`/api/tickets/${mine.id}`).expect(200)).body as TicketDto).canArchive).toBe(true);
      const watcher = await leader(w, [{ key: CorePermission.TicketsArchive, scope: 'own' }, { key: CorePermission.TicketsArchiveView, scope: 'all' }, { key: CorePermission.TicketsRestore, scope: 'own' }]);
      expect((await rows(watcher, 'tab=team')).map((r) => r.id)).toContain(mine.id); // they see it ...
      expect((await rows(watcher, 'tab=team')).find((r) => r.id === mine.id)?.canArchive).toBe(false); // ... but it is not theirs to archive
      await watcher.post(`/api/tickets/${mine.id}/archive`).expect(403);
      expect((await watcher.post('/api/tickets/archive-closed').send({ tab: 'team' }).expect(200)).body).toEqual({ archived: 0 });
    });

    it('lets a unit head archive and restore the tickets of the people in their unit and below, for themselves only (FR-245)', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const theirs = await closedOf(w, typeId, 'لموظف في وحدتي');
      const head = await leader(w, [{ key: CorePermission.TicketsArchive, scope: 'subtree' }, { key: CorePermission.TicketsArchiveView, scope: 'all' }, { key: CorePermission.TicketsRestore, scope: 'subtree' }]);
      expect((await rows(head, 'tab=team')).find((r) => r.id === theirs.id)?.canArchive).toBe(true);
      expect((await head.post('/api/tickets/archive-closed').send({ tab: 'team' }).expect(200)).body).toEqual({ archived: 1 });
      expect((await rows(head, 'tab=team')).map((r) => r.id)).not.toContain(theirs.id);
      expect((await rows(w.agents.sender, 'tab=mine')).map((r) => r.id)).toContain(theirs.id); // the sender's list did not change
      expect((await rows(head, 'tab=team&archived=true')).find((r) => r.id === theirs.id)?.canArchive).toBe(true);
      await head.post(`/api/tickets/${theirs.id}/restore`).expect(204);
      expect((await rows(head, 'tab=team')).map((r) => r.id)).toContain(theirs.id);
    });

    it('refuses to restore a ticket outside the restore key\'s reach, and lets only the platform administrator reach the whole company (FR-245)', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const theirs = await closedOf(w, typeId, 'خارج نطاقي');
      const head = await leader(w, [{ key: CorePermission.TicketsArchive, scope: 'subtree' }, { key: CorePermission.TicketsArchiveView, scope: 'all' }, { key: CorePermission.TicketsRestore, scope: 'own' }]);
      await head.post(`/api/tickets/${theirs.id}/archive`).expect(204);
      await head.post(`/api/tickets/${theirs.id}/restore`).expect(403); // archive reaches it, restore does not
      const admin = await t.factories.user({ unit: w.org.unitC, without: ['tickets.archive', 'tickets.restore'], grants: [{ key: CorePermission.TicketsView, scope: 'all' }, { key: CorePermission.TicketsArchive, scope: 'all' }, { key: CorePermission.TicketsArchiveView, scope: 'all' }, { key: CorePermission.TicketsRestore, scope: 'all' }] });
      const agent = await t.factories.signIn(admin);
      expect((await rows(agent, 'tab=team')).find((r) => r.id === theirs.id)?.canArchive).toBe(true);
      await agent.post(`/api/tickets/${theirs.id}/archive`).expect(204);
    });
  });

  describe('Custom fields, the requester and the urgency reason (FR-295, FR-296, FR-297)', () => {
    const FIELD = { labelAr: 'الجهاز', labelEn: 'Device', kind: 'choice', required: true, options: [{ id: 'pc', labelAr: 'حاسوب', labelEn: 'PC' }, { id: 'prn', labelAr: 'طابعة', labelEn: 'Printer' }] };
    const NOTE = { labelAr: 'الرقم', labelEn: 'Serial', kind: 'text', required: false, options: [] };

    async function typeOf(w: Awaited<ReturnType<typeof world>>, typeId: string) {
      const desk = (await w.agents.manager.get(`/api/tickets/setup/desks/${w.desk}`).expect(200)).body as TicketDeskDto;
      return desk.types.find((x) => x.id === typeId) as TicketDeskDto['types'][number];
    }

    it('FR-295 keeps the values, filters, searches and exports them, and refuses missing or wrong ones', async () => {
      const w = await world();
      const typeId = await openDesk(w, { fields: [FIELD, NOTE] });
      const [device, serial] = (await typeOf(w, typeId)).fields;
      for (const fieldValues of [[], [{ fieldId: device!.id, value: 'tv' }], [{ fieldId: device!.id, value: 'pc' }, { fieldId: serial!.id, value: 5 }]]) {
        expect((await send(w.agents.sender, typeId, { fieldValues }).expect(422)).body.code).toBe('TICKET_FIELD_INVALID');
      }
      const ticket = await sendOne(w, typeId, { fieldValues: [{ fieldId: device!.id, value: 'prn' }, { fieldId: serial!.id, value: 'SN-77' }] });
      expect(ticket.fieldValues).toMatchObject([{ labelEn: 'Device', value: 'prn', optionLabels: [{ ar: 'طابعة', en: 'Printer' }] }, { labelEn: 'Serial', value: 'SN-77' }]);
      const titles = async (query: string) => (await w.agents.sender.get(`/api/tickets?tab=mine&${query}`).expect(200)).body.items as { fieldsText?: { en: string } }[];
      expect(await titles(`typeId=${typeId}&field=${device!.id}:prn`)).toHaveLength(1);
      expect(await titles(`typeId=${typeId}&field=${device!.id}:pc`)).toHaveLength(0);
      expect(await titles('search=SN-77')).toHaveLength(1);
      expect(await titles('search=Printer')).toHaveLength(1);
      await w.agents.sender.get('/api/tickets?tab=mine&withDetails=true').expect(403);
      const exporter = await t.factories.signIn(await t.factories.user({ unit: w.org.unitB, grants: [{ key: CorePermission.TicketsExport, scope: 'all' }] }));
      await send(exporter, typeId, { fieldValues: [{ fieldId: device!.id, value: 'prn' }, { fieldId: serial!.id, value: 'SN-78' }] }).expect(201);
      expect((await exporter.get('/api/tickets?tab=mine&withDetails=true').expect(200)).body.items[0].fieldsText.en).toBe('Device: Printer | Serial: SN-78');
    });

    it('FR-295 keeps the value of a removed field on old tickets and drops an unused one', async () => {
      const w = await world();
      const typeId = await openDesk(w, { fields: [FIELD, NOTE] });
      const [device] = (await typeOf(w, typeId)).fields;
      const ticket = await sendOne(w, typeId, { fieldValues: [{ fieldId: device!.id, value: 'pc' }] });
      await w.agents.manager.put(`/api/tickets/setup/desks/${w.desk}/types/${typeId}`).send({ ...TYPE, handlerUserIds: [w.assignee.id], fields: [] }).expect(200);
      expect((await typeOf(w, typeId)).fields).toEqual([]);
      expect((await w.agents.sender.get(`/api/tickets/${ticket.id}`).expect(200)).body.fieldValues).toMatchObject([{ labelEn: 'Device', value: 'pc' }]);
      expect(await t.db.query('SELECT label_en FROM ticket_type_fields WHERE type_id = $1', [typeId])).toEqual([{ label_en: 'Device' }]);
    });

    it('FR-296 raises in the name of an own unit, whose manager acts like the sender, and refuses other names', async () => {
      const w = await world();
      const typeId = await openDesk(w, { requesterKinds: ['unit'] });
      const unitManager = await t.factories.user({ unit: w.org.unitB });
      await t.db.query('UPDATE org_nodes SET manager_id = $1 WHERE id = $2', [unitManager.employeeId, w.org.unitB.id]);
      const catalog = (await w.agents.sender.get('/api/tickets/catalog').expect(200)).body as TicketCatalogDto;
      expect(catalog.requesters.units[0]?.id).toBe(w.org.unitB.id);
      expect((await send(w.agents.sender, typeId, { requesterKind: 'person' }).expect(422)).body.code).toBe('TICKET_REQUESTER_INVALID');
      expect((await send(w.agents.sender, typeId, { requesterUnitId: w.org.unitC.id }).expect(422)).body.code).toBe('TICKET_REQUESTER_INVALID');
      const ticket = await sendOne(w, typeId);
      expect(ticket.requester.kind).toBe('unit');
      const leader = await t.factories.signIn(unitManager);
      expect((await leader.get(`/api/tickets/${ticket.id}`).expect(200)).body.relations).toContain('sender');
      expect((await leader.get('/api/tickets?tab=mine').expect(200)).body.items).toHaveLength(1);
      await w.agents.stranger.get(`/api/tickets/${ticket.id}`).expect(404);
    });

    it('FR-296 refuses a project the sender is not part of, and a personal type stays the person’s', async () => {
      const w = await world();
      const typeId = await openDesk(w, { requesterKinds: ['project'] });
      expect((await send(w.agents.sender, typeId, { requesterProjectId: '00000000-0000-4000-8000-000000000000' }).expect(422)).body.code).toBe('TICKET_REQUESTER_INVALID');
      expect((await send(w.agents.sender, typeId).expect(422)).body.code).toBe('TICKET_REQUESTER_INVALID');
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: true }).expect(200);
      const personal = (await addType(w.agents.manager, w.desk, { nameEn: 'Personal', nameAr: 'شخصي', isPersonal: true, handlerUserIds: [w.assignee.id], requesterKinds: ['unit'] }).expect(201)).body;
      expect(personal.requesterKinds).toEqual(['person']);
    });

    it('FR-297 needs a reason for an urgent ticket and keeps none for a normal one', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      await send(w.agents.sender, typeId, { priority: 1 }).expect(400);
      await send(w.agents.sender, typeId, { priority: 1, urgentReason: '   ' }).expect(400);
      expect((await sendOne(w, typeId, { priority: 1, urgentReason: 'العميل ينتظر' })).urgentReason).toBe('العميل ينتظر');
      expect((await sendOne(w, typeId, { priority: 0, urgentReason: 'x' })).urgentReason).toBeNull();
    });
  });

  describe('Tasks of a ticket (FR-298)', () => {
    const task = (assigneeUserId: string) => ({ title: 'فحص الطابعة', assigneeUserId, estimateMinutes: 60 });

    it('the assignee creates one for a colleague of the unit; it is that person’s task and the ticket adds up its hours', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const ticket = await sendOne(w, typeId);
      const colleague = await t.factories.user({ unit: w.org.unitA });
      await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [w.desk, colleague.employeeId]);
      expect((await w.agents.assignee.get(`/api/tickets/${ticket.id}`).expect(200)).body.abilities).toMatchObject({ viewTasks: true, createTask: true });
      const made = (await w.agents.assignee.post(`/api/tickets/${ticket.id}/tasks`).send(task(colleague.id)).expect(201)).body;
      expect(made).toMatchObject({ totalMinutes: 0, openCount: 1, items: [{ title: 'فحص الطابعة', assignee: { id: colleague.id }, estimateMinutes: 60 }] });
      expect(made.items[0]).toMatchObject({ createdAt: expect.any(String), createdBy: { id: w.assignee.id } });
      const agent = await t.factories.signIn(colleague);
      const mine = (await agent.get('/api/tasks?linkedTo=ticket').expect(200)).body.items;
      expect(mine).toMatchObject([{ source: 'ticket', link: { kind: 'ticket', id: ticket.id, title: ticket.title } }]);
      expect((await agent.get('/api/tasks?linkedTo=none').expect(200)).body.items).toEqual([]);
      const today = riyadhToday();
      expect((await agent.get(`/api/tasks/hours/calendar?from=${today}&to=${today}`).expect(200)).body.tasks).toMatchObject([{ link: { kind: 'ticket', id: ticket.id } }]); // the working hours week gathers it (FR-301)
      await agent.post(`/api/tasks/${mine[0].id}/time`).send({ minutes: 90 }).expect(200);
      expect((await w.agents.assignee.get(`/api/tickets/${ticket.id}/tasks`).expect(200)).body.totalMinutes).toBe(90);
      // A task from a ticket needs no approval, even one the person gives themselves while they have a manager (FR-298).
      await t.db.query('UPDATE employees SET manager_id = $1 WHERE id = $2', [colleague.employeeId, w.assignee.employeeId]);
      const own = (await w.agents.assignee.post(`/api/tickets/${ticket.id}/tasks`).send(task(w.assignee.id)).expect(201)).body;
      expect(own.items.map((x: { status: string }) => x.status)).not.toContain('pending_approval');
    });

    it('refuses the sender and a person outside, an assignee outside the unit, and a personal ticket', async () => {
      const w = await world();
      const typeId = await openDesk(w);
      const ticket = await sendOne(w, typeId);
      await w.agents.sender.get(`/api/tickets/${ticket.id}/tasks`).expect(403);
      await w.agents.sender.post(`/api/tickets/${ticket.id}/tasks`).send(task(w.assignee.id)).expect(403);
      await w.agents.stranger.get(`/api/tickets/${ticket.id}/tasks`).expect(404);
      await w.agents.stranger.post(`/api/tickets/${ticket.id}/tasks`).send(task(w.assignee.id)).expect(404);
      const outsider = await t.factories.user({ unit: w.org.unitOther }); // not under the ticket's department
      expect((await w.agents.assignee.post(`/api/tickets/${ticket.id}/tasks`).send(task(outsider.id)).expect(422)).body.code).toBe('TICKET_REASSIGN_TARGET');
      await setupDesk(w.agents.manager, w.desk, { acceptsPersonal: true }).expect(200);
      const personal = (await addType(w.agents.manager, w.desk, { nameEn: 'Private', nameAr: 'خاص', isPersonal: true, handlerUserIds: [w.assignee.id] }).expect(201)).body;
      const mine = await sendOne(w, personal.id);
      await w.agents.assignee.post(`/api/tickets/${mine.id}/tasks`).send(task(w.assignee.id)).expect(403);
    });
  });
});
