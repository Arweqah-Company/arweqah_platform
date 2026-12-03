import { BusinessRuleError, ConflictError } from '../../../../common/domain/domain-error';

export class PortfolioAlreadyDesignatedError extends ConflictError {
  override readonly code = 'PORTFOLIO_ALREADY_DESIGNATED';
  constructor() {
    super('This unit is already a portfolio');
  }
}

export class PortfolioUnitUnknownError extends BusinessRuleError {
  override readonly code = 'PORTFOLIO_UNIT_UNKNOWN';
  constructor() {
    super('The chosen unit does not exist');
  }
}

export class PortfolioInUseError extends BusinessRuleError {
  override readonly code = 'PORTFOLIO_IN_USE';
  constructor() {
    super('A portfolio with projects cannot stop being a portfolio');
  }
}

export class PortfolioManagerExistsError extends ConflictError {
  override readonly code = 'PORTFOLIO_MANAGER_EXISTS';
  constructor() {
    super('This person is already a manager of the portfolio');
  }
}

export class PortfolioPersonUnknownError extends BusinessRuleError {
  override readonly code = 'PORTFOLIO_PERSON_UNKNOWN';
  constructor() {
    super('The chosen person does not exist');
  }
}
