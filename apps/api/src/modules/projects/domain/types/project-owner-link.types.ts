/** The stored link without its token: the token travels only through `OwnerLinkSecret`. */
export interface OwnerLinkView {
  projectId: string;
  status: 'active' | 'disabled';
  expiresAt: Date;
  allowRequests: boolean;
  notifyEmail: boolean;
  createdBy: string | null;
  issuedAt: Date;
  tokenCipher: string;
}

export interface OwnerLinkWrite {
  tokenHash: string;
  tokenCipher: string;
  expiresAt: Date;
  createdBy: string;
}

export interface OwnerLinkSettingsWrite {
  allowRequests: boolean;
  notifyEmail: boolean;
  expiresAt: Date;
}

export interface InvitationRecipientView {
  stakeholderId: string;
  name: string;
  email: string;
  sent: boolean;
}

export interface OwnerInvitationWrite {
  projectId: string;
  subject: string;
  body: string;
  separatePassword: boolean;
  recipients: InvitationRecipientView[];
  status: 'sent' | 'partial' | 'failed';
  sentBy: string;
}

export interface OwnerInvitationView extends OwnerInvitationWrite {
  id: string;
  createdAt: Date;
}
