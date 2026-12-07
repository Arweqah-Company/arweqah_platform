import type { StakeholderAccess, StakeholderInput } from '@arweqah-platform/shared';

export interface StakeholderView {
  id: string;
  projectId: string;
  name: string;
  email: string;
  phone: string | null;
  access: StakeholderAccess;
  lastLoginAt: Date | null;
  lockedUntil: Date | null;
  createdAt: Date;
}

export type StakeholderWrite = StakeholderInput;

/** Who changed an access and to what; the password is already hashed. */
export interface AccessChange {
  stakeholderId: string;
  actorId: string;
  status: 'on' | 'off';
  passwordHash: string | null;
}
