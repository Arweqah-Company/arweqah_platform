import { z } from 'zod';

/** Creating and renaming a role take the name only: the team keys are set after saving (phase 2). */
export const projectRoleNameSchema = z.strictObject({ name: z.string().trim().min(2).max(100) });
export type ProjectRoleNameInput = z.infer<typeof projectRoleNameSchema>;

export interface ProjectRoleDto {
  id: string;
  name: string;
  /** One of the eight seeded roles: it can be renamed but not deleted. */
  isSystem: boolean;
  /** Team members holding the role in projects. */
  members: number;
  /** The team keys of the role (none in phase 1). */
  keys: string[];
  /** How many team keys exist (none in phase 1). */
  keyTotal: number;
}
