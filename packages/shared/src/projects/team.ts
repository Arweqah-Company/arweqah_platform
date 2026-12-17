import { z } from 'zod';

/** A real calendar day (2026-13-45 is refused, not left for the database to fail on). */
const day = z.iso.date();

/** Adding a member to a project's team: the person, the role (one of the project roles) and the day the role starts. */
export const addMemberSchema = z.strictObject({
  userId: z.uuid(),
  roleId: z.uuid(),
  startsOn: day,
});
export type AddMemberInput = z.infer<typeof addMemberSchema>;

/** Changing a member: only the role and the day it starts (the person stays). */
export const editMemberSchema = z.strictObject({ roleId: z.uuid(), startsOn: day });
export type EditMemberInput = z.infer<typeof editMemberSchema>;

export interface ProjectMemberDto {
  id: string;
  userId: string;
  nameAr: string;
  nameEn: string;
  roleId: string;
  roleName: string;
  startsOn: string;
}

export interface ProjectTeamDto {
  members: ProjectMemberDto[];
  /** The roles a member can be given (the add row's drop-down). */
  roles: { id: string; name: string }[];
}

/** What the signed-in person may do inside one project: the keys of their team role there (empty for a non-member). */
export interface ProjectAccessDto {
  member: boolean;
  roleName: string | null;
  keys: string[];
}

/** The keys the signed-in person's team roles hold across all their projects (the user manual uses it to show the project tabs they may use). */
export interface MyProjectKeysDto {
  keys: string[];
}

/** One line of the project log: who, what (a code the web translates) and when. */
export interface ProjectActivityDto {
  id: string;
  actorNameAr: string | null;
  actorNameEn: string | null;
  action: string;
  params: Record<string, string>;
  at: string;
}
