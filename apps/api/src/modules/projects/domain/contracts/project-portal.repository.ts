import type { TransactionContext } from '../../../../common/domain/transaction-context';
import type { OwnerLinkView } from '../types/project-owner-link.types';
import type { PortalActionView, PortalActionWrite, PortalPerson, PortalSessionView, PortalSessionWrite } from '../types/project-portal.types';

/** What the owner link's sign-in and sessions read and write. */
export abstract class ProjectPortalRepository {
  /** The link a token opens (by the sha256 of the token), or null. */
  abstract linkOfToken(tokenHash: string): Promise<OwnerLinkView | null>;
  /** A live stakeholder of the project by e-mail (ignoring case), with the state of their access. */
  abstract personByEmail(projectId: string, email: string): Promise<PortalPerson | null>;
  abstract person(projectId: string, stakeholderId: string): Promise<PortalPerson | null>;
  /** Counts a wrong password under a row lock; at `max` wrong ones the person is locked until `lockUntil`. A lock that already ended starts the count again. Returns the lock now in force, if any. */
  abstract registerFailure(stakeholderId: string, max: number, lockUntil: Date, now: Date): Promise<Date | null>;
  abstract registerSuccess(stakeholderId: string, now: Date): Promise<void>;
  /** The manager opens the lock before it ends. */
  abstract unlock(stakeholderId: string): Promise<void>;
  abstract createSession(data: PortalSessionWrite): Promise<void>;
  abstract session(id: string): Promise<PortalSessionView | null>;
  abstract touchSession(id: string, now: Date): Promise<void>;
  abstract endSession(id: string): Promise<void>;
  /** Records what an owner-party person did (rows are only added). */
  abstract addAction(data: PortalActionWrite, tx: TransactionContext): Promise<void>;
  /** When each request was last opened by this person (request id → time). */
  abstract readsOf(stakeholderId: string): Promise<Map<string, Date>>;
  /** The person opens a request: what the team did before `at` is no longer new for them. */
  abstract markRead(stakeholderId: string, requestId: string, at: Date): Promise<void>;
  /** The actions of a project, newest first. */
  abstract actions(projectId: string): Promise<PortalActionView[]>;
}
