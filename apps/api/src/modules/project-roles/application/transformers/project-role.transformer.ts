import type { ProjectRoleDto } from '@arweqah-platform/shared';
import type { ProjectRoleView } from '../../domain/types/project-role.types';

/** `keyTotal` is how many team keys exist (none in phase 1: they come from the sections of a project in phase 2). */
export const toProjectRoleDto = (r: ProjectRoleView, members: number, keyTotal: number): ProjectRoleDto => ({
  id: r.id,
  name: r.name,
  isSystem: r.isSystem,
  members,
  keys: r.keys,
  keyTotal,
});
