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
