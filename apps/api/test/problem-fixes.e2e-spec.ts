import { CorePermission, type PermissionGrant, type ProblemFixRunDto, type ProblemFixSettingsDto, type ProblemFixTicketDto, type ProblemReportResultDto, type TicketDto } from '@arweqah-platform/shared';
import { describe, expect, it, vi } from 'vitest';
import { AppConfig } from '../src/config/app-config.service';
import { ActiveProviders } from '../src/core/integrations/application/services/active-providers.service';
import { OutboxRelay } from '../src/core/messaging/infrastructure/typeorm-outbox';
import { DataSource } from 'typeorm';
import { ProblemFixSettingsService } from '../src/modules/tickets/application/services/problem-fix-settings.service';
import { ProblemFixService } from '../src/modules/tickets/application/services/problem-fix.service';
import { ProblemFixRepository } from '../src/modules/tickets/domain/contracts/problem-fix.repository';
import { fixToken } from '../src/modules/tickets/domain/rules/problem-fix.rules';
import { ADMIN_MODE_GRANT, TICKET_DESK_ADMIN_GRANTS } from './factories/factories';
import { useTestApp } from './setup/test-app';

const DESK_SETTINGS = { receptionStatus: 'active', descriptionAr: 'نصيحة', descriptionEn: 'Tip', acceptsPersonal: false, defaultDueDays: 3, minLeadDays: 0, autoCloseDays: 4, reopenWindowDays: 7, staleAfterDays: 14 };
const TYPE = { nameAr: 'مشاكل المنصة', nameEn: 'Platform problems', descriptionAr: null, descriptionEn: null, dueDays: null, isPersonal: false, isActive: true };
const CONTEXT = { pageTitle: 'التذاكر', path: '/tickets', language: 'ar', theme: 'light', viewport: '1280x720', browser: 'Chrome 130 on Linux', appVersion: 'abc1234', failedRequests: [{ method: 'GET', path: '/api/tickets', status: 500 }], errors: ['TypeError: x is undefined'] };
const SECRET = 'callback-secret-for-the-tests-0123456789';
const GITHUB = { repository: 'Acme/platform', workflowFile: 'problem-fix.yml', token: 'ghp_test_token', callbackSecret: SECRET };
const keys = (list: string[], scope: PermissionGrant['scope'] = 'all'): PermissionGrant[] => list.map((key) => ({ key, scope }));
const OWNER_KEYS = keys([CorePermission.TicketsFixLive, CorePermission.TicketsFixWithClaude, CorePermission.TicketsFixWithClaudeView, CorePermission.TicketsFixWithClaudeStop, CorePermission.TicketsView, CorePermission.TicketsReply, CorePermission.TicketsRequestClose]);
const ADMIN_KEYS: PermissionGrant[] = [
  ADMIN_MODE_GRANT,
  ...keys([CorePermission.TicketsReportSettingsView, CorePermission.TicketsReportSettingsEdit, CorePermission.TicketsFixLive, CorePermission.TicketsFixSettingsEdit, CorePermission.IntegrationsGithubView, CorePermission.IntegrationsGithubEdit, CorePermission.IntegrationsGithubTest, CorePermission.IntegrationsGithubActivate]),
];
const FIX_SETTINGS: Omit<ProblemFixSettingsDto, 'ticketTypeIds'> = { enabled: true, mode: 'dev_only', maxRunsPerDay: 5, maxFiles: 15, maxLines: 400 };

