import { BusinessRuleError, ConflictError } from '../../../../common/domain/domain-error';

export class StageItemNameTakenError extends ConflictError {
  override readonly code = 'STAGE_ITEM_NAME_TAKEN';
  constructor() {
    super('This stage already has an item with this name');
  }
}

export class StageItemDocumentUnknownError extends BusinessRuleError {
  override readonly code = 'STAGE_ITEM_DOCUMENT_UNKNOWN';
  constructor() {
    super('The linked document type does not exist');
  }
}
