import { BusinessRuleError, ConflictError } from '../../../../common/domain/domain-error';

export class ClientNameTakenError extends ConflictError {
  override readonly code = 'CLIENT_NAME_TAKEN';
  constructor() {
    super('A client with this name already exists');
  }
}

export class ClientInUseError extends BusinessRuleError {
  override readonly code = 'CLIENT_IN_USE';
  constructor() {
    super('A client with projects cannot be deleted: move its projects to another client first');
  }
}
