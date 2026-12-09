import { CorePermission } from '@arweqah-platform/shared';
import type { OwnerLinkDto, StakeholderDto, StakeholderPasswordDto } from '@arweqah-platform/shared';
import request from 'supertest';
import type { useTestApp } from '../setup/test-app';
import { projectWorld } from './project-world';

/** A project with its owner link and one stakeholder who has a password: what every owner-portal suite starts from. `signIn()` gives a cookie header for the portal. */
export async function portalWorld(t: ReturnType<typeof useTestApp>, name: string, extraPlatformKeys: string[] = []) {
  const world = await projectWorld(t, name, [CorePermission.ProjectsRequestsView, ...extraPlatformKeys]);
  const link = (await world.agent.post(`${world.base}/owner-link`).expect(201)).body as OwnerLinkDto;
  const token = link.url!.split('/portal/')[1]!;
  const person = (await world.agent.post(`${world.base}/stakeholders`).send({ name: 'مندوب العميل', email: 'Client@Example.com' }).expect(201)).body as StakeholderDto;
  const password = ((await world.agent.post(`${world.base}/stakeholders/${person.id}/access`).expect(201)).body as StakeholderPasswordDto).password;
  const door = request(t.app.getHttpServer());
  const login = (body: object = { email: 'client@example.com', password }) => door.post(`/api/portal/${token}/login`).send(body);
  const cookieOf = (res: request.Response) => ((res.headers['set-cookie'] as unknown as string[] | undefined) ?? []).find((c) => c.startsWith('ow_session='));
  const signIn = async () => cookieOf(await login().expect(200))!.split(';')[0]!;
  const portal = `/api/portal/${token}`;
  /** A GET on the portal with the signed-in cookie. */
  const get = (path: string, cookie: string) => door.get(`${portal}/${path}`).set('Cookie', cookie);
  const share = (sections: string[]) => world.agent.put(`${world.base}/owner-link/shares`).send({ sections }).expect(200);
  return { ...world, token, person, password, door, login, signIn, cookieOf, portal, get, share };
}