describe('Solve with Claude (FR-235 … FR-243, FR-247, FR-248)', () => {
  const t = useTestApp();

  /** A desk with the problem-report type, a reporter, the owner (holds the fix keys), a person with no key, and an administrator of the settings. */
  async function world() {
    // The active provider is cached for a short time; the tables are emptied between tests, the cache is not.
    t.app.get(ActiveProviders).invalidate('github');
    const org = await t.factories.org();
    const manager = await t.factories.user({ unit: org.unitA, grants: TICKET_DESK_ADMIN_GRANTS });
    const handler = await t.factories.user({ unit: org.unitA });
    await t.db.query('UPDATE employees SET org_node_id = $1 WHERE id = $2', [org.department, handler.employeeId]);
    await t.db.query('UPDATE org_nodes SET manager_id = $1 WHERE id = $2', [manager.employeeId, org.department]);
    const boss = await t.factories.signIn(manager);
    await boss.put(`/api/tickets/setup/desks/${org.department}`).send(DESK_SETTINGS).expect(200);
    const typeId = (await boss.post(`/api/tickets/setup/desks/${org.department}/types`).send({ ...TYPE, handlerUserIds: [handler.id] }).expect(201)).body.id as string;
    const otherTypeId = (await boss.post(`/api/tickets/setup/desks/${org.department}/types`).send({ ...TYPE, nameAr: 'نوع آخر', nameEn: 'Other', handlerUserIds: [handler.id] }).expect(201)).body.id as string;
    const reporter = await t.factories.user({ unit: org.unitB, grants: keys([CorePermission.TicketsReportProblem, CorePermission.TicketsView]) });
    const ownerUser = await t.factories.user({ unit: org.unitA, grants: OWNER_KEYS });
    const w = {
      typeId,
      otherTypeId,
      reporter: await t.factories.signIn(reporter),
      owner: await t.factories.signIn(ownerUser),
      ownerUser,
      /** Holds the keys to start a fix but not `tickets.fix_live`. */
      fixer: await t.factories.signIn(await t.factories.user({ unit: org.unitA, grants: OWNER_KEYS.filter((g) => g.key !== CorePermission.TicketsFixLive) })),
      /** May edit the fix settings but does not hold `tickets.fix_live`. */
      limitedAdmin: await t.factories.signInAdminMode(await t.factories.user({ grants: ADMIN_KEYS.filter((g) => g.key !== CorePermission.TicketsFixLive) })),
      outsider: await t.factories.signIn(await t.factories.user({ unit: org.unitC, grants: keys([CorePermission.TicketsView], 'own') })),
      deputy: await t.factories.signIn(await t.factories.user({ unit: org.unitA, grants: keys([CorePermission.TicketsFixWithClaudeView, CorePermission.TicketsView]) })),
      admin: await t.factories.signInAdminMode(await t.factories.user({ grants: ADMIN_KEYS })),
    };
    await w.admin.put('/api/problem-report-settings').send({ enabled: true, ticketTypeId: typeId, analyzeWithAi: false, sendImageToAi: false, maxPerHour: 10 }).expect(200);
    return w;
  }
  type World = Awaited<ReturnType<typeof world>>;

  const connectGithub = async (w: World, token = GITHUB.token) => {
    const values = { ...GITHUB, token };
    await w.admin.put('/api/integrations/github/github').send({ values }).expect(200);
    await w.admin.post('/api/integrations/github/github/test').send({ values }).expect(200);
    await w.admin.post('/api/integrations/github/github/activate').expect(200);
  };
  /** Switches the fix on for the problem-report type (and what `over` changes). */
  const turnOn = (w: World, over: Partial<ProblemFixSettingsDto> = {}) => w.admin.put('/api/problem-fix-settings').send({ ...FIX_SETTINGS, ticketTypeIds: [w.typeId], ...over });
  const newReport = async (w: World) => (await w.reporter.post('/api/problem-reports').send({ note: 'القائمة فارغة', context: CONTEXT }).expect(201)).body as ProblemReportResultDto;
  /** Everything on: GitHub connected, the fixing switched on, and one report to solve. */
  async function ready(over: Partial<ProblemFixSettingsDto> = {}) {
    const w = await world();
    await connectGithub(w);
    await turnOn(w, over).expect(200);
    return { w, report: await newReport(w) };
  }
  const start = (w: World, ticketId: string) => w.owner.post(`/api/tickets/${ticketId}/claude-fix`);
  const state = async (w: World, ticketId: string) => (await w.owner.get(`/api/tickets/${ticketId}/claude-fix`).expect(200)).body as ProblemFixTicketDto;
  const callMachine = (w: World, method: 'get' | 'post', path: string, token?: string) => {
    const req = w.owner[method](`/api/problem-fixes/${path}`);
    return token ? req.set('x-problem-fix-token', token) : req;
  };
  /** The workflow's side: the platform asked GitHub to start it, and the run reached «dispatched». */
  async function started(w: World, ticketId: string) {
    const run = (await start(w, ticketId).expect(201)).body as ProblemFixRunDto;
    await t.app.get(OutboxRelay).flush();
    await vi.waitFor(async () => expect((await state(w, ticketId)).active?.status).toBe('dispatched'));
    return run;
  }
  const result = (w: World, run: ProblemFixRunDto, body: Record<string, unknown>, token = fixToken(SECRET, run.id)) => callMachine(w, 'post', `${run.id}/result`, token).send(body);
  const progress = (w: World, run: ProblemFixRunDto, body: Record<string, unknown>, token = fixToken(SECRET, run.id)) => callMachine(w, 'post', `${run.id}/progress`, token).send(body);
  const ticketOf = async (w: World, id: string) => (await w.owner.get(`/api/tickets/${id}`).expect(200)).body as TicketDto;

  describe('who may start it, and when (FR-235, FR-241)', () => {
    it('gives none of the four keys to any role the system makes', async () => {
      const rows = await t.db.query(`SELECT 1 FROM role_permissions WHERE permission_key LIKE 'tickets.fix_%'`);
      expect(rows).toHaveLength(0);
    });

    /** This server may merge into main (production): without it a saved «dev and live» runs as «dev only». */
    const allowLive = () => vi.spyOn(ProblemFixSettingsService.prototype, 'liveAllowed', 'get').mockReturnValue(true);

    it('refuses a run in «dev and live» mode to someone without tickets.fix_live (403), and lets them run dry or dev only (FR-249)', async () => {
      const live = allowLive();
      const { w, report } = await ready({ mode: 'dev_and_live' });
      const refused = await w.fixer.post(`/api/tickets/${report.ticketId}/claude-fix`).expect(403);
      expect(refused.body.code).toBe('PROBLEM_FIX_LIVE_FORBIDDEN');
      expect((await state(w, report.ticketId)).runs).toHaveLength(0); // nothing was recorded
      await start(w, report.ticketId).expect(201); // the owner holds the key
      for (const mode of ['dry_run', 'dev_only'] as const) {
        const other = await ready({ mode });
        await other.w.fixer.post(`/api/tickets/${other.report.ticketId}/claude-fix`).expect(201);
      }
      live.mockRestore();
    });

    it('checks the key against the mode the run really gets: a saved «dev and live» on a server that may not merge runs as «dev only» for a holder of the start key alone (FR-249)', async () => {
      const { w, report } = await ready({ mode: 'dev_and_live' }); // PROBLEM_FIX_LIVE_ALLOWED is off here
      const run = (await w.fixer.post(`/api/tickets/${report.ticketId}/claude-fix`).expect(201)).body as ProblemFixRunDto;
      expect(run.mode).toBe('dev_only');
    });

    it('saves the settings under a lock on their row: «dev and live» without the key is refused by the repository itself, and a save waits for the one in flight (FR-249)', async () => {
      const w = await world();
      const repo = t.app.get(ProblemFixRepository);
      const values = { ...FIX_SETTINGS, ticketTypeIds: [w.typeId], mode: 'dev_and_live' as const };
      await expect(repo.saveSettings(values, w.ownerUser.id, false)).rejects.toMatchObject({ code: 'PROBLEM_FIX_LIVE_FORBIDDEN' });
      await repo.saveSettings({ ...values, mode: 'dev_only' }, w.ownerUser.id, false); // the tables are emptied between tests: make the row the lock is taken on
      const holder = t.app.get(DataSource).createQueryRunner();
      await holder.connect();
      await holder.startTransaction();
      const ds = t.app.get(DataSource);
      let saved = false;
      let failure: unknown;
      try {
        await holder.query('SELECT 1 FROM problem_fix_settings WHERE id = 1 FOR UPDATE');
        void repo.saveSettings(values, w.ownerUser.id, true).then(() => { saved = true; }, (error: unknown) => { failure = error; });
        await vi.waitFor(async () => expect(Number((await ds.query('SELECT count(*) AS n FROM pg_locks WHERE NOT granted'))[0].n)).toBeGreaterThan(0)); // the save is queued behind the lock
        expect(saved).toBe(false);
      } finally {
        await holder.commitTransaction();
        await holder.release();
      }
      await vi.waitFor(() => expect(saved).toBe(true));
      expect(failure).toBeUndefined();
    });

    it('refuses to switch the settings to «dev and live» for someone without tickets.fix_live, but not to keep it (FR-249)', async () => {
      const w = await world();
      const body = { ...FIX_SETTINGS, ticketTypeIds: [w.typeId] };
      const refused = await w.limitedAdmin.put('/api/problem-fix-settings').send({ ...body, mode: 'dev_and_live' }).expect(403);
      expect(refused.body.code).toBe('PROBLEM_FIX_LIVE_FORBIDDEN');
      await w.limitedAdmin.put('/api/problem-fix-settings').send(body).expect(200);
      await w.admin.put('/api/problem-fix-settings').send({ ...body, mode: 'dev_and_live' }).expect(200);
      await w.limitedAdmin.put('/api/problem-fix-settings').send({ ...body, mode: 'dev_and_live', maxLines: 300 }).expect(200); // the mode is not changed by this save
    });

    it('shows why the button is off: the fix is off, GitHub is not connected, then it is available', async () => {
      const w = await world();
      const report = await newReport(w);
      expect(await state(w, report.ticketId)).toMatchObject({ available: false, reason: 'off' });
      await turnOn(w).expect(200);
      expect(await state(w, report.ticketId)).toMatchObject({ available: false, reason: 'not_configured' });
      await connectGithub(w);
      expect(await state(w, report.ticketId)).toMatchObject({ available: true, reason: null, active: null, runs: [] });
    });

    it('refuses a person without the keys (403) and a ticket that is not a report, is closed, or is unknown', async () => {
      const { w, report } = await ready();
      await w.reporter.get(`/api/tickets/${report.ticketId}/claude-fix`).expect(403);
      await w.reporter.post(`/api/tickets/${report.ticketId}/claude-fix`).expect(403);
      await w.outsider.post(`/api/tickets/${report.ticketId}/claude-fix`).expect(403);
      await t.db.query('UPDATE tickets SET type_id = $1 WHERE id = $2', [w.otherTypeId, report.ticketId]);
      expect((await start(w, report.ticketId).expect(422)).body.code).toBe('PROBLEM_FIX_NOT_A_REPORT');
      await t.db.query('UPDATE tickets SET type_id = $1, status = $2 WHERE id = $3', [w.typeId, 'closed', report.ticketId]);
      expect((await start(w, report.ticketId).expect(422)).body.code).toBe('PROBLEM_FIX_NOT_A_REPORT');
      await start(w, '00000000-0000-4000-8000-000000000000').expect(404);
    });

    it('refuses to start while the fix is off or GitHub is not connected', async () => {
      const w = await world();
      const report = await newReport(w);
      expect((await start(w, report.ticketId).expect(422)).body.code).toBe('PROBLEM_FIX_OFF');
      await turnOn(w).expect(200);
      expect((await start(w, report.ticketId).expect(422)).body.code).toBe('PROBLEM_FIX_OFF');
    });
  });

  describe('starting a run and asking GitHub (FR-235, FR-236)', () => {
    it('records the run, asks GitHub for the workflow with the run number alone, and never sends the token', async () => {
      const { w, report } = await ready({ mode: 'dev_and_live' });
      const run = (await start(w, report.ticketId).expect(201)).body as ProblemFixRunDto;
      expect(run).toMatchObject({ ticketId: report.ticketId, status: 'queued', startedById: w.ownerUser.id });
      // This server does not allow merging into main, so the run is capped at dev only.
      expect(run.mode).toBe('dev_only');
      await t.app.get(OutboxRelay).flush();
      await vi.waitFor(() => expect(t.github.dispatched).toHaveLength(1));
      const sent = t.github.dispatched[0];
      expect(sent?.target).toMatchObject({ repository: 'Acme/platform', workflowFile: 'problem-fix.yml' });
      expect(sent?.inputs).toEqual({ run_id: run.id, platform_url: t.app.get(AppConfig).get('API_URL') });
      expect(JSON.stringify(sent?.inputs)).not.toContain(SECRET);
      await vi.waitFor(async () => expect((await state(w, report.ticketId)).active?.status).toBe('dispatched'));
    });

    it('allows one active run per ticket (409) and counts the day (a second run after the first ends)', async () => {
      const { w, report } = await ready({ maxRunsPerDay: 1 });
      const run = await started(w, report.ticketId);
      expect((await start(w, report.ticketId).expect(409)).body.code).toBe('PROBLEM_FIX_ACTIVE');
      await result(w, run, { outcome: 'needs_human', error: 'needs a look' }).expect(204);
      expect((await start(w, report.ticketId).expect(422)).body.code).toBe('PROBLEM_FIX_DAILY_LIMIT');
    });

    it('ends the run as failed with GitHub\'s reason when GitHub refuses', async () => {
      const { w, report } = await ready();
      t.github.failNext = true;
      await start(w, report.ticketId).expect(201);
      await t.app.get(OutboxRelay).flush();
      await vi.waitFor(async () => expect((await state(w, report.ticketId)).runs[0]).toMatchObject({ status: 'failed', error: 'GitHub answered 500' }));
      // Failed is final: the ticket can be tried again.
      await start(w, report.ticketId).expect(201);
    });
  });

  describe('what the workflow reads and reports (FR-237)', () => {
    it('refuses a missing, wrong or another run\'s token with the same 401, and gives the brief to the right one', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await callMachine(w, 'get', `${run.id}/brief`).expect(401);
      await callMachine(w, 'get', `${run.id}/brief`, 'x'.repeat(64)).expect(401);
      await callMachine(w, 'get', `${run.id}/brief`, fixToken(SECRET, '00000000-0000-4000-8000-000000000000')).expect(401);
      await callMachine(w, 'get', '00000000-0000-4000-8000-000000000000/brief', fixToken(SECRET, '00000000-0000-4000-8000-000000000000')).expect(401);
      const brief = (await callMachine(w, 'get', `${run.id}/brief`, fixToken(SECRET, run.id)).expect(200)).body;
      expect(brief).toMatchObject({ runId: run.id, mode: 'dev_only', maxFiles: 15, maxLines: 400, title: 'بلاغ من صفحة «التذاكر»' });
      expect(brief.details).toContain('GET /api/tickets (500)');
      expect(JSON.stringify(brief)).not.toMatch(/screenshot|@/i);
    });

    it('refuses a token when the connection is switched off', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await w.admin.post('/api/integrations/github/deactivate').expect(200);
      await callMachine(w, 'get', `${run.id}/brief`, fixToken(SECRET, run.id)).expect(401);
    });

    it('moves forward only, keeps the pull requests, and refuses a stage the mode does not reach', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      expect((await progress(w, run, { stage: 'fixing', githubRunId: 777 }).expect(200)).body).toEqual({ continue: true });
      await progress(w, run, { stage: 'dev_pr_open', prNumber: 12, prUrl: 'https://github.com/Acme/platform/pull/12' }).expect(200);
      await progress(w, run, { stage: 'dev_merged', prNumber: 12, prUrl: 'https://github.com/Acme/platform/pull/12' }).expect(200);
      expect((await progress(w, run, { stage: 'fixing' }).expect(409)).body.code).toBe('PROBLEM_FIX_STATE');
      expect((await progress(w, run, { stage: 'live_pr_open', prNumber: 13, prUrl: 'https://github.com/Acme/platform/pull/13' }).expect(409)).body.code).toBe('PROBLEM_FIX_STATE');
      await progress(w, run, { stage: 'fixing' }, 'x'.repeat(64)).expect(401);
      await progress(w, run, { stage: 'nonsense' }).expect(400);
      expect((await state(w, report.ticketId)).active).toMatchObject({ status: 'dev_merged', devPrNumber: 12, devPrUrl: 'https://github.com/Acme/platform/pull/12' });
    });

    it('lets a live run report the steps into main', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await t.db.query(`UPDATE problem_fix_runs SET mode = 'dev_and_live' WHERE id = $1`, [run.id]);
      await progress(w, run, { stage: 'live_pr_open', prNumber: 14, prUrl: 'https://github.com/Acme/platform/pull/14' }).expect(200);
      await progress(w, run, { stage: 'live_merged', prNumber: 14, prUrl: 'https://github.com/Acme/platform/pull/14' }).expect(200);
      expect((await state(w, report.ticketId)).active).toMatchObject({ status: 'live_merged', livePrNumber: 14 });
    });
  });

  describe('the answer on the ticket (FR-238)', () => {
    it('writes the explanation as a request to close, in the starter\'s name, with no link or markup', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      const body = { outcome: 'code_fix', comment: 'تم إصلاح القائمة <b>الآن</b> https://github.com/Acme/platform/pull/12 ```rm -rf /```', devPrNumber: 12, devPrUrl: 'https://github.com/Acme/platform/pull/12', logEntry: 'docs/problem-fixes/entries/2026-12-01-t1-abcd1234.md' };
      await result(w, run, body).expect(204);
      const ticket = await ticketOf(w, report.ticketId);
      expect(ticket.status).toBe('close_requested');
      const closing = ticket.events.find((e) => e.type === 'close_requested');
      expect(closing?.body).toContain('كُتب بمساعدة Claude بطلب من');
      expect(closing?.body).toContain('تم إصلاح القائمة');
      expect(closing?.body).not.toMatch(/https?:|```|<b>|rm -rf/);
      expect(await state(w, report.ticketId)).toMatchObject({ active: null, runs: [expect.objectContaining({ status: 'completed', outcome: 'code_fix', devPrNumber: 12, logEntry: body.logEntry })] });
      await result(w, run, body).expect(409);
    });

    it('answers a problem that is not in the code the same way, and needs no pull request', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await result(w, run, { outcome: 'no_code', comment: 'الصفحة تعمل؛ ينقصك مفتاح الصلاحية.' }).expect(204);
      expect((await ticketOf(w, report.ticketId)).status).toBe('close_requested');
    });

    it('asks no closing when the run stopped: the employee reads a plain line, the reason stays with the administrator', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await result(w, run, { outcome: 'needs_human', error: 'the fix touches a migration' }).expect(204);
      const ticket = await ticketOf(w, report.ticketId);
      expect(ticket.status).toBe('open');
      expect(ticket.events.some((e) => e.type === 'close_requested')).toBe(false);
      expect(ticket.events.at(-1)?.body).toContain('تعذّر إتمام الحل التلقائي');
      expect(JSON.stringify(ticket)).not.toContain('migration');
      expect((await state(w, report.ticketId)).runs[0]).toMatchObject({ status: 'needs_human', error: 'the fix touches a migration' });
    });

    it('does not ask to close when the merge into main happened but the deploy failed', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await result(w, run, { outcome: 'code_fix', comment: 'تم', devPrNumber: 12, devPrUrl: 'https://github.com/Acme/platform/pull/12', liveDeployFailed: true }).expect(204);
      expect((await ticketOf(w, report.ticketId)).status).toBe('open');
      expect((await state(w, report.ticketId)).runs[0]?.status).toBe('live_deploy_failed');
    });

    it('refuses a code fix with no pull request, and keeps the run active', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await result(w, run, { outcome: 'code_fix', comment: 'تم' }).expect(422);
      await result(w, run, { outcome: 'code_fix', comment: 'x', unknown: 1, devPrNumber: 1 }).expect(400);
      expect((await state(w, report.ticketId)).active?.status).toBe('dispatched');
    });

    it('marks the run «completed with warning» when the ticket could not take the request (and keeps the fix recorded)', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await t.db.query(`UPDATE tickets SET status = 'closed' WHERE id = $1`, [report.ticketId]);
      await result(w, run, { outcome: 'code_fix', comment: 'تم', devPrNumber: 12, devPrUrl: 'https://github.com/Acme/platform/pull/12' }).expect(204);
      expect((await state(w, report.ticketId)).runs[0]).toMatchObject({ status: 'completed_with_warning', outcome: 'code_fix', devPrNumber: 12 });
    });
  });

  describe('stopping and running out (FR-239)', () => {
    it('stops a run, asks GitHub to cancel it, and tells the workflow to stop at its next report', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await progress(w, run, { stage: 'fixing', githubRunId: 4242 }).expect(200);
      await w.reporter.post(`/api/tickets/${report.ticketId}/claude-fix/${run.id}/stop`).expect(403);
      const stopped = (await w.owner.post(`/api/tickets/${report.ticketId}/claude-fix/${run.id}/stop`).expect(200)).body as ProblemFixRunDto;
      expect(stopped.status).toBe('cancelled');
      expect(t.github.cancelled).toEqual([4242]);
      expect((await progress(w, run, { stage: 'dev_pr_open', prNumber: 1, prUrl: 'https://github.com/Acme/platform/pull/1' }).expect(200)).body).toEqual({ continue: false });
      await callMachine(w, 'get', `${run.id}/brief`, fixToken(SECRET, run.id)).expect(409);
      await result(w, run, { outcome: 'failed' }).expect(409);
      await w.owner.post(`/api/tickets/${report.ticketId}/claude-fix/${run.id}/stop`).expect(409);
      expect((await ticketOf(w, report.ticketId)).status).toBe('open');
    });

    it('closes a run that never answered, and no longer accepts its token', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await t.db.query(`UPDATE problem_fix_runs SET expires_at = now() - interval '1 minute' WHERE id = $1`, [run.id]);
      await callMachine(w, 'get', `${run.id}/brief`, fixToken(SECRET, run.id)).expect(401);
      expect(await t.app.get(ProblemFixService).expireStale()).toBe(1);
      expect((await state(w, report.ticketId)).runs[0]).toMatchObject({ status: 'failed', error: 'The run did not finish in time' });
    });
  });

  describe('the settings and the connection (FR-240)', () => {
    it('are the administrator\'s: shown with defaults, saved with an audit line, refused to others and out of range', async () => {
      const w = await world();
      expect((await w.admin.get('/api/problem-fix-settings').expect(200)).body).toEqual({ enabled: false, mode: 'dry_run', maxRunsPerDay: 5, maxFiles: 15, maxLines: 400, ticketTypeIds: [] });
      await w.owner.get('/api/problem-fix-settings').expect(403);
      await w.owner.put('/api/problem-fix-settings').send({ ...FIX_SETTINGS, ticketTypeIds: [] }).expect(403);
      expect((await turnOn(w, { maxRunsPerDay: 7 }).expect(200)).body).toMatchObject({ enabled: true, mode: 'dev_only', maxRunsPerDay: 7 });
      await vi.waitFor(async () => expect(await t.db.query(`SELECT action FROM audit_logs WHERE action = 'problem_fix.settings_updated'`)).toHaveLength(1));
      await turnOn(w, { maxRunsPerDay: 0 }).expect(400);
      await turnOn(w, { maxLines: 5000 }).expect(400);
      await turnOn(w, { mode: 'everything' as never }).expect(400);
    });

    it('tries the GitHub connection (a refused token says so without echoing it), keeps the token and the secret hidden, and checks the formats', async () => {
      const w = await world();
      const bad = (await w.admin.post('/api/integrations/github/github/test').send({ values: { ...GITHUB, token: 'bad' } }).expect(200)).body;
      expect(bad).toMatchObject({ ok: false });
      expect(bad.message).not.toContain('bad"');
      const saved = (await w.admin.put('/api/integrations/github/github').send({ values: GITHUB }).expect(200)).body;
      expect(JSON.stringify(saved)).not.toContain(SECRET);
      expect(JSON.stringify(saved)).not.toContain(GITHUB.token);
      await w.admin.post('/api/integrations/github/github/test').send({ values: { ...GITHUB, repository: '../etc/passwd' } }).expect(422);
      await w.admin.post('/api/integrations/github/github/test').send({ values: { ...GITHUB, workflowFile: '../x.yml' } }).expect(422);
      await w.owner.get('/api/integrations/github').expect(403);
    });
  });

  describe('the audit trail (FR-241)', () => {
    it('records the steps and keeps the secret, the token and the text out', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await progress(w, run, { stage: 'fixing' }).expect(200);
      await result(w, run, { outcome: 'no_code', comment: 'نص سري للاختبار' }).expect(204);
      const rowsNow = async () => (await t.db.query(`SELECT action, changes FROM audit_logs WHERE action LIKE 'problem_fix.%'`)) as { action: string; changes: unknown }[];
      await vi.waitFor(async () => expect((await rowsNow()).map((r) => r.action)).toEqual(expect.arrayContaining(['problem_fix.started', 'problem_fix.dispatched', 'problem_fix.stage', 'problem_fix.finished'])));
      const rows = await rowsNow();
      const text = JSON.stringify(rows);
      expect(text).not.toContain(SECRET);
      expect(text).not.toContain(fixToken(SECRET, run.id));
      expect(text).not.toContain('نص سري للاختبار');
    });
  });
  describe('the notice to the people who hold the key (FR-243)', () => {
    interface Notice { titleEn: string; bodyEn: string; titleAr: string; link: string | null }
    /** The notices about the automatic fix (the ordinary ticket notices are left out). */
    const fixNotices = async (agent: World['owner']) => ((await agent.get('/api/notifications').expect(200)).body.items as Notice[]).filter((n) => /automatic|by Claude|solved but/i.test(n.titleEn));

    it('tells whoever holds the key and whoever pressed it, once, with a link to the ticket; the sender and others read nothing', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await result(w, run, { outcome: 'code_fix', comment: 'تم', devPrNumber: 12, devPrUrl: 'https://github.com/Acme/platform/pull/12' }).expect(204);
      for (const agent of [w.owner, w.deputy]) {
        const notices = await fixNotices(agent);
        expect(notices).toHaveLength(1);
        expect(notices[0]).toMatchObject({ link: `/tickets/${report.ticketId}`, titleEn: expect.stringContaining('was solved automatically by Claude'), titleAr: expect.stringContaining('تم حل التذكرة') });
        expect(notices[0]?.bodyEn).toContain('merged into dev');
        expect(notices[0]?.bodyEn).not.toMatch(/https?:/);
      }
      expect(await fixNotices(w.reporter)).toHaveLength(0);
      expect(await fixNotices(w.outsider)).toHaveLength(0);
    });

    it('says the problem was not in the code when Claude only explained', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await result(w, run, { outcome: 'no_code', comment: 'الصفحة تعمل.' }).expect(204);
      expect((await fixNotices(w.owner))[0]?.bodyEn).toContain('not in the code');
    });

    it('warns when the ticket could not take the answer, and says the fix could not finish when the run stopped, failed or ran out', async () => {
      const first = await ready();
      const warned = await started(first.w, first.report.ticketId);
      await t.db.query(`UPDATE tickets SET status = 'closed' WHERE id = $1`, [first.report.ticketId]);
      await result(first.w, warned, { outcome: 'code_fix', comment: 'تم', devPrNumber: 12, devPrUrl: 'https://github.com/Acme/platform/pull/12' }).expect(204);
      expect((await fixNotices(first.w.owner))[0]?.titleEn).toContain('solved but needs your look');

      const second = await ready();
      const stopped = await started(second.w, second.report.ticketId);
      await result(second.w, stopped, { outcome: 'needs_human', error: 'x' }).expect(204);
      expect((await fixNotices(second.w.deputy))[0]).toMatchObject({ titleEn: expect.stringContaining('could not finish'), link: `/tickets/${second.report.ticketId}` });

      const third = await ready();
      const slow = await started(third.w, third.report.ticketId);
      await t.db.query(`UPDATE problem_fix_runs SET expires_at = now() - interval '1 minute' WHERE id = $1`, [slow.id]);
      await t.app.get(ProblemFixService).expireStale();
      expect((await fixNotices(third.w.owner))[0]?.titleEn).toContain('could not finish');
    });

    it('tells nobody when the button stops the run', async () => {
      const { w, report } = await ready();
      const run = await started(w, report.ticketId);
      await w.owner.post(`/api/tickets/${report.ticketId}/claude-fix/${run.id}/stop`).expect(200);
      expect(await fixNotices(w.owner)).toHaveLength(0);
      expect(await fixNotices(w.deputy)).toHaveLength(0);
    });
  });

  describe('the row icon of the list (FR-247)', () => {
    type Row = { id: string; canFix?: boolean };
    const rows = async (agent: World['owner']) => (await agent.get('/api/tickets?tab=team&pageSize=50').expect(200)).body.items as Row[];
    const flagOf = async (w: World, id: string) => (await rows(w.owner)).find((r) => r.id === id)?.canFix;

    it('is true on an open report for the holder of the key, and absent for everyone else', async () => {
      const { w, report } = await ready();
      expect(await flagOf(w, report.ticketId)).toBe(true);
      expect((await rows(w.deputy)).find((r) => r.id === report.ticketId)).toBeDefined();
      expect((await rows(w.deputy)).every((r) => r.canFix === undefined)).toBe(true);
      expect((await rows(w.reporter)).every((r) => r.canFix === undefined)).toBe(true);
    });

    it('is false for a ticket that is not a report, a closed one, and one with a run already active', async () => {
      const { w, report } = await ready();
      const other = await newReport(w);
      const third = await newReport(w);
      await t.db.query('UPDATE tickets SET type_id = $1 WHERE id = $2', [w.otherTypeId, other.ticketId]);
      await t.db.query('UPDATE tickets SET status = $1 WHERE id = $2', ['closed', third.ticketId]);
      await started(w, report.ticketId);
      expect(await flagOf(w, report.ticketId)).toBe(false);
      expect(await flagOf(w, other.ticketId)).toBe(false);
      expect(await flagOf(w, third.ticketId)).toBe(false);
    });

    it('is false while the fix is off or GitHub is not connected, and comes back when both are on', async () => {
      const w = await world();
      const report = await newReport(w);
      expect(await flagOf(w, report.ticketId)).toBe(false);
      await turnOn(w).expect(200);
      expect(await flagOf(w, report.ticketId)).toBe(false);
      await connectGithub(w);
      expect(await flagOf(w, report.ticketId)).toBe(true);
    });

    it('says what the ticket\'s own state says: the same answer as the page, and the icon agrees with the start', async () => {
      const { w, report } = await ready();
      expect((await state(w, report.ticketId)).available).toBe(await flagOf(w, report.ticketId));
      await start(w, report.ticketId).expect(201);
      expect((await state(w, report.ticketId)).available).toBe(await flagOf(w, report.ticketId));
      await start(w, report.ticketId).expect(409);
    });

    it('asks the runs once for the whole page, not once per row', async () => {
      const { w } = await ready();
      for (let i = 0; i < 3; i += 1) await newReport(w);
      const lookups = vi.spyOn(t.app.get(ProblemFixService), 'fixableAmong');
      const page = await rows(w.owner);
      expect(page.length).toBeGreaterThanOrEqual(3);
      expect(lookups).toHaveBeenCalledTimes(1);
      lookups.mockRestore();
    });

    it('never marks a ticket outside the reach of the viewer\'s view key (it is not listed, and its page is 404)', async () => {
      const { w, report } = await ready();
      expect((await w.outsider.get(`/api/tickets/${report.ticketId}`)).status).toBe(404);
      expect((await rows(w.outsider)).find((r) => r.id === report.ticketId)).toBeUndefined();
    });
  });

  describe('any ticket, by the types the owner picks (FR-248)', () => {
    const asOrdinary = async (w: World, ticketId: string) => t.db.query('UPDATE tickets SET type_id = $1 WHERE id = $2', [w.otherTypeId, ticketId]);
    const flag = async (w: World, id: string) => ((await w.owner.get('/api/tickets?tab=team&pageSize=50').expect(200)).body.items as { id: string; canFix?: boolean }[]).find((r) => r.id === id)?.canFix;
    const brief = async (w: World, ticketId: string) => {
      const run = await started(w, ticketId);
      return (await callMachine(w, 'get', `${run.id}/brief`, fixToken(SECRET, run.id)).expect(200)).body as { isReport: boolean; ticketType: string; comments: string[]; details: string };
    };

    it('offers the fix only on tickets whose type is picked, for a report and for an ordinary ticket alike', async () => {
      const { w, report } = await ready();
      const ordinary = await newReport(w);
      await asOrdinary(w, ordinary.ticketId);
      expect(await flag(w, report.ticketId)).toBe(true);
      expect(await flag(w, ordinary.ticketId)).toBe(false);
      expect((await start(w, ordinary.ticketId).expect(422)).body.code).toBe('PROBLEM_FIX_NOT_A_REPORT');
      await turnOn(w, { ticketTypeIds: [w.typeId, w.otherTypeId] }).expect(200);
      expect(await flag(w, ordinary.ticketId)).toBe(true);
      expect((await state(w, ordinary.ticketId)).available).toBe(true);
      await start(w, ordinary.ticketId).expect(201);
      await turnOn(w, { ticketTypeIds: [w.otherTypeId] }).expect(200);
      expect(await flag(w, report.ticketId)).toBe(false); // the report type is no longer picked
    });

    it('accepts a ticket type id in upper case and stores and returns it in the canonical lower case', async () => {
      const { w } = await ready({ ticketTypeIds: [] });
      await turnOn(w, { ticketTypeIds: [w.typeId.toUpperCase()] }).expect(200);
      expect((await w.admin.get('/api/problem-fix-settings').expect(200)).body.ticketTypeIds).toEqual([w.typeId.toLowerCase()]);
      await turnOn(w, { ticketTypeIds: [w.typeId.toUpperCase(), w.typeId.toLowerCase()] }).expect(400); // the same type twice, whatever the case
    });

    it('offers it nowhere while no type is picked, and still never on a closed ticket or to someone without the key', async () => {
      const { w, report } = await ready({ ticketTypeIds: [] });
      expect(await flag(w, report.ticketId)).toBe(false);
      await turnOn(w, { ticketTypeIds: [w.typeId] }).expect(200);
      expect(await flag(w, report.ticketId)).toBe(true);
      await w.reporter.get(`/api/tickets/${report.ticketId}/claude-fix`).expect(403);
      await w.reporter.post(`/api/tickets/${report.ticketId}/claude-fix`).expect(403);
      await t.db.query('UPDATE tickets SET status = $1 WHERE id = $2', ['closed', report.ticketId]);
      expect(await flag(w, report.ticketId)).toBe(false);
      expect((await start(w, report.ticketId).expect(422)).body.code).toBe('PROBLEM_FIX_NOT_A_REPORT');
    });

    it('keeps a ticket outside the reach of the owner out of reach (404, not listed)', async () => {
      const { w, report } = await ready();
      expect((await w.outsider.get(`/api/tickets/${report.ticketId}`)).status).toBe(404);
      expect(((await w.outsider.get('/api/tickets?tab=mine&pageSize=50').expect(200)).body.items as { id: string }[]).some((r) => r.id === report.ticketId)).toBe(false);
    });

    it('gives an ordinary ticket a brief with its type and replies (newest first, cut, no names), and a report keeps its screen details', async () => {
      const { w, report } = await ready({ ticketTypeIds: [] });
      await turnOn(w, { ticketTypeIds: [w.typeId, w.otherTypeId] }).expect(200);
      const forReport = await brief(w, report.ticketId);
      expect(forReport.isReport).toBe(true);
      expect(forReport.details).toContain('GET /api/tickets (500)');
      const second = await newReport(w);
      await asOrdinary(w, second.ticketId);
      for (let i = 1; i <= 22; i += 1) await t.db.query(`INSERT INTO ticket_events (ticket_id, type, actor_user_id, body, created_at) VALUES ($1, 'reply', $2, $3, now() + make_interval(secs => $4))`, [second.ticketId, w.ownerUser.id, i === 22 ? `رد ${'ط'.repeat(1500)}` : `رد ${i}`, i]);
      await t.db.query(`INSERT INTO ticket_events (ticket_id, type, actor_user_id, body) VALUES ($1, 'close_requested', $2, 'ليس رد')`, [second.ticketId, w.ownerUser.id]);
      const forOrdinary = await brief(w, second.ticketId);
      expect(forOrdinary.isReport).toBe(false);
      expect(forOrdinary.ticketType).toBe('نوع آخر / Other');
      expect(forOrdinary.comments).toHaveLength(20);
      expect(forOrdinary.comments[0]).toHaveLength(1000);
      expect(forOrdinary.comments[1]).toBe('رد 21');
      expect(forOrdinary.comments.join(' ')).not.toContain('ليس رد');
      expect(JSON.stringify(forOrdinary)).not.toContain(w.ownerUser.email);
    });

    it('lists every ticket type for the administrator only, saves the pick with an audit line, and refuses an unknown or repeated type', async () => {
      const w = await world();
      const options = (await w.admin.get('/api/problem-fix-settings/ticket-types').expect(200)).body as { id: string; nameEn: string; deskNameEn: string }[];
      expect(options.map((o) => o.id).sort()).toEqual([w.typeId, w.otherTypeId].sort());
      expect(options.every((o) => o.deskNameEn !== '')).toBe(true);
      await w.owner.get('/api/problem-fix-settings/ticket-types').expect(403);
      await w.reporter.get('/api/problem-fix-settings/ticket-types').expect(403);
      expect((await turnOn(w, { ticketTypeIds: [w.typeId, w.otherTypeId] }).expect(200)).body.ticketTypeIds.sort()).toEqual([w.typeId, w.otherTypeId].sort());
      expect((await turnOn(w, { ticketTypeIds: ['00000000-0000-4000-8000-000000000000'] }).expect(422)).body.code).toBe('PROBLEM_FIX_SETTINGS_INVALID');
      await turnOn(w, { ticketTypeIds: [w.typeId, w.typeId] }).expect(400);
      await turnOn(w, { ticketTypeIds: ['not-an-id'] }).expect(400);
      expect((await w.admin.get('/api/problem-fix-settings').expect(200)).body.ticketTypeIds).toHaveLength(2); // a refused save changes nothing
    });

    it('drops a type from the pick when the type is deleted', async () => {
      const w = await world();
      await turnOn(w, { ticketTypeIds: [w.typeId, w.otherTypeId] }).expect(200);
      await t.db.query('DELETE FROM ticket_types WHERE id = $1', [w.otherTypeId]);
      expect((await w.admin.get('/api/problem-fix-settings').expect(200)).body.ticketTypeIds).toEqual([w.typeId]);
    });
  });
});
