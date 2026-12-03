import { BusinessRuleError, ConflictError } from '../../../../common/domain/domain-error';

export class ProjectRoleNameTakenError extends ConflictError {
  override readonly code = 'PROJECT_ROLE_NAME_TAKEN';
  constructor() {
    super('A project role with this name already exists');
  }
}

export class ProjectRoleSystemError extends BusinessRuleError {
  override readonly code = 'PROJECT_ROLE_SYSTEM';
  constructor() {
    super('A seeded project role can be renamed but not deleted');
  }
}

export class ProjectRoleInUseError extends BusinessRuleError {
  override readonly code = 'PROJECT_ROLE_IN_USE';
  constructor() {
    super('A project role held by team members cannot be deleted');
  }
}
