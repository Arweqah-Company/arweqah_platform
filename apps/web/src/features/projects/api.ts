import type { OwnerInvitationDto, OwnerInvitationPreviewDto, SendOwnerInvitationInput, OwnerLinkDto, OwnerLinkSettingsInput, OwnerSharesDto, OwnerSharesInput, ChangeEmailDto, ChangeEmailPreviewDto, SendChangeEmailInput, CompleteStepInput, PaymentPathDto, PrintDocumentDto, ReviseDraftInput, SetStageInput, ProjectContractPageDto, ProjectPaymentsPageDto, SavePaymentsInput, CostLevel, CostLevelRowDto, CostMonthRowDto, ProjectCostsDto, ProjectRequestMessageDto, ProjectRequestDto, BaselineActionInput, PlanDraftDto, SavePlanInput, PlanDto, DeletedItemDto, InvoiceSettingsDto, ProjectSettingsInput, ProjectFilesDto, StakeholderDto, StakeholderInput, StakeholderPasswordDto, MoveStageResultDto, ProjectStagesDto, SkipItemInput, UpsertStageListInput, AddMemberInput, EditMemberInput, PortfolioPersonDto, ProjectAccessDto, ProjectActivityDto, ProjectDto, ProjectOptionsDto, ProjectTeamDto, UpsertProjectInput } from '@arweqah-platform/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

const search = (query: Record<string, string | undefined>) => {
  const params = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v ? [[k, v]] : [])));
  return params.size ? `?${params.toString()}` : '';
};

/** The filters and the search go to the API (standing rule 2). */
export const useProjects = (query: Record<string, string | undefined>) => useQuery({ queryKey: ['projects', query], placeholderData: keepPreviousData, queryFn: () => apiClient.get<ProjectDto[]>(`/projects${search(query)}`) });
export const useProjectOptions = () => useQuery({ queryKey: ['project-options'], queryFn: () => apiClient.get<ProjectOptionsDto>('/projects/options') });
/** Everyone who can be named as a manager, for the import template's drop-down (the search box of the form asks for 30 at a time). */
export const useAllProjectPeople = () => useQuery({ queryKey: ['project-people', 'all'], staleTime: 60_000, queryFn: () => apiClient.get<PortfolioPersonDto[]>('/projects/people?limit=5000') });
export const useProjectPeople = (term: string, enabled: boolean) => useQuery({ queryKey: ['project-people', term], enabled, queryFn: () => apiClient.get<PortfolioPersonDto[]>(`/projects/people?q=${encodeURIComponent(term)}`) });

function useProjectMutation<TIn, TOut>(fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects'] }), client.invalidateQueries({ queryKey: ['project-options'] }), client.invalidateQueries({ queryKey: ['portfolios'] }), client.invalidateQueries({ queryKey: ['clients'] })]),
  });
}

export const useSaveProject = () => useProjectMutation(({ id, ...input }: UpsertProjectInput & { id?: string }) => (id ? apiClient.put<ProjectDto>(`/projects/${id}`, input) : apiClient.post<ProjectDto>('/projects', input)));
export const useDeleteProject = () => useProjectMutation((id: string) => apiClient.delete(`/projects/${id}`));

/** One project for its page (the hero and the details). */
export const useProject = (id: string | undefined) => useQuery({ queryKey: ['projects', 'one', id], enabled: !!id, queryFn: () => apiClient.get<ProjectDto>(`/projects/${id}`) });

/** What the signed-in person may do inside this project (the keys of their team role there). */
export const useProjectAccess = (id: string | undefined) => useQuery({ queryKey: ['projects', 'access', id], enabled: !!id, queryFn: () => apiClient.get<ProjectAccessDto>(`/projects/${id}/access`) });
export const useProjectTeam = (id: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'team', id], enabled, queryFn: () => apiClient.get<ProjectTeamDto>(`/projects/${id}/members`) });
export const useProjectActivity = (id: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'activity', id], enabled, queryFn: () => apiClient.get<ProjectActivityDto[]>(`/projects/${id}/activity`) });

