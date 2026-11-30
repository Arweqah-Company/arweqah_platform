import { BusinessRuleError, NotFoundError } from '../../../common/domain/domain-error';

export class AuditEntryNotFoundError extends NotFoundError {
  constructor() {
    super('Audit entry');
  }
}

export class AuditEntryProtectedError extends BusinessRuleError {
  override readonly code = 'AUDIT_ENTRY_PROTECTED';
  constructor() {
    super('This entry records a deletion or a break of the chain and cannot be deleted');
  }
}
