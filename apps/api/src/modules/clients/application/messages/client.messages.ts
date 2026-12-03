/** Audit action names of the clients module. Services use these constants, never inline strings. */
export const CLIENT_AUDIT = {
  created: 'client.created',
  updated: 'client.updated',
  deleted: 'client.deleted',
} as const;