/** A team change reads the team again, then the project log and the person's own access (they may have changed their own role) are read again. */
function useTeamMutation<TIn>(projectId: string, fn: (input: TIn) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      return Promise.all([client.invalidateQueries({ queryKey: ['projects', 'team', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'access', projectId] }), client.invalidateQueries({ queryKey: ['project-roles'] })]);
    },
  });
}

export const useAddMember = (projectId: string) => useTeamMutation(projectId, (input: AddMemberInput) => apiClient.post<ProjectTeamDto>(`/projects/${projectId}/members`, input));
export const useEditMember = (projectId: string) => useTeamMutation(projectId, ({ id, ...input }: EditMemberInput & { id: string }) => apiClient.put<ProjectTeamDto>(`/projects/${projectId}/members/${id}`, input));
export const useRemoveMember = (projectId: string) => useTeamMutation(projectId, (id: string) => apiClient.delete(`/projects/${projectId}/members/${id}`));

export const useProjectStages = (id: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'stages', id], enabled, queryFn: () => apiClient.get<ProjectStagesDto>(`/projects/${id}/stages`) });

/** A change to the stages reads them again, the project log, and the project itself (the current stage lives on it). */
function useStagesMutation<TIn, TOut = void>(projectId: string, fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'stages', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'one', projectId] })]),
  });
}

const stagesPath = (projectId: string) => `/projects/${projectId}/stages`;
export const useTickItem = (projectId: string) => useStagesMutation(projectId, ({ itemId, ticked }: { itemId: string; ticked: boolean }) => (ticked ? apiClient.put(`${stagesPath(projectId)}/items/${itemId}/tick`, {}) : apiClient.delete(`${stagesPath(projectId)}/items/${itemId}/tick`)));
export const useSkipItem = (projectId: string) => useStagesMutation(projectId, ({ itemId, skip, ...body }: { itemId: string; skip: boolean } & SkipItemInput) => (skip ? apiClient.put(`${stagesPath(projectId)}/items/${itemId}/skip`, body) : apiClient.delete(`${stagesPath(projectId)}/items/${itemId}/skip`)));
export const useSaveExtraItem = (projectId: string) => useStagesMutation(projectId, ({ id, ...input }: UpsertStageListInput & { id?: string }) => (id ? apiClient.put(`${stagesPath(projectId)}/extras/${id}`, input) : apiClient.post(`${stagesPath(projectId)}/extras`, input)));
export const useDeleteExtraItem = (projectId: string) => useStagesMutation(projectId, (id: string) => apiClient.delete(`${stagesPath(projectId)}/extras/${id}`));
export const useMoveStage = (projectId: string) => useStagesMutation(projectId, () => apiClient.post<MoveStageResultDto>(`${stagesPath(projectId)}/move`, {}));

export const useStakeholders = (projectId: string, query: Record<string, string | undefined>, enabled: boolean) => useQuery({ queryKey: ['projects', 'stakeholders', projectId, query], enabled, placeholderData: keepPreviousData, queryFn: () => apiClient.get<StakeholderDto[]>(`/projects/${projectId}/stakeholders${search(query)}`) });

function useStakeholderMutation<TIn, TOut>(projectId: string, fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'stakeholders', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]) });
}

