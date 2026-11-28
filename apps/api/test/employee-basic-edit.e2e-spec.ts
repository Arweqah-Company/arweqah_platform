import { CorePermission, type LookupsDto, type PermissionGrant } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { useTestApp } from './setup/test-app';

const P = CorePermission;
const grant = (key: string, scope: PermissionGrant['scope'], fields?: string[]): PermissionGrant => ({ key, scope, ...(fields ? { fields } : {}) });

describe('Whoever may edit the basic data saves it at once (FR-228)', () => {
  const t = useTestApp();

  async function setup() {
    const org = await t.factories.org();
    const person = await t.factories.user({ unit: org.unitA });
    const hr = await t.factories.user({ unit: org.unitA, grants: [grant(P.EmployeesUpdate, 'all'), grant(P.EmployeesView, 'all'), grant(P.LookupsView, 'all')] });
    const hrAgent = await t.factories.signIn(hr);
    const lookups = (await hrAgent.get('/api/lookups').expect(200)).body as LookupsDto;
    return { org, person, hr, hrAgent, married: lookups.maritalStatuses.find((m) => m.code === 'married')!.id };
  }

  it('saves the fields sent and leaves the others', async () => {
    const s = await setup();
    const before = (await s.hrAgent.get(`/api/employees/${s.person.employeeId}`).expect(200)).body;
    await s.hrAgent.put(`/api/employees/${s.person.employeeId}/basic`).send({ fullName: 'اسم مباشر', maritalStatusId: s.married, gender: 1 }).expect(204);
    const saved = (await s.hrAgent.get(`/api/employees/${s.person.employeeId}`).expect(200)).body;
    expect(saved).toMatchObject({ fullName: 'اسم مباشر', gender: 1, maritalStatusId: s.married, birthDate: before.birthDate });
  });

  it('a person who may edit their own record changes it from their own page, with no request', async () => {
    const org = await t.factories.org();
    const me = await t.factories.user({ unit: org.unitA, grants: [grant(P.EmployeesUpdate, 'own', ['fullName', 'gender'])] });
    const mine = await t.factories.signIn(me);
    await mine.put(`/api/employees/${me.employeeId}/basic`).send({ gender: 0 }).expect(204);
    expect((await mine.get(`/api/employees/${me.employeeId}`).expect(200)).body).toMatchObject({ gender: 0 });
    expect((await mine.get('/api/me/profile/basic-request').expect(200)).body).not.toHaveProperty('status');
  });

  it('refuses the whole change when one field is not in the grant (nothing is saved)', async () => {
    const org = await t.factories.org();
    const me = await t.factories.user({ unit: org.unitA, grants: [grant(P.EmployeesUpdate, 'own', ['fullName'])] });
    const mine = await t.factories.signIn(me);
    const before = (await mine.get(`/api/employees/${me.employeeId}`).expect(200)).body;
    expect((await mine.put(`/api/employees/${me.employeeId}/basic`).send({ fullName: 'لن يُحفظ', gender: 1 }).expect(422)).body.code).toBe('FIELD_NOT_EDITABLE');
    expect((await mine.get(`/api/employees/${me.employeeId}`).expect(200)).body).toMatchObject({ fullName: before.fullName, gender: before.gender });
  });

  it('validates: empty body, future birth date, unknown option, an unknown key', async () => {
    const s = await setup();
    const url = `/api/employees/${s.person.employeeId}/basic`;
    await s.hrAgent.put(url).send({}).expect(400);
    await s.hrAgent.put(url).send({ birthDate: '2999-01-01' }).expect(400);
    await s.hrAgent.put(url).send({ iban: 'SA00' }).expect(400);
    await s.hrAgent.put(url).send({ nationalityId: '11111111-1111-4111-8111-111111111111' }).expect(422);
  });

  it('403 without «edit employees»; 404 outside the scope', async () => {
    const s = await setup();
    const url = `/api/employees/${s.person.employeeId}/basic`;
    const colleague = await t.factories.user({ unit: s.org.unitA, without: [P.EmployeesUpdate] });
    await (await t.factories.signIn(colleague)).put(url).send({ fullName: 'x' }).expect(403);
    const unitB = await t.factories.user({ unit: s.org.unitB, grants: [grant(P.EmployeesUpdate, 'unit')] });
    await (await t.factories.signIn(unitB)).put(url).send({ fullName: 'x' }).expect(404);
  });
});
