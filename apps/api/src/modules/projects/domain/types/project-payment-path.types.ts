export interface PaymentStepView {
  paymentId: string;
  stepKey: string;
  doneBy: string | null;
  doneAt: Date;
  fileId: string | null;
  fileName: string | null;
  manual: boolean;
  skipped: boolean;
}

export interface PaymentStepWrite {
  stepKey: string;
  doneBy: string;
  fileId?: string | null;
  fileName?: string | null;
  manual?: boolean;
  skipped?: boolean;
}

export interface DraftRevisionView {
  reason: string;
  requestedBy: string | null;
  at: Date;
}
