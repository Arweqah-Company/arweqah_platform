import { CorePermission, type PermissionGrant } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { ADMIN_MODE_GRANT } from './factories/factories';
import { useTestApp } from './setup/test-app';

const grant = (key: string): PermissionGrant => ({ key, scope: 'all' });
const ADMIN_KEYS = [CorePermission.PermissionsView, CorePermission.PermissionsRoleUpdate, CorePermission.PermissionsRoleGroupUpdate, CorePermission.PermissionsUserUpdate, CorePermission.PermissionsUserGroupUpdate, CorePermission.RolesCreate, CorePermission.RolesUpdate].map(grant);
const LIVE = grant(CorePermission.TicketsFixLive);

/** FR-249: `tickets.fix_live` is a personal key: only a named person holds it, never a role or a group, and only a holder gives it. */
describe('A personal-only permission (FR-249)', () => {
  const t = useTestApp();

  async function setup() {
    return {
      holder: await t.factories.signInAdminMode(await t.factories.user({ grants: [ADMIN_MODE_GRANT, ...ADMIN_KEYS, LIVE] })),
      other: await t.factories.signInAdminMode(await t.factories.user({ grants: [ADMIN_MODE_GRANT, ...ADMIN_KEYS] })),
      person: await t.factories.user(),
      role: await t.factories.role([]),
    };
  }

  it('refuses to place the key on a role (422), by the permissions page', async () => {
    const { holder, role } = await setup();
    const res = await holder.put(`/api/permission-targets/role/${role.id}`).send({ permissions: [LIVE] }).expect(422);
    expect(res.body.code).toBe('PERSONAL_ONLY_PERMISSION');
  });

  it('refuses to create a role carrying the key, and to add it to a role (422)', async () => {
    const { holder, role } = await setup();
    const body = { nameAr: 'دور جديد', nameEn: 'New role', permissions: [LIVE] };
    expect((await holder.post('/api/roles').send(body).expect(422)).body.code).toBe('PERSONAL_ONLY_PERMISSION');
    await holder.put(`/api/roles/${role.id}`).send({ nameAr: 'دور', nameEn: 'Role', permissions: [LIVE] }).expect(422);
  });

  it('lets a holder give it to one named person, and only a holder (403 for anyone else)', async () => {
    const { holder, other, person } = await setup();
    await other.put(`/api/permission-targets/user/${person.id}`).send({ permissions: [LIVE] }).expect(403);
    await holder.put(`/api/permission-targets/user/${person.id}`).send({ permissions: [LIVE] }).expect(200);
  });
});