const holders = (projectId: string) => `/projects/${projectId}/stakeholders`;
export const useSaveStakeholder = (projectId: string) => useStakeholderMutation(projectId, ({ id, ...input }: StakeholderInput & { id?: string }) => (id ? apiClient.put<StakeholderDto>(`${holders(projectId)}/${id}`, input) : apiClient.post<StakeholderDto>(holders(projectId), input)));
export const useDeleteStakeholder = (projectId: string) => useStakeholderMutation(projectId, (id: string) => apiClient.delete(`${holders(projectId)}/${id}`));
export const useGrantAccess = (projectId: string) => useStakeholderMutation(projectId, (id: string) => apiClient.post<StakeholderPasswordDto>(`${holders(projectId)}/${id}/access`, {}));
export const useRegeneratePassword = (projectId: string) => useStakeholderMutation(projectId, (id: string) => apiClient.post<StakeholderPasswordDto>(`${holders(projectId)}/${id}/password`, {}));
export const useUnlockStakeholder = (projectId: string) => useStakeholderMutation(projectId, (id: string) => apiClient.post<StakeholderDto>(`${holders(projectId)}/${id}/unlock`, {}));
export const useRevokeAccess = (projectId: string) => useStakeholderMutation(projectId, (id: string) => apiClient.delete(`${holders(projectId)}/${id}/access`));

export const useProjectFiles = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'files', projectId], enabled, queryFn: () => apiClient.get<ProjectFilesDto>(`/projects/${projectId}/files`) });

function useFilesMutation<TIn>(projectId: string, fn: (input: TIn) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'files', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'stages', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]) });
}

/** What the add window sends: a file (uploaded first, then attached by its id) and / or a link, under one document type. */
export interface AddFilesInput {
  code: string;
  file: File | null;
  url: string;
}

async function addEntries(projectId: string, { code, file, url }: AddFilesInput): Promise<number> {
  const path = `/projects/${projectId}/files/documents/${code}`;
  let added = 0;
  if (file) {
    const form = new FormData();
    form.append('file', file);
    const stored = await apiClient.post<{ id: string }>('/files', form);
    await apiClient.post(path, { fileId: stored.id });
    added += 1;
  }
  if (url.trim()) {
    await apiClient.post(path, { url: url.trim() });
    added += 1;
  }
  return added;
}

export const useAddFiles = (projectId: string) => useFilesMutation(projectId, (input: AddFilesInput) => addEntries(projectId, input));
export const useDeleteFileEntry = (projectId: string) => useFilesMutation(projectId, (entryId: string) => apiClient.delete(`/projects/${projectId}/files/entries/${entryId}`));

/** The last plan level and the hidden sections: saved, then the project is read again (the tab bar follows it). */
export function useSaveProjectSettings(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ProjectSettingsInput) => apiClient.put(`/projects/${projectId}/settings`, input),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'one', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]),
  });
}

export const useInvoiceSettings = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'invoice', projectId], enabled, queryFn: () => apiClient.get<InvoiceSettingsDto>(`/projects/${projectId}/invoice-settings`) });
export function useSaveInvoiceSettings(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: InvoiceSettingsDto) => apiClient.put<InvoiceSettingsDto>(`/projects/${projectId}/invoice-settings`, input),
    onSuccess: (saved) => {
      client.setQueryData(['projects', 'invoice', projectId], saved);
      return client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] });
    },
  });
}

export const useDeletedItems = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'deleted', projectId], enabled, queryFn: () => apiClient.get<DeletedItemDto[]>(`/projects/${projectId}/deleted`) });
export function useRestoreItem(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id }: Pick<DeletedItemDto, 'kind' | 'id'>) => apiClient.post(`/projects/${projectId}/deleted/${kind}/${id}/restore`, {}),
    onSuccess: () => Promise.all(['deleted', 'files', 'stakeholders', 'activity', 'stages'].map((k) => client.invalidateQueries({ queryKey: ['projects', k, projectId] }))),
  });
}

/** «Required» of one document type for this project only. */
export const useSetRequired = (projectId: string) => useFilesMutation(projectId, ({ code, required }: { code: string; required: boolean }) => apiClient.put(`/projects/${projectId}/files/documents/${code}/required`, { required }));

export const usePlan = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'plan', projectId], enabled, queryFn: () => apiClient.get<PlanDto>(`/projects/${projectId}/plan`) });

