import { CorePermission } from '@arweqah-platform/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { generateBackupCodes } from '../src/core/auth/domain/totp';
import { codeFor } from './helpers/totp';
import { ADMIN_MODE_GRANT, nextIp } from './factories/factories';
import { useTestApp } from './setup/test-app';

const NEXT_STEP = 30_000;
const IDLE_MINUTES = 30;

describe('Platform admin mode (FR-34)', () => {
  const t = useTestApp();

  async function admin() {
    const user = await t.factories.user({ grants: [{ key: CorePermission.AdminModeUse, scope: 'all' }] });
    return { user, agent: await t.factories.signIn(user) };
  }
  const nextCode = (secret: string, steps = 1) => codeFor(secret, Date.now() + steps * NEXT_STEP);
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it('is off by default for everyone, offered only to those with an administrative capability', async () => {
    const { agent } = await admin();
    expect((await agent.get('/api/me').expect(200)).body.adminMode).toEqual({ available: true, active: false, expiresAt: null });
    const employee = await t.factories.user({ grants: [] });
    const plain = await t.factories.signIn(employee);
    expect((await plain.get('/api/me').expect(200)).body.adminMode).toEqual({ available: false, active: false, expiresAt: null });
    expect((await plain.post('/api/admin-mode/activate').send({ code: nextCode(employee.secret) }).expect(403)).body.code).toBe('ADMIN_MODE_NOT_ALLOWED');
  });

  it('turns on with a fresh code, opens the admin routes, and turns off again', async () => {
    const { user, agent } = await admin();
    expect((await agent.get('/api/test-admin-probe').expect(403)).body.code).toBe('ADMIN_MODE_REQUIRED');
    const on = await agent.post('/api/admin-mode/activate').send({ code: nextCode(user.secret) }).expect(200);
    expect(on.body).toMatchObject({ available: true, active: true });
    expect(new Date(on.body.expiresAt).getTime()).toBeGreaterThan(Date.now() + (IDLE_MINUTES - 1) * 60_000);
    await agent.get('/api/test-admin-probe').expect(200);
    expect((await agent.get('/api/me').expect(200)).body.adminMode.active).toBe(true);
    await agent.post('/api/admin-mode/deactivate').expect(204);
    expect((await agent.get('/api/test-admin-probe').expect(403)).body.code).toBe('ADMIN_MODE_REQUIRED');
    expect((await agent.get('/api/me').expect(200)).body.adminMode).toMatchObject({ active: false, expiresAt: null });
  });

  it('needs a code that was never used: the code just used to sign in, or to turn it on, is refused without counting as a failed attempt', async () => {
    const { user, agent } = await admin();
    // The sign-in used the current step.
    for (let attempt = 0; attempt < 6; attempt += 1) {
      expect((await agent.post('/api/admin-mode/activate').send({ code: codeFor(user.secret) }).expect(422)).body.code).toBe('CODE_ALREADY_USED');
    }
    await agent.post('/api/admin-mode/activate').send({ code: nextCode(user.secret) }).expect(200);
    await agent.post('/api/admin-mode/deactivate').expect(204);
    // Every activation is a new proof: the same code again is refused until its step has passed.
    await agent.post('/api/admin-mode/activate').send({ code: nextCode(user.secret) }).expect(422);
  });

  it('turns on without a code while the security setting is off, and asks for it again once it is back on (FR-34)', async () => {
    const { user, agent } = await admin();
    const settings = await t.factories.signInAdminMode(await t.factories.user({ grants: [ADMIN_MODE_GRANT, { key: CorePermission.SecuritySettingsView, scope: 'all' }, { key: CorePermission.SecuritySettingsEdit, scope: 'all' }] }));
    const save = (adminModeRequiresCode: number) => settings.put('/api/security-settings').send({ trustedDeviceDays: 0, requestsPerMinute: 100000, impersonationEnabled: 0, impersonationIdleMinutes: 30, adminModeRequiresCode });
    expect((await agent.get('/api/me').expect(200)).body.adminModeCodeRequired).toBe(true);
    await save(0).expect(200);
    try {
      expect((await agent.get('/api/me').expect(200)).body.adminModeCodeRequired).toBe(false);
      expect((await agent.post('/api/admin-mode/activate').send({}).expect(200)).body).toMatchObject({ available: true, active: true });
      await agent.get('/api/test-admin-probe').expect(200);
      await agent.post('/api/admin-mode/deactivate').expect(204);
      const employee = await t.factories.user({ grants: [] });
      expect((await (await t.factories.signIn(employee)).post('/api/admin-mode/activate').send({}).expect(403)).body.code).toBe('ADMIN_MODE_NOT_ALLOWED'); // no capability, no code needed or not
    } finally {
      await save(1).expect(200);
    }
    expect((await agent.post('/api/admin-mode/activate').send({}).expect(400)).body.code).toBe('INVALID_CODE');
    await agent.post('/api/admin-mode/activate').send({ code: nextCode(user.secret) }).expect(200);
  });

  it('rejects wrong codes and backup codes, and locks after five wrong attempts', async () => {
    const { user, agent } = await admin();
    expect((await agent.post('/api/admin-mode/activate').send({ code: '000000' }).expect(400)).body.code).toBe('INVALID_CODE');
    const [backup] = generateBackupCodes(1);
    await agent.post('/api/admin-mode/activate').send({ code: backup }).expect(400);
    for (let attempt = 0; attempt < 4; attempt += 1) await agent.post('/api/admin-mode/activate').send({ code: '000000' }).expect(400);
    expect((await agent.post('/api/admin-mode/activate').send({ code: nextCode(user.secret) }).expect(400)).body.code).toBe('AUTHENTICATOR_LOCKED');
    expect((await agent.get('/api/test-admin-probe').expect(403)).body.code).toBe('ADMIN_MODE_REQUIRED');
  });

  it('switches itself off after the idle time, and every admin action restarts the clock', async () => {
    const { user, agent } = await admin();
    await agent.post('/api/admin-mode/activate').send({ code: nextCode(user.secret) }).expect(200);
    await t.db.query(`UPDATE auth_sessions SET admin_mode_last_activity_at = now() - interval '29 minutes' WHERE user_id = $1`, [user.id]);
    await agent.get('/api/test-admin-probe').expect(200);
    const renewed: { idle: number }[] = await t.db.query(`SELECT extract(epoch FROM now() - admin_mode_last_activity_at) AS idle FROM auth_sessions WHERE user_id = $1`, [user.id]);
    expect(Number(renewed[0]?.idle)).toBeLessThan(60);
    await t.db.query(`UPDATE auth_sessions SET admin_mode_last_activity_at = now() - interval '31 minutes' WHERE user_id = $1`, [user.id]);
    expect((await agent.get('/api/me').expect(200)).body.adminMode).toMatchObject({ available: true, active: false });
    expect((await agent.get('/api/test-admin-probe').expect(403)).body.code).toBe('ADMIN_MODE_REQUIRED');
    await wait(300);
    const actions: { action: string }[] = await t.db.query(`SELECT action FROM audit_logs WHERE action LIKE 'auth.admin_mode.%' ORDER BY created_at`);
    expect(actions.map((a) => a.action)).toEqual(['auth.admin_mode.enabled', 'auth.admin_mode.expired']);
  });

  it('belongs to one session: a second sign-in of the same person starts with it off', async () => {
    const { user, agent } = await admin();
    await agent.post('/api/admin-mode/activate').send({ code: nextCode(user.secret) }).expect(200);
    await t.factories.freshStep(user);
    const other = await t.factories.signIn(user);
    expect((await other.get('/api/me').expect(200)).body.adminMode.active).toBe(false);
    await other.get('/api/test-admin-probe').expect(403);
    await agent.get('/api/test-admin-probe').expect(200);
  });

  it('offers nothing before the code of the authenticator app is verified, and records turning it on and off in the audit log', async () => {
    const { user, agent } = await admin();
    await agent.post('/api/admin-mode/activate').send({ code: nextCode(user.secret) }).expect(200);
    await agent.post('/api/admin-mode/deactivate').expect(204);
    await t.factories.forgetCode(user);
    expect((await agent.get('/api/me').expect(200)).body.adminMode).toEqual({ available: false, active: false, expiresAt: null });
    await agent.get('/api/admin-mode').expect(403);
    await wait(300);
    const actions: { action: string; actor_id: string }[] = await t.db.query(`SELECT action, actor_id FROM audit_logs WHERE action LIKE 'auth.admin_mode.%' ORDER BY created_at`);
    expect(actions).toEqual([
      { action: 'auth.admin_mode.enabled', actor_id: user.id },
      { action: 'auth.admin_mode.disabled', actor_id: user.id },
    ]);
  });

  it('rejects malformed input and anonymous callers', async () => {
    const { agent } = await admin();
    await agent.post('/api/admin-mode/activate').send({ code: '12 34' }).expect(400);
    await agent.post('/api/admin-mode/activate').send({ code: '123456', extra: 1 }).expect(400);
    const anonymous = (await import('supertest')).default(t.app.getHttpServer());
    await anonymous.post('/api/admin-mode/activate').send({ code: '123456' }).expect(401);
    await anonymous.get('/api/test-admin-probe').expect(401);
  });
});

