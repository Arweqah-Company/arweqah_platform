export interface ProjectMemberView {
  id: string;
  projectId: string;
  userId: string;
  roleId: string;
  startsOn: string;
}

export interface ProjectActivityView {
  id: string;
  actorUserId: string | null;
  action: string;
  params: Record<string, string>;
  at: Date;
}

/** One event to write to the project log. */
export interface ProjectActivityEntry {
  projectId: string;
  actorUserId: string | null;
  action: string;
  params: Record<string, string>;
}
