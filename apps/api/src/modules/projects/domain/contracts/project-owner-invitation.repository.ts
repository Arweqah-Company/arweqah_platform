import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { OwnerInvitationView, OwnerInvitationWrite } from '../types/project-owner-link.types';

export abstract class ProjectOwnerInvitationRepository {
  abstract add(data: OwnerInvitationWrite, tx: TransactionContext): Promise<string>;
  /** The invitations of a project, newest first. */
  abstract list(projectId: string): Promise<OwnerInvitationView[]>;
}
