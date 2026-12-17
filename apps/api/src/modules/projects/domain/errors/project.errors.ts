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

export class ProjectRequestClosedError extends BusinessRuleError {
  override readonly code = 'PROJECT_REQUEST_CLOSED';
  constructor() {
    super('The request is already done or cancelled');
  }
}

export class ProjectRequestTurnError extends BusinessRuleError {
  override readonly code = 'PROJECT_REQUEST_TURN';
  constructor(holder: string) {
    super('This step is not held by this side of the request', { holder });
  }
}

export class ProjectRequestRejectError extends BusinessRuleError {
  override readonly code = 'PROJECT_REQUEST_REJECT';
  constructor() {
    super('Only an approval waiting for the owner party can be rejected');
  }
}

export class ProjectRequestOriginError extends BusinessRuleError {
  override readonly code = 'PROJECT_REQUEST_ORIGIN';
  constructor() {
    super('This is only for a request that came from the owner party');
  }
}

export class ProjectRequestAssigneeError extends BusinessRuleError {
  override readonly code = 'PROJECT_REQUEST_ASSIGNEE';
  constructor() {
    super('The person in charge must be on the project team');
  }
}

export class ProjectRequestNotSharedError extends BusinessRuleError {
  override readonly code = 'PROJECT_REQUEST_NOT_SHARED';
  constructor() {
    super('The conversation exists only for a request shared with the owner party');
  }
}

export class ProjectChatMessageOwnError extends ForbiddenError {
  override readonly code = 'PROJECT_CHAT_MESSAGE_OWN';
  constructor() {
    super('Only the author can change this message');
  }
}

export class ProjectRequestMessageOwnError extends ForbiddenError {
  override readonly code = 'PROJECT_REQUEST_MESSAGE_OWN';
  constructor() {
    super('Only the author can change this message');
  }
}

export class ProjectBudgetDeliverableError extends BusinessRuleError {
  override readonly code = 'PROJECT_BUDGET_DELIVERABLE';
  constructor() {
    super('The budget goes on a deliverable of the project plan (the level under a stage)');
  }
}

export class ProjectBudgetItemError extends BusinessRuleError {
  override readonly code = 'PROJECT_BUDGET_ITEM';
  constructor() {
    super('Pick an item of the expense catalog that has nothing under it');
  }
}

export class ProjectBudgetDuplicateError extends ConflictError {
  override readonly code = 'PROJECT_BUDGET_DUPLICATE';
  constructor() {
    super('This item is already on the deliverable');
  }
}

export class ProjectBudgetInPlanError extends BusinessRuleError {
  override readonly code = 'PROJECT_BUDGET_IN_PLAN';
  constructor() {
    super('A deliverable with budget lines cannot be removed from the plan; delete its lines first');
  }
}

export class ProjectChangeStateError extends BusinessRuleError {
  override readonly code = 'PROJECT_CHANGE_STATE';
  constructor(status: string) {
    super('This change request cannot be done in its current status', { status });
  }
}

export class ProjectChangeDeliverableError extends BusinessRuleError {
  override readonly code = 'PROJECT_CHANGE_DELIVERABLE';
  constructor() {
    super('A change request touches deliverables of the project plan (the level under a stage)');
  }
}

export class ProjectContractExistsError extends ConflictError {
  override readonly code = 'PROJECT_CONTRACT_EXISTS';
  constructor() {
    super('The project already has a contract');
  }
}

export class ProjectNoContractError extends BusinessRuleError {
  override readonly code = 'PROJECT_NO_CONTRACT';
  constructor() {
    super('The project has no contract yet');
  }
}

export class ProjectPaymentDeliverableError extends BusinessRuleError {
  override readonly code = 'PROJECT_PAYMENT_DELIVERABLE';
  constructor() {
    super('A payment is tied to deliverables of the project plan (the level under a stage)');
  }
}

export class ProjectPaymentUnknownError extends BusinessRuleError {
  override readonly code = 'PROJECT_PAYMENT_UNKNOWN';
  constructor() {
    super('A payment in the list does not belong to this project');
  }
}

