import { useProjectAccess } from '../api';

/** The keys of the signed-in person's team role in one project (`projects.<section>.<action>`). Only a hint for the screen: the API checks every key. */
export function useProjectKeys(projectId: string) {
  const access = useProjectAccess(projectId);
  const keys = new Set(access.data?.keys ?? []);
  return { can: (key: string) => keys.has(key), ready: !!access.data, member: access.data?.member === true, roleName: access.data?.roleName ?? null };
}
