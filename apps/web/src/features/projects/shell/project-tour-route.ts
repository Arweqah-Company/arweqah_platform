import type { ProjectDto } from '@arweqah-platform/shared';
import { apiClient } from '@/core/api/api-client';

const KEEP_MS = 60_000;
let cached: { at: number; id: Promise<string | null> } | null = null;

/** The first project this person can open: the welcome tour shows a project's tabs on a real one. */
function firstProjectId(): Promise<string | null> {
  if (cached && Date.now() - cached.at < KEEP_MS) return cached.id;
  const id = apiClient.get<ProjectDto[]>('/projects').then((rows) => rows[0]?.id ?? null);
  cached = { at: Date.now(), id };
  id.catch(() => { cached = null; });
  return id;
}

/** For a tour step: the address of a tab of the first project (`''` = the overview), or `null` when the person has no project (the step is then left out). */
export const projectTabRoute = (tab: string) => async (): Promise<string | null> => {
  const id = await firstProjectId();
  return id ? `/projects/${id}${tab ? `/${tab}` : ''}` : null;
};

/** For tests: forgets the project found earlier. */
export const forgetTourProject = (): void => { cached = null; };
