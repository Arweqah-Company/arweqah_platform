/** How many team members hold a role in projects. The project team (phase 2) implements the port. */
export abstract class ProjectRoleUsagePort {
  abstract memberCount(roleId: string): Promise<number>;
}