/** The progress of one item with nothing under it: saved at once; the answer is the plan with its totals. */
export function useSetPlanProgress(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, progress }: { itemId: string; progress: number }) => apiClient.put<PlanDto>(`/projects/${projectId}/plan/items/${itemId}/progress`, { progress }),
    onSuccess: (plan) => {
      client.setQueryData(['projects', 'plan', projectId], plan);
      return client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] });
    },
  });
}

/** One step of the baseline cycle (set, submit, approve, reopen with a reason); the answer is the plan. */
export function useBaselineAction(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: BaselineActionInput) => apiClient.post<PlanDto>(`/projects/${projectId}/plan/baseline`, input),
    onSuccess: (plan) => {
      client.setQueryData(['projects', 'plan', projectId], plan);
      return client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] });
    },
  });
}

export const usePlanDraft = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'plan-draft', projectId], enabled, queryFn: async () => (await apiClient.get<PlanDraftDto | null>(`/projects/${projectId}/plan/draft`)) ?? null });

/** Saving the plan publishes it (and deletes the draft); saving a draft keeps it apart; both read the plan and the draft again. */
export function usePlanSaves(projectId: string) {
  const client = useQueryClient();
  const refresh = () => Promise.all(['plan', 'plan-draft', 'activity'].map((k) => client.invalidateQueries({ queryKey: ['projects', k, projectId] })));
  const publish = useMutation({ mutationFn: (input: SavePlanInput) => apiClient.put<PlanDto>(`/projects/${projectId}/plan`, input), onSuccess: refresh });
  const saveDraft = useMutation({ mutationFn: (input: SavePlanInput) => apiClient.put<PlanDraftDto | null>(`/projects/${projectId}/plan/draft`, input), onSuccess: refresh });
  const deleteDraft = useMutation({ mutationFn: () => apiClient.delete(`/projects/${projectId}/plan/draft`), onSuccess: refresh });
  return { publish, saveDraft, deleteDraft };
}

/** The requests of a project; the screen asks again every half minute so a change by the owner party or a colleague shows without a reload. */
export const useProjectRequests = (projectId: string) => useQuery({ queryKey: ['projects', 'requests', projectId], refetchInterval: 30_000, queryFn: () => apiClient.get<ProjectRequestDto[]>(`/projects/${projectId}/requests`) });

/** One call on a request (`POST`/`PUT` with a body, or a `DELETE`); the list and the project log are read again. */
export function useRequestCall(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, path = '', method = 'post', body }: { id?: string; path?: string; method?: 'post' | 'put' | 'delete'; body?: unknown }) => {
      const url = `/projects/${projectId}/requests${id ? `/${id}` : ''}${path}`;
      return method === 'delete' ? apiClient.delete(url) : method === 'put' ? apiClient.put<unknown>(url, body) : apiClient.post<unknown>(url, body);
    },
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'requests', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]),
  });
}

/** The budget lines of a project with the figures, the deliverables and the catalog items a line may pick. */
export const useProjectCosts = (projectId: string) => useQuery({ queryKey: ['projects', 'costs', projectId], queryFn: () => apiClient.get<ProjectCostsDto>(`/projects/${projectId}/costs`) });
/** The spending-items statistics at one catalog level, and the months table. */
export const useCostStats = (projectId: string, level: CostLevel, enabled: boolean) => useQuery({ queryKey: ['projects', 'costs', projectId, 'stats', level], enabled, queryFn: () => apiClient.get<CostLevelRowDto[]>(`/projects/${projectId}/costs/stats?level=${level}`) });
export const useCostMonths = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'costs', projectId, 'months'], enabled, queryFn: () => apiClient.get<CostMonthRowDto[]>(`/projects/${projectId}/costs/months`) });

/** One write on the budget lines (add several, edit one, delete one); every costs read is asked again, and the project log. */
export function useCostCall(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ lineId, method, body }: { lineId?: string; method: 'post' | 'put' | 'delete'; body?: unknown }) => {
      const url = `/projects/${projectId}/costs/lines${lineId ? `/${lineId}` : ''}`;
      return method === 'delete' ? apiClient.delete(url) : method === 'put' ? apiClient.put<unknown>(url, body) : apiClient.post<unknown>(url, body);
    },
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'costs', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] }), client.invalidateQueries({ queryKey: ['expense-items'] })]),
  });
}