describe('Admin mode with a code from the e-mail, for a person with no authenticator app (FR-279)', () => {
  const t = useTestApp();
  const GRANT = [{ key: CorePermission.AdminModeUse, scope: 'all' as const }];
  const lastCode = (): string => /\b(\d{6})\b/.exec(t.mail.sent.at(-1)?.text ?? '')?.[1] as string;

  /** Signed in with the e-mailed code, as the person without a linked app must be. */
  async function unlinked(grants = GRANT) {
    const user = await t.factories.user({ grants, enrolled: false });
    await request(t.app.getHttpServer()).post('/api/mfa/email-code').send({ email: user.email }).expect(204);
    const agent = request.agent(t.app.getHttpServer());
    await agent.post('/api/auth/totp/sign-in').set('x-forwarded-for', nextIp()).send({ email: user.email, code: lastCode(), method: 'email' }).expect(200);
    t.mail.sent.length = 0;
    return { user, agent };
  }

  it('FR-279: e-mails a code, turns the mode on with it once, and audits that it came by e-mail', async () => {
    const { user, agent } = await unlinked();
    await agent.post('/api/admin-mode/email-code').expect(204);
    expect(t.mail.sent).toHaveLength(1);
    expect(t.mail.sent[0]?.to).toBe(user.email);
    expect(t.mail.sent[0]?.text).toContain('وضع مدير المنصة'); // its own wording, not the sign-in e-mail
    const code = lastCode();
    await agent.post('/api/admin-mode/activate').send({ code, method: 'email' }).expect(200);
    await agent.get('/api/test-admin-probe').expect(200);
    await agent.post('/api/admin-mode/deactivate').expect(204);
    await agent.post('/api/admin-mode/activate').send({ code, method: 'email' }).expect(400);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const rows: { action: string }[] = await t.db.query(`SELECT action FROM audit_logs WHERE action LIKE 'auth.admin_mode.%' ORDER BY created_at`);
    expect(rows.map((r) => r.action)).toContain('auth.admin_mode.enabled_by_email');
  });

  it('FR-279: a wrong code does not turn it on, and an e-mailed code sent as an app code is not accepted', async () => {
    const { agent } = await unlinked();
    await agent.post('/api/admin-mode/email-code').expect(204);
    await agent.post('/api/admin-mode/activate').send({ code: '000000', method: 'email' }).expect(400);
    await agent.post('/api/admin-mode/activate').send({ code: lastCode() }).expect(400);
    await agent.get('/api/test-admin-probe').expect(403);
  });

  it('FR-279: a person who linked the app cannot use the e-mail route, and an unknown method is refused', async () => {
    const user = await t.factories.user({ grants: GRANT });
    const agent = await t.factories.signIn(user);
    expect((await agent.post('/api/admin-mode/email-code').expect(403)).body.code).toBe('EMAIL_CODE_NOT_ALLOWED');
    expect((await agent.post('/api/admin-mode/activate').send({ code: '123456', method: 'email' }).expect(403)).body.code).toBe('EMAIL_CODE_NOT_ALLOWED');
    await agent.post('/api/admin-mode/activate').send({ code: '123456', method: 'sms' }).expect(400);
  });

  it('FR-279: a person without the admin-mode key gets 403 and no e-mail, and a visitor 401', async () => {
    const { agent } = await unlinked([]);
    expect((await agent.post('/api/admin-mode/email-code').expect(403)).body.code).toBe('ADMIN_MODE_NOT_ALLOWED');
    expect(t.mail.sent).toHaveLength(0);
    await request(t.app.getHttpServer()).post('/api/admin-mode/email-code').expect(401);
  });
});
