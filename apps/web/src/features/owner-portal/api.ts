import type { ApiErrorBody, PortalDecisionsDto, PortalFilesDto, PortalLoginInput, PortalMeDto, PortalMessageDto, PortalPaymentsDto, PortalPlanDto, PortalReportsDto, PortalChatsDto, PortalRisksDto, PortalTargetsDto, PortalPreviewPersonDto, PortalRequestDto, PortalRequestRowDto, PortalSummaryDto } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import i18n from 'i18next';
import { toast } from 'sonner';

/** A failed call to the portal: the status is enough (401 = not signed in or wrong details, 429 = locked or too many tries). */
export class PortalError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}

const BASE = import.meta.env.VITE_API_URL ?? '/api';

/** What every portal screen is given: the secret link of the owner party, or `preview:<projectId>` when the team looks at it (the same reads through the team's own door; actions are only simulated). */
export const previewDoor = (projectId: string, as?: string): string => `preview:${projectId}${as ? `:${as}` : ''}`;
const previewOf = (door: string): string | null => (door.startsWith('preview:') ? (door.slice('preview:'.length).split(':')[0] ?? null) : null);
/** The person the team chose to look as (their «new» marks and name), when the door is a preview. */
const previewAs = (door: string): string | null => (door.startsWith('preview:') ? (door.split(':')[2] ?? null) : null);
const doorBase = (door: string): string => {
  const project = previewOf(door);
  return project ? `${BASE}/projects/${encodeURIComponent(project)}/owner-preview` : `${BASE}/portal/${encodeURIComponent(door)}`;
};

/** The body of a call: nothing, a form with files (the browser sets its type), or JSON. */
const initOf = (body: unknown): RequestInit => (body === undefined ? {} : body instanceof FormData ? { body } : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/**
 * The portal talks to its own door with its own cookie, so it does not go through the employees' client: a wrong password (401) must not look like «your session ended» and send a visitor to the employees' sign-in.
 */
async function portalCall<T>(token: string, path: string, method: 'GET' | 'POST', body?: unknown): Promise<T> {
  const as = method === 'GET' ? previewAs(token) : null;
  const res = await fetch(`${doorBase(token)}${path}${as ? `?as=${encodeURIComponent(as)}` : ''}`, { method, credentials: 'include', ...initOf(body) });
  if (res.status === 204) return undefined as T;
  const data: unknown = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  if (!res.ok) throw new PortalError(res.status, (data as Partial<ApiErrorBody> | null)?.code ?? 'ERROR');
  return data as T;
}

const ME = (token: string) => ['portal', token, 'me'] as const;

/** Who is signed in to this link; a 401 simply means «show the sign-in» (no retry, no error page). */
export const usePortalMe = (token: string) => useQuery({ queryKey: ME(token), retry: false, staleTime: 60_000, queryFn: () => portalCall<PortalMeDto>(token, '/me', 'GET') });

export function usePortalLogin(token: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: PortalLoginInput) => portalCall<PortalMeDto>(token, '/login', 'POST', input),
    onSuccess: (me) => client.setQueryData(ME(token), me),
  });
}

export function usePortalLogout(token: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => portalCall<void>(token, '/logout', 'POST'),
    onSettled: () => client.removeQueries({ queryKey: ['portal', token] }),
  });
}

/** A read of the owner party's portal (summary or one tab); it never retries a 401 (the sign-in shows instead). */
function usePortalRead<T>(token: string, path: string, enabled = true) {
  return useQuery({ queryKey: ['portal', token, path], enabled, retry: false, queryFn: () => portalCall<T>(token, `/${path}`, 'GET') });
}

export const usePortalSummary = (token: string) => usePortalRead<PortalSummaryDto>(token, 'summary');
export const usePortalPlan = (token: string) => usePortalRead<PortalPlanDto>(token, 'plan');
export const usePortalPayments = (token: string) => usePortalRead<PortalPaymentsDto>(token, 'payments');
export const usePortalRisks = (token: string) => usePortalRead<PortalRisksDto>(token, 'risks');
export const usePortalDecisions = (token: string) => usePortalRead<PortalDecisionsDto>(token, 'decisions');
export const usePortalReports = (token: string) => usePortalRead<PortalReportsDto>(token, 'reports');
export const usePortalChats = (token: string) => usePortalRead<PortalChatsDto>(token, 'chats');
export const usePortalTargets = (token: string) => usePortalRead<PortalTargetsDto>(token, 'targets');
export const usePortalFiles = (token: string) => usePortalRead<PortalFilesDto>(token, 'files');
export const usePortalRequests = (token: string) => usePortalRead<PortalRequestRowDto[]>(token, 'requests');
export const usePortalMessages = (token: string, id: string) => usePortalRead<PortalMessageDto[]>(token, `requests/${id}/messages`);
export const usePortalPreviewPeople = (projectId: string) => usePortalRead<PortalPreviewPersonDto[]>(previewDoor(projectId), 'people');
export const usePortalRequest = (token: string, id: string) => usePortalRead<PortalRequestDto>(token, `requests/${id}`);

/** The address a file of the portal downloads from (the cookie goes with it). */
/** The path (under /api) of a file of the portal, for the preview window; the download address is `portalFileUrl`. */
export const portalFilePath = (token: string, path: string): string => {
  const project = previewOf(token);
  return project ? `/projects/${encodeURIComponent(project)}/owner-preview/${path}` : `/portal/${encodeURIComponent(token)}/${path}`;
};
export const portalFileUrl = (token: string, path: string): string => `${doorBase(token)}/${path}`;

/** What a person of the owner party does (answer a step, accept, reject with a reason…); every read of the portal is fetched again afterwards. */
export function usePortalAct(token: string) {
  const client = useQueryClient();
  return useMutation({
    // In a preview nothing is sent: the team sees the screens work, and the data stays as it is.
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => (previewOf(token) ? Promise.resolve(undefined) : portalCall<{ id?: string } | undefined>(token, `/${path}`, 'POST', body ?? {})),
    onSuccess: () => (previewOf(token) ? toast.info(i18n.t('owner-portal:preview.simulated')) : client.invalidateQueries({ queryKey: ['portal', token] })),
  });
}