export class ProjectPaymentStepNotOpenError extends BusinessRuleError {
  override readonly code = 'PROJECT_PAYMENT_STEP_NOT_OPEN';
  constructor() {
    super('This step cannot be done now: the steps before it on the payment path are not done, or it is already done');
  }
}

export class ProjectPaymentStepFileError extends BusinessRuleError {
  override readonly code = 'PROJECT_PAYMENT_STEP_FILE';
  constructor() {
    super('An attaching step takes one file, and only an attaching step takes one');
  }
}

export class ProjectPaymentStepSkipError extends BusinessRuleError {
  override readonly code = 'PROJECT_PAYMENT_STEP_SKIP';
  constructor() {
    super('Only the optional step can be skipped');
  }
}

export class ProjectPaymentStepManualError extends BusinessRuleError {
  override readonly code = 'PROJECT_PAYMENT_STEP_MANUAL';
  constructor() {
    super('A step moved by hand is not taken back: move the payment to a stage instead');
  }
}

export class ProjectPaymentReviseError extends BusinessRuleError {
  override readonly code = 'PROJECT_PAYMENT_REVISE';
  constructor() {
    super('A change to the draft is asked for after it is issued and before the invoice is asked for');
  }
}

export class ProjectPaymentsNeedContractError extends BusinessRuleError {
  override readonly code = 'PROJECT_PAYMENTS_NEED_CONTRACT';
  constructor() {
    super('Payments are written in money: add the project contract (its value) first');
  }
}

export class ProjectPaymentsExceedContractError extends BusinessRuleError {
  override readonly code = 'PROJECT_PAYMENTS_EXCEED_CONTRACT';
  constructor() {
    super('The payments add up to more than the contract value');
  }
}

export class ProjectPaymentStartedError extends BusinessRuleError {
  override readonly code = 'PROJECT_PAYMENT_STARTED';
  constructor() {
    super('A payment whose billing path has started is not deleted: take its steps back first');
  }
}

export class ProjectChangeEmailStateError extends BusinessRuleError {
  override readonly code = 'PROJECT_CHANGE_EMAIL_STATE';
  constructor() {
    super('A draft change request is not sent to the client: send it for approval first');
  }
}

export class ProjectChangeEmailRecipientError extends BusinessRuleError {
  override readonly code = 'PROJECT_CHANGE_EMAIL_RECIPIENT';
  constructor() {
    super('The e-mail goes only to the client or to a stakeholder of this project');
  }
}

export class ProjectChangeEmailNothingToRetryError extends BusinessRuleError {
  override readonly code = 'PROJECT_CHANGE_EMAIL_NOTHING_TO_RETRY';
  constructor() {
    super('Every address of this e-mail already received it');
  }
}

export class OwnerLinkStateError extends BusinessRuleError {
  override readonly code = 'OWNER_LINK_STATE';
  constructor(message: string) {
    super(message);
  }
}

export class OwnerShareUnavailableError extends BusinessRuleError {
  override readonly code = 'OWNER_SHARE_UNAVAILABLE';
  constructor(section: string) {
    super(`The section «${section}» cannot be shared yet`);
  }
}

export class PortalMessageEmptyError extends BusinessRuleError {
  override readonly code = 'PORTAL_MESSAGE_EMPTY';
  constructor() {
    super('A message needs a text or a file');
  }
}

export class PortalRequestsNotAllowedError extends BusinessRuleError {
  override readonly code = 'PORTAL_REQUESTS_NOT_ALLOWED';
  constructor() {
    super('The project manager has not allowed requests from the owner party');
  }
}

export class OwnerInvitationPasswordMissingError extends BusinessRuleError {
  override readonly code = 'OWNER_INVITATION_PASSWORD_MISSING';
  constructor() {
    super('The message must hold the password variable, or the password must go in a separate message');
  }
}

export class OwnerInvitationRecipientError extends BusinessRuleError {
  override readonly code = 'OWNER_INVITATION_RECIPIENT';
  constructor() {
    super('An invitation goes only to stakeholders of this project');
  }
}

export class ProjectTargetOwnerError extends BusinessRuleError {
  override readonly code = 'PROJECT_TARGET_OWNER';
  constructor() {
    super('The owner must be a member of the project team');
  }
}

