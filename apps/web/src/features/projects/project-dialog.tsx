import type { ProjectDto, ValueReason } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, Dialog, DialogFooter, SaveBar } from '@/shared/ui';
import { useProjectOptions, useSaveProject } from './api';
import { reasonComplete, ValueReasonField } from './shell/value-reason/value-reason-field';
import { contractFormOf, contractProblem, EMPTY_CONTRACT, toContractInput } from './project-contract';
import { ProjectFields, type ProjectForm } from './project-fields';

const isValid = (f: ProjectForm) => f.name.trim().length >= 2 && (!f.startDate || !f.endDate || f.endDate >= f.startDate) && contractProblem(f) === null;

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
  const save = useSaveProject();
  const [form, setForm] = useState<ProjectForm>(() => initialForm(project));
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState<ValueReason | undefined>(undefined);
  const changed = changedValues(project, form);
  const previous = project?.manager?.userId ?? '';
  /** The manager is being replaced: the person is asked whether the previous one leaves the project team too. */
  const replacing = !!project && previous !== '' && form.managerUserId !== previous;
  const send = async (removePreviousManager?: boolean) => {
    try {
      await save.mutateAsync({ ...(project && { id: project.id }), ...toInput(form), ...(changed.length > 0 && reason && { reason }), ...(removePreviousManager !== undefined && { removePreviousManager }) });
      toast.success(t(project ? 'saved' : 'added'));
      close();
    } catch {
      /* shown inside the dialog */
    }
    setAsking(false);
  };
  const submit = async () => (replacing ? setAsking(true) : send());
  return { form, setForm, save, submit, send, asking, setAsking, changed, reason, setReason, valid: isValid(form) && (changed.length === 0 || reasonComplete(reason)) };
}

/** Add or edit a project: only the name is required; the contract box is optional (its number and value go together) and the plan is filled inside the project (phase 2). */
export function ProjectDialog({ project, onClose }: { project: ProjectDto | null; onClose: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const options = useProjectOptions();
  const { form, setForm, save, submit, send, asking, setAsking, changed, reason, setReason, valid } = useProjectForm(project, onClose);
  const managerName = project?.manager ? (i18n.language === 'ar' ? project.manager.nameAr : project.manager.nameEn) : null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={project ? t('edit') : t('new')} wide>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        <ProjectFields form={form} setForm={setForm} options={options.data} managerName={managerName} />
        {project && changed.length > 0 && <ValueReasonField projectId={project.id} kind={changed[0] as 'contract_value'} recordId={null} value={reason} onChange={setReason} correctionOnly={changed.length > 1} />}
        <SaveBar onCancel={onClose} onSave={() => void submit()} disabled={!valid || save.isPending} />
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
