import type { ProjectDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, Dialog, DialogFooter, SaveBar } from '@/shared/ui';
import { useProjectOptions, useSaveProject } from './api';
import { useValueReason, ValueReasonField } from './shell/value-reason/value-reason-field';
import { contractFormOf, contractProblem, EMPTY_CONTRACT, toContractInput } from './project-contract';
import { ProjectFields, type ProjectForm } from './project-fields';

type Translate = (key: string, options?: Record<string, unknown>) => string;

const CONTRACT_MESSAGE = { needsValue: 'contractNeedsValue', needsNumber: 'contractNeedsNumber', invalidValue: 'contractValueInvalid' } as const;

/** What is wrong with the form now, field by field (the same rules the save button used to wait for). */
function formErrors(f: ProjectForm, reasonMissing: boolean, t: Translate, tc: Translate): Record<string, string | undefined> {
  const problem = contractProblem(f);
  const contractMessage = problem ? t(CONTRACT_MESSAGE[problem]) : undefined;
  return {
    name: f.name.trim().length < 2 ? tc('validation.minLength', { min: 2 }) : undefined,
    endDate: f.startDate && f.endDate && f.endDate < f.startDate ? t('endBeforeStart') : undefined,
    contractNo: problem === 'needsNumber' ? contractMessage : undefined,
    contractValue: problem === 'needsValue' || problem === 'invalidValue' ? contractMessage : undefined,
    reason: reasonMissing ? t('valueReasonNeeded') : undefined,
  };
}

const EMPTY_FORM: ProjectForm = { name: '', zohoCode: '', managerUserId: '', portfolioId: '', clientId: '', startDate: '', endDate: '', ...EMPTY_CONTRACT };

const fromProject = (p: ProjectDto): ProjectForm => ({ name: p.name, zohoCode: p.zohoCode ?? '', managerUserId: p.manager?.userId ?? '', portfolioId: p.portfolio?.id ?? '', clientId: p.client?.id ?? '', startDate: p.startDate ?? '', endDate: p.endDate ?? '', ...contractFormOf(p.contract) });

const initialForm = (p: ProjectDto | null): ProjectForm => (p ? fromProject(p) : EMPTY_FORM);

/** The agreed values of an existing project this edit changes (the contract value, the end date once set): they need a reason (FR-275). */
function changedValues(project: ProjectDto | null, f: ProjectForm): Array<'contract_value' | 'contract_end'> {
  if (!project) return [];
  const out: Array<'contract_value' | 'contract_end'> = [];
  if (project.contract && f.contractValue.trim() !== '' && Number(f.contractValue) !== project.contract.value) out.push('contract_value');
  if (project.endDate && f.endDate !== project.endDate) out.push('contract_end');
  return out;
}

const orNull = (v: string) => v.trim() || null;

/** What the form sends: empty boxes become «nothing chosen». */
const toInput = (f: ProjectForm) => ({ name: f.name.trim(), zohoCode: orNull(f.zohoCode), managerUserId: orNull(f.managerUserId), portfolioId: orNull(f.portfolioId), clientId: orNull(f.clientId), startDate: orNull(f.startDate), endDate: orNull(f.endDate), contract: toContractInput(f) });

function useProjectForm(project: ProjectDto | null, close: () => void) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSaveProject();
  const [form, setForm] = useState<ProjectForm>(() => initialForm(project));
  const [asking, setAsking] = useState(false);
  const changed = changedValues(project, form);
  const why = useValueReason(changed.length > 0);
  const previous = project?.manager?.userId ?? '';
  /** The manager is being replaced: the person is asked whether the previous one leaves the project team too. */
  const replacing = !!project && previous !== '' && form.managerUserId !== previous;
  const send = async (removePreviousManager?: boolean) => {
    try {
      await save.mutateAsync({ ...(project && { id: project.id }), ...toInput(form), ...(why.reason && { reason: why.reason }), ...(removePreviousManager !== undefined && { removePreviousManager }) });
      toast.success(t(project ? 'saved' : 'added'));
      close();
    } catch {
      /* shown inside the dialog */
    }
    setAsking(false);
  };
  const guard = useSubmitGuard(formErrors(form, why.blocked, t, tc));
  const submit = guard.run(async () => (replacing ? setAsking(true) : send()));
  return { form, setForm, save, submit, send, asking, setAsking, changed, why, guard };
}

function ReasonBlock({ projectId, changed, why, error }: { projectId: string; changed: Array<'contract_value' | 'contract_end'>; why: ReturnType<typeof useValueReason>; error: string | undefined }) {
  return (
    <>
      <ValueReasonField projectId={projectId} kind={changed[0] as 'contract_value'} recordId={null} value={why.reason} onChange={why.setReason} correctionOnly={changed.length > 1} />
      {error && <p role="alert" className="text-xs text-danger-text">{error}</p>}
    </>
  );
}

/** Add or edit a project: only the name is required; the contract box is optional (its number and value go together) and the plan is filled inside the project (phase 2). */
export function ProjectDialog({ project, onClose }: { project: ProjectDto | null; onClose: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const options = useProjectOptions();
  const { form, setForm, save, submit, send, asking, setAsking, changed, why, guard } = useProjectForm(project, onClose);
  const managerName = project?.manager ? (i18n.language === 'ar' ? project.manager.nameAr : project.manager.nameEn) : null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={project ? t('edit') : t('new')} wide>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        <ProjectFields form={form} setForm={setForm} options={options.data} managerName={managerName} error={guard.error} />
        {project && changed.length > 0 && <ReasonBlock projectId={project.id} changed={changed} why={why} error={guard.error('reason')} />}
        <SaveBar onCancel={onClose} onSave={submit} disabled={save.isPending} />
      </div>
      <Dialog open={asking} onOpenChange={(o) => !o && setAsking(false)} title={t('managerChange.title')}>
        <p className="text-sm">{t('managerChange.body', { name: managerName ?? '' })}</p>
        <DialogFooter>
          <Button variant="danger" disabled={save.isPending} onClick={() => void send(true)}>{t('managerChange.remove')}</Button>
          <Button variant="secondary" disabled={save.isPending} onClick={() => void send(false)}>{t('managerChange.keep')}</Button>
          <Button variant="ghost" onClick={() => setAsking(false)}>{tc('actions.cancel')}</Button>
        </DialogFooter>
      </Dialog>
    </Dialog>
  );
}