export class ProjectTargetPlannedError extends BusinessRuleError {
  override readonly code = 'PROJECT_TARGET_PLANNED';
  constructor() {
    super('A direct work needs a planned quantity above zero');
  }
}

export class ProjectTargetContributionError extends BusinessRuleError {
  override readonly code = 'PROJECT_TARGET_CONTRIBUTION';
  constructor(reason: 'manual_target' | 'has_achieved') {
    super(reason === 'manual_target' ? 'A manually measured target has indirect works only' : 'A work with an achieved quantity stays direct');
  }
}

export class ProjectTargetSourceError extends BusinessRuleError {
  override readonly code = 'PROJECT_TARGET_SOURCE';
  constructor(what: 'quantity' | 'measurement') {
    super(what === 'quantity' ? 'Only a direct work has a quantity to update' : 'Only a manually measured target takes measurements');
  }
}

export class ProjectTargetUnchangedError extends BusinessRuleError {
  override readonly code = 'PROJECT_TARGET_UNCHANGED';
  constructor() {
    super('The achieved quantity did not change');
  }
}

export class ProjectRecordTypeError extends BusinessRuleError {
  override readonly code = 'PROJECT_RECORD_TYPE';
  constructor() {
    super('A record keeps its kind; add a new record of the other kind instead');
  }
}

export class ProjectRecordRiskStateError extends BusinessRuleError {
  override readonly code = 'PROJECT_RECORD_RISK_STATE';
  constructor(reason: 'not_risk' | 'already_closed' | 'not_closed') {
    super(reason === 'not_risk' ? 'Only a risk can be closed' : reason === 'already_closed' ? 'The risk is already closed' : 'The risk is not closed');
  }
}

export class ProjectRecordDeliverableError extends BusinessRuleError {
  override readonly code = 'PROJECT_RECORD_DELIVERABLE';
  constructor() {
    super('The deliverable is not in the plan of this project');
  }
}

export class ProjectValueReasonRequiredError extends BusinessRuleError {
  override readonly code = 'PROJECT_VALUE_REASON_REQUIRED';
  constructor() {
    super('An agreed value changes only with a reason: an item of a change request, or an entry correction with a note');
  }
}

export class ProjectValueReasonInvalidError extends BusinessRuleError {
  override readonly code = 'PROJECT_VALUE_REASON_INVALID';
  constructor(why: string) {
    super(`This reason cannot be used: ${why}`);
  }
}

export class ProjectChangeExecutedError extends BusinessRuleError {
  override readonly code = 'PROJECT_CHANGE_EXECUTED';
  constructor() {
    super('A change request with an executed item cannot be cancelled');
  }
}

export class ProjectChangeItemRecordError extends BusinessRuleError {
  override readonly code = 'PROJECT_CHANGE_ITEM_RECORD';
  constructor() {
    super('A payment or a target of an item does not belong to this project');
  }
}

export class PortalDecisionAnsweredError extends BusinessRuleError {
  override readonly code = 'PROJECT_DECISION_ANSWERED';
  constructor() {
    super('This decision was already answered');
  }
}

export class ProjectReportIssuedError extends BusinessRuleError {
  override readonly code = 'PROJECT_REPORT_ISSUED';
  constructor() {
    super('An issued report is frozen; issue a corrected report instead');
  }
}

export class ProjectReportNotIssuedError extends BusinessRuleError {
  override readonly code = 'PROJECT_REPORT_NOT_ISSUED';
  constructor() {
    super('Only an issued report can be corrected or shared');
  }
}

export class ProjectReportSummaryError extends BusinessRuleError {
  override readonly code = 'PROJECT_REPORT_SUMMARY';
  constructor() {
    super('The period summary is required before the report is issued');
  }
}

export class ProjectReportCorrectionOpenError extends ConflictError {
  override readonly code = 'PROJECT_REPORT_CORRECTION_OPEN';
  constructor() {
    super('A correction of this report is already a draft');
  }
}

export class ProjectReportDefinitionError extends BusinessRuleError {
  override readonly code = 'PROJECT_REPORT_DEFINITION';
}

export class ProjectSavedReportNameTakenError extends ConflictError {
  override readonly code = 'PROJECT_SAVED_REPORT_NAME_TAKEN';
  constructor() {
    super('A saved report of this project already has this name');
  }
}
