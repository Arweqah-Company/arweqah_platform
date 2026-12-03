import { BusinessRuleError, ConflictError } from '../../../../common/domain/domain-error';

export class ProjectCodeTakenError extends ConflictError {
  override readonly code = 'PROJECT_CODE_TAKEN';
  constructor() {
    super('A project with this code already exists');
  }
}

export class ProjectClientUnknownError extends BusinessRuleError {
  override readonly code = 'PROJECT_CLIENT_UNKNOWN';
  constructor() {
    super('The chosen client does not exist');
  }
}

export class ProjectPortfolioUnknownError extends BusinessRuleError {
  override readonly code = 'PROJECT_PORTFOLIO_UNKNOWN';
  constructor() {
    super('The chosen portfolio does not exist');
  }
}

export class ProjectManagerUnknownError extends BusinessRuleError {
  override readonly code = 'PROJECT_MANAGER_UNKNOWN';
  constructor() {
    super('The chosen project manager does not exist');
  }
}

export class ProjectContractValueLockedError extends BusinessRuleError {
  override readonly code = 'PROJECT_CONTRACT_VALUE_LOCKED';
  constructor() {
    super('The contract value changes only by an approved change request');
  }
}
