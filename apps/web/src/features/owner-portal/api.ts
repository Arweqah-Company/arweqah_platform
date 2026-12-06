import type { ApiErrorBody, PortalFilesDto, PortalLoginInput, PortalMeDto, PortalPaymentsDto, PortalPlanDto, PortalRequestDto, PortalRequestRowDto, PortalSummaryDto } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** A failed call to the portal: the status is enough (401 = not signed in or wrong details, 429 = locked or too many tries). */
export class PortalError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}

const BASE = import.meta.env.VITE_API_URL ?? '/api';

/**
 * The portal talks to its own door with its own cookie, so it does not go through the employees' client: a wrong password (401) must not look like «your session ended» and send a visitor to the employees' sign-in.
 */
async function portalCall<T>(token: string, path: string, method: 'GET' | 'POST', body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}/portal/${encodeURIComponent(token)}${path}`, { method, credentials: 'include', ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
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
export const usePortalFiles = (token: string) => usePortalRead<PortalFilesDto>(token, 'files');
export const usePortalRequests = (token: string) => usePortalRead<PortalRequestRowDto[]>(token, 'requests');
export const usePortalRequest = (token: string, id: string) => usePortalRead<PortalRequestDto>(token, `requests/${id}`);

/** The address a file of the portal downloads from (the cookie goes with it). */
export const portalFileUrl = (token: string, path: string): string => `${BASE}/portal/${encodeURIComponent(token)}/${path}`;

/** What a person of the owner party does (answer a step, accept, reject with a reason…); every read of the portal is fetched again afterwards. */
export function usePortalAct(token: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => portalCall<{ id?: string } | undefined>(token, `/${path}`, 'POST', body ?? {}),
    onSuccess: () => client.invalidateQueries({ queryKey: ['portal', token] }),
  });
}
