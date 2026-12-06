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
