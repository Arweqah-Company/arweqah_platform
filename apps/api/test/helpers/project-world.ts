import { CorePermission } from '@arweqah-platform/shared';
import type { ProjectDto } from '@arweqah-platform/shared';
import { ProjectDocumentsDefaultsService } from '../../src/modules/project-documents/application/services/project-documents-defaults.service';
import { ProjectRolesDefaultsService } from '../../src/modules/project-roles/application/services/project-roles-defaults.service';
import { StageListsDefaultsService } from '../../src/modules/stage-lists/application/services/stage-lists-defaults.service';
import type { useTestApp } from '../setup/test-app';

const PLATFORM_KEYS = [CorePermission.ProjectsView, CorePermission.ProjectsCreate, CorePermission.ProjectsOverviewView];
const grants = (keys: string[]) => keys.map((key) => ({ key, scope: 'all' as const }));

/** A project made by `maker` whose manager is `manager`: the manager joins the team with the first seeded role (which holds every key), and `maker` (a platform user who is not on the team) shows that the team role decides. The seeded document types, roles and stage lists are in place. */
export async function projectWorld(t: ReturnType<typeof useTestApp>, name: string, extraPlatformKeys: string[] = []) {
  await t.app.get(ProjectDocumentsDefaultsService).ensure();
  await t.app.get(ProjectRolesDefaultsService).ensure();
  await t.app.get(StageListsDefaultsService).ensure();
  const manager = await t.factories.user({ grants: grants([...PLATFORM_KEYS, ...extraPlatformKeys]) });
  const maker = await t.factories.signIn(await t.factories.user({ grants: grants([...PLATFORM_KEYS, ...extraPlatformKeys]) }));
  const project = (await maker.post('/api/projects').send({ name, managerUserId: manager.id }).expect(201)).body as ProjectDto;
  return { project, manager, maker, agent: await t.factories.signIn(manager), base: `/api/projects/${project.id}` };
}
