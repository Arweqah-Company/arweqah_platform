export interface PaymentView {
  id: string;
  projectId: string;
  position: number;
  name: string;
  percent: number;
  /** Null for a payment saved by percent on a project with no contract value. */
  amount: number | null;
  dueOn: string | null;
  deliverableIds: string[];
}

export interface PaymentWrite {
  /** An existing payment to keep, or none for a new one. */
  id?: string;
  name: string;
  amount: number;
  /** The share of the contract value, worked out by the service from `amount`. */
  percent: number;
  dueOn: string | null;
  deliverableIds: string[];
}
