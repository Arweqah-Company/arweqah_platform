export interface ProjectRoleView {
  id: string;
  name: string;
  isSystem: boolean;
  /** The team keys of the role (empty until phase 2). */
  keys: string[];
}
