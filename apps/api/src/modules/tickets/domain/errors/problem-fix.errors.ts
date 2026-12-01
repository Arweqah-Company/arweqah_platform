import { BusinessRuleError, ConflictError, ForbiddenError } from '../../../../common/domain/domain-error';

export class ProblemFixOffError extends BusinessRuleError {
  override readonly code = 'PROBLEM_FIX_OFF';
  constructor() {
    super('The automatic fix is not switched on, or the GitHub connection is not ready');
  }
}

export class ProblemFixNotAReportError extends BusinessRuleError {
  override readonly code = 'PROBLEM_FIX_NOT_A_REPORT';
  constructor() {
    super('Only an open ticket of a type the automatic fix is set for can be solved this way');
  }
}

export class ProblemFixActiveError extends ConflictError {
  override readonly code = 'PROBLEM_FIX_ACTIVE';
  constructor() {
    super('This ticket already has a fix in progress');
  }
}

export class ProblemFixDailyLimitError extends BusinessRuleError {
  override readonly code = 'PROBLEM_FIX_DAILY_LIMIT';
  constructor() {
    super('The number of automatic fixes allowed for today is used up');
  }
}

export class ProblemFixSettingsInvalidError extends BusinessRuleError {
  override readonly code = 'PROBLEM_FIX_SETTINGS_INVALID';
  constructor(message: string) {
    super(message);
  }
}

export class ProblemFixDispatchFailedError extends BusinessRuleError {
  override readonly code = 'PROBLEM_FIX_DISPATCH_FAILED';
  constructor() {
    super('GitHub did not accept the request to start the fix; see the run for the reason');
  }
}

export class ProblemFixStateError extends ConflictError {
  override readonly code = 'PROBLEM_FIX_STATE';
  constructor(message: string) {
    super(message);
  }
}

/** «Dev and live» merges the fix into `main`; only a person holding `tickets.fix_live` may start such a run or choose that mode. That key is given to one named person only (never a role or a group) and only by someone who holds it, so in practice the owner alone. */
export class ProblemFixLiveForbiddenError extends ForbiddenError {
  override readonly code = 'PROBLEM_FIX_LIVE_FORBIDDEN';
  constructor() {
    super('Only a person holding tickets.fix_live (the owner) may run the automatic fix in «dev and live» mode (it merges into main)');
  }
}
