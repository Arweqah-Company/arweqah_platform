import { z } from 'zod';
import { isProjectKey } from './catalog';

/** Creating and renaming a role take the name only: the team keys are set after saving. */
export const projectRoleNameSchema = z.strictObject({ name: z.string().trim().min(2).max(100) });
export type ProjectRoleNameInput = z.infer<typeof projectRoleNameSchema>;

/** The whole set of team keys of a role (it replaces the old one); every key must be one of the catalog. */
export const projectRoleKeysSchema = z.strictObject({
  keys: z.array(z.string().max(120)).max(500).refine((keys) => keys.every(isProjectKey), 'Unknown key'),
});
export type ProjectRoleKeysInput = z.infer<typeof projectRoleKeysSchema>;

export interface ProjectRoleDto {
  id: string;
  name: string;
  /** One of the eight seeded roles: it can be renamed but not deleted. */
  isSystem: boolean;
  /** Team members holding the role in projects. */
  members: number;
  /** The team keys of the role (`projects.<section>.<action>`, from the catalog). */
  keys: string[];
  /** How many team keys the catalog holds. */
  keyTotal: number;
}
