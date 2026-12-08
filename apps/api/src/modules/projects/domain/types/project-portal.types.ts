/** What the owner link's sign-in needs to know about one stakeholder of a project. */
export interface PortalPerson {
  stakeholderId: string;
  projectId: string;
  name: string;
  email: string;
  /** `on` only while the access is granted. */
  access: 'on' | 'off';
  passwordHash: string | null;
  lockedUntil: Date | null;
}

export interface PortalSessionView {
  id: string;
  projectId: string;
  stakeholderId: string;
  lastSeenAt: Date;
  expiresAt: Date;
}

export interface PortalSessionWrite {
  id: string;
  projectId: string;
  stakeholderId: string;
  expiresAt: Date;
  ip: string | null;
  userAgent: string | null;
}

/** An action of an owner-party person, as it is stored: who (a snapshot of their name and e-mail), what, on which record, with what, from where. */
export interface PortalActionWrite {
  projectId: string;
  stakeholderId: string;
  name: string;
  email: string;
  action: string;
  targetKind: 'request' | 'change' | 'decision' | 'chat';
  targetId: string | null;
  payload: Record<string, string>;
  ip: string | null;
  userAgent: string | null;
}

export interface PortalActionView extends PortalActionWrite {
  id: string;
  createdAt: Date;
}
