import type { ProjectRoleDto } from '@arweqah-platform/shared';
import type { ProjectRoleView } from '../../domain/types/project-role.types';

/** `keyTotal` is how many team keys the catalog holds. */
export const toProjectRoleDto = (r: ProjectRoleView, members: number, keyTotal: number): ProjectRoleDto => ({
  id: r.id,
  name: r.name,
  isSystem: r.isSystem,
  members,
  keys: r.keys,
  keyTotal,
});
