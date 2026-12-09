import { BusinessRuleError, ConflictError } from '../../../../common/domain/domain-error';

export class ProjectDocumentNameTakenError extends ConflictError {
  override readonly code = 'PROJECT_DOCUMENT_NAME_TAKEN';
  constructor() {
    super('A document type with this name already exists in this main section');
  }
}

export class ProjectDocumentInUseError extends BusinessRuleError {
  override readonly code = 'PROJECT_DOCUMENT_IN_USE';
  constructor() {
    super('A document type that projects use cannot be deleted');
  }
}