/** The contract tab's data: the contract, its figures and the change requests. */
export const useProjectContract = (projectId: string) => useQuery({ queryKey: ['projects', 'contract', projectId], queryFn: () => apiClient.get<ProjectContractPageDto>(`/projects/${projectId}/contract`) });

export const useProjectPayments = (projectId: string) => useQuery({ queryKey: ['projects', 'payments', projectId], queryFn: () => apiClient.get<ProjectPaymentsPageDto>(`/projects/${projectId}/payments`) });

/** Saves the whole list of payments; the payments page and the project log are read again. */
export function useSavePayments(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SavePaymentsInput) => apiClient.put<unknown>(`/projects/${projectId}/payments`, body),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'payments', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]),
  });
}

/** The billing path of one payment: its stages, steps and who may do what. */
export const usePaymentPath = (projectId: string, paymentId: string) => useQuery({ queryKey: ['projects', 'payment-path', projectId, paymentId], queryFn: () => apiClient.get<PaymentPathDto>(`/projects/${projectId}/payments/${paymentId}/path`) });

/** The data of the printable draft or invoice of one payment. */
export const usePaymentDocument = (projectId: string, paymentId: string, kind: 'draft' | 'invoice') => useQuery({ queryKey: ['projects', 'payment-document', projectId, paymentId, kind], queryFn: () => apiClient.get<PrintDocumentDto>(`/projects/${projectId}/payments/${paymentId}/print/${kind}`) });

type PathAction = { kind: 'complete'; step: string; body: CompleteStepInput } | { kind: 'undo'; step: string } | { kind: 'revise'; body: ReviseDraftInput } | { kind: 'stage'; body: SetStageInput };

/** One write on a payment's path (do a step, take it back, ask for a change to the draft, move to a stage); the path, the payments table and the project log are read again. */
export function usePathCall(projectId: string, paymentId: string) {
  const client = useQueryClient();
  const base = `/projects/${projectId}/payments/${paymentId}`;
  return useMutation({
    mutationFn: (a: PathAction) => {
      if (a.kind === 'complete') return apiClient.post<unknown>(`${base}/steps/${a.step}`, a.body);
      if (a.kind === 'undo') return apiClient.delete(`${base}/steps/${a.step}`);
      return a.kind === 'revise' ? apiClient.post<unknown>(`${base}/draft-revision`, a.body) : apiClient.put<unknown>(`${base}/stage`, a.body);
    },
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'payment-path', projectId, paymentId] }), client.invalidateQueries({ queryKey: ['projects', 'payments', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]),
  });
}

/** One write on the contract or its change requests; the contract page, the projects list and the project log are read again. */
export function useContractCall(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: 'post' | 'put' | 'delete'; body?: unknown }) => {
      const url = `/projects/${projectId}${path}`;
      return method === 'delete' ? apiClient.delete(url) : method === 'put' ? apiClient.put<unknown>(url, body) : apiClient.post<unknown>(url, body);
    },
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'contract', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] }), client.invalidateQueries({ queryKey: ['projects'] })]),
  });
}

/** What the «email to the client» window opens with: the people it can go to and the default subject and message. */
export const useChangeEmailPreview = (projectId: string, changeId: string) => useQuery({ queryKey: ['projects', 'change-email-preview', projectId, changeId], queryFn: () => apiClient.get<ChangeEmailPreviewDto>(`/projects/${projectId}/changes/${changeId}/email-preview`) });

/** The e-mails already sent for one change request (needs the e-mail log key). */
export const useChangeEmails = (projectId: string, changeId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'change-emails', projectId, changeId], enabled, queryFn: () => apiClient.get<ChangeEmailDto[]>(`/projects/${projectId}/changes/${changeId}/emails`) });

