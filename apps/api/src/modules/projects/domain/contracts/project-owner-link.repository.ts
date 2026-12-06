import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { OwnerLinkSettingsWrite, OwnerLinkView, OwnerLinkWrite } from '../types/project-owner-link.types';

export abstract class ProjectOwnerLinkRepository {
  abstract find(projectId: string): Promise<OwnerLinkView | null>;
  /** Creates the project's link, or replaces the old one (a new token, active again, the settings kept). */
  abstract upsert(projectId: string, data: OwnerLinkWrite, tx: TransactionContext): Promise<void>;
  abstract disable(projectId: string, actorId: string, tx: TransactionContext): Promise<void>;
  abstract updateSettings(projectId: string, data: OwnerLinkSettingsWrite, tx: TransactionContext): Promise<void>;
  /** The sections shared as a whole. */
  abstract sharedSections(projectId: string): Promise<string[]>;
  /** Makes the shared sections exactly `sections`. */
  abstract replaceShares(projectId: string, sections: string[], actorId: string, tx: TransactionContext): Promise<void>;
}
