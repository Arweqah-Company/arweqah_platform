import { BusinessRuleError, ConflictError, ForbiddenError } from '../../../../common/domain/domain-error';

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

export class ProjectMemberExistsError extends ConflictError {
  override readonly code = 'PROJECT_MEMBER_EXISTS';
  constructor() {
    super('This person is already on the project team');
  }
}

export class ProjectMemberPersonUnknownError extends BusinessRuleError {
  override readonly code = 'PROJECT_MEMBER_PERSON_UNKNOWN';
  constructor() {
    super('The chosen person does not exist');
  }
}

export class ProjectMemberRoleUnknownError extends BusinessRuleError {
  override readonly code = 'PROJECT_MEMBER_ROLE_UNKNOWN';
  constructor() {
    super('The chosen role does not exist');
  }
}

export class ProjectKeyMissingError extends ForbiddenError {
  override readonly code = 'PROJECT_KEY_MISSING';
  constructor() {
    super('Your role in this project does not allow this');
  }
}

export class ProjectStageItemsLeftError extends BusinessRuleError {
  override readonly code = 'PROJECT_STAGE_ITEMS_LEFT';
  constructor(left: number) {
    super(`${left} item(s) of the current stage are neither done nor skipped`, { left });
  }
}

export class ProjectStageLastError extends BusinessRuleError {
  override readonly code = 'PROJECT_STAGE_LAST';
  constructor() {
    super('The project is already in its last stage');
  }
}

export class ProjectStageItemLockedError extends BusinessRuleError {
  override readonly code = 'PROJECT_STAGE_ITEM_LOCKED';
  constructor() {
    super('The item is locked until what it links to exists');
  }
}

export class ProjectStageExtraLinkError extends BusinessRuleError {
  override readonly code = 'PROJECT_STAGE_EXTRA_LINK_UNKNOWN';
  constructor() {
    super('The chosen document type does not exist');
  }
}

export class StakeholderEmailTakenError extends ConflictError {
  override readonly code = 'STAKEHOLDER_EMAIL_TAKEN';
  constructor() {
    super('This e-mail already belongs to a stakeholder of the project');
  }
}

export class StakeholderAccessStateError extends BusinessRuleError {
  override readonly code = 'STAKEHOLDER_ACCESS_STATE';
  constructor(message: string) {
    super(message);
  }
}

export class ProjectFileDocumentUnknownError extends BusinessRuleError {
  override readonly code = 'PROJECT_FILE_DOCUMENT_UNKNOWN';
  constructor() {
    super('The chosen document type does not exist');
  }
}

export class ProjectFileKindError extends BusinessRuleError {
  override readonly code = 'PROJECT_FILE_KIND';
  constructor() {
    super('A link has no preview or download here');
  }
}

export class ProjectRestoreConflictError extends ConflictError {
  override readonly code = 'PROJECT_RESTORE_CONFLICT';
  constructor() {
    super('Another stakeholder of the project now has this e-mail');
  }
}

export class ProjectPlanInvalidError extends BusinessRuleError {
  override readonly code: string;
  constructor(code: string, readonly row: number) {
    super(`The plan cannot be saved: ${code} at row ${row + 1}`, { row: row + 1 });
    this.code = code;
  }
}

export class ProjectPlanAssigneeError extends BusinessRuleError {
  override readonly code = 'PROJECT_PLAN_ASSIGNEE_NOT_MEMBER';
  constructor() {
    super('The person in charge must be a member of the project team');
  }
}

export class ProjectPlanItemNotLeafError extends BusinessRuleError {
  override readonly code = 'PROJECT_PLAN_ITEM_NOT_LEAF';
  constructor() {
    super('Only an item with nothing under it takes progress; a parent is calculated');
  }
}

export class ProjectPlanLockedError extends BusinessRuleError {
  override readonly code = 'PLN-10';
  constructor() {
    super('The baseline is sent for approval or approved: the dates and the structure of the plan are locked');
  }
}

export class ProjectBaselineStateError extends BusinessRuleError {
  override readonly code = 'PROJECT_BASELINE_STATE';
  constructor(action: string, state: string) {
    super(`The baseline cannot be “${action}” while it is “${state}”`, { action, state });
  }
}

export class ProjectBaselineReasonError extends BusinessRuleError {
  override readonly code = 'PROJECT_BASELINE_REASON_REQUIRED';
  constructor() {
    super('A reason is required to open the baseline again');
  }
}