/** Sending a change request by e-mail, or sending a failed one again; the list of e-mails, the contract tab and the project log are read again. */
export function useChangeEmailCall(projectId: string, changeId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { send: SendChangeEmailInput } | { retry: string }) => ('send' in input ? apiClient.post<ChangeEmailDto>(`/projects/${projectId}/changes/${changeId}/emails`, input.send) : apiClient.post<ChangeEmailDto>(`/projects/${projectId}/changes/${changeId}/emails/${input.retry}/retry`)),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'change-emails', projectId, changeId] }), client.invalidateQueries({ queryKey: ['projects', 'contract', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'files', projectId] })]),
  });
}

/** The owner link of a project (status, address, behaviour); only for a team role that holds the tab key. */
export const useOwnerLink = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'owner-link', projectId], enabled, queryFn: () => apiClient.get<OwnerLinkDto>(`/projects/${projectId}/owner-link`) });

/** One call on the link: create it, disable it or save its behaviour; the link, the shares and the project log are read again. */
export function useOwnerLinkCall(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { create: true } | { disable: true } | { settings: OwnerLinkSettingsInput }) => {
      if ('create' in input) return apiClient.post<OwnerLinkDto>(`/projects/${projectId}/owner-link`);
      if ('disable' in input) return apiClient.post<OwnerLinkDto>(`/projects/${projectId}/owner-link/disable`);
      return apiClient.put<OwnerLinkDto>(`/projects/${projectId}/owner-link/settings`, input.settings);
    },
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'owner-link', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]),
  });
}

/** The ten sections and which of them are shared with the owner party. */
export const useOwnerShares = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'owner-shares', projectId], enabled, queryFn: () => apiClient.get<OwnerSharesDto>(`/projects/${projectId}/owner-link/shares`) });

export function useSetOwnerShares(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: OwnerSharesInput) => apiClient.put<OwnerSharesDto>(`/projects/${projectId}/owner-link/shares`, input),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'owner-shares', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]),
  });
}

/** The conversation of one request (team side); asked again every half minute. */
export const useRequestMessages = (projectId: string, requestId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'request-messages', projectId, requestId], enabled, refetchInterval: 30_000, queryFn: () => apiClient.get<ProjectRequestMessageDto[]>(`/projects/${projectId}/requests/${requestId}/messages`) });

/** One call on the conversation (write, edit, delete, like); the messages are read again. */
export function useMessageCall(projectId: string, requestId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, path = '', method = 'post', body }: { id?: string; path?: string; method?: 'post' | 'put' | 'delete'; body?: unknown }) => {
      const url = `/projects/${projectId}/requests/${requestId}/messages${id ? `/${id}` : ''}${path}`;
      return method === 'delete' ? apiClient.delete(url) : method === 'put' ? apiClient.put<unknown>(url, body) : apiClient.post<unknown>(url, body);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['projects', 'request-messages', projectId, requestId] }),
  });
}

/** The invitation e-mail to the owner party: the window's start (people, default message), what was sent before, and sending (each person gets a new password; the stakeholders, the log and the access counts are read again). */
export const useOwnerInvitationPreview = (projectId: string) => useQuery({ queryKey: ['projects', 'owner-invitation-preview', projectId], queryFn: () => apiClient.get<OwnerInvitationPreviewDto>(`/projects/${projectId}/owner-link/invitations/preview`) });
export const useOwnerInvitations = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'owner-invitations', projectId], enabled, queryFn: () => apiClient.get<OwnerInvitationDto[]>(`/projects/${projectId}/owner-link/invitations`) });

export function useSendOwnerInvitation(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SendOwnerInvitationInput) => apiClient.post<OwnerInvitationDto>(`/projects/${projectId}/owner-link/invitations`, input),
    onSuccess: () => Promise.all(['owner-invitations', 'stakeholders', 'owner-link', 'activity'].map((key) => client.invalidateQueries({ queryKey: ['projects', key, projectId] }))),
  });
}
