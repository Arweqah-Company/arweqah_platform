export interface PaymentView {
  id: string;
  projectId: string;
  position: number;
  name: string;
  percent: number;
  dueOn: string | null;
  deliverableIds: string[];
}

export interface PaymentWrite {
  /** An existing payment to keep, or none for a new one. */
  id?: string;
  name: string;
  percent: number;
  dueOn: string | null;
  deliverableIds: string[];
}
