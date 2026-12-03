import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** A role granted per project to a team member (the page «Roles and permissions» of the project management menu). The name is unique among live roles (a functional index made by the migration). */
@Entity('project_roles')
export class ProjectRole extends SoftDeletableEntity {
  @Column({ type: 'varchar', length: 100 })
  name: string;

  /** The eight seeded roles: they can be renamed but never deleted. */
  @Column({ name: 'is_system', type: 'boolean', default: false })
  isSystem: boolean;
}

/** One team key of a role (phase 2 fills them from the sections of a project; empty in phase 1). */
@Entity('project_role_keys')
export class ProjectRoleKey {
  @PrimaryColumn({ name: 'role_id', type: 'uuid' })
  roleId: string;

  @PrimaryColumn({ name: 'permission_key', type: 'varchar', length: 120 })
  permissionKey: string;

  @ManyToOne(() => ProjectRole, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'role_id', foreignKeyConstraintName: 'FK_project_role_keys_role' })
  role?: ProjectRole;
}

export const PROJECT_ROLE_ENTITIES = [ProjectRole, ProjectRoleKey];
