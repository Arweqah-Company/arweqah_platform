import type { ProjectDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Dialog, SaveBar } from '@/shared/ui';
import { useProjectOptions, useSaveProject } from './api';
import { contractFormOf, contractProblem, EMPTY_CONTRACT, toContractInput } from './project-contract';
import { ProjectFields, type ProjectForm } from './project-fields';

const isValid = (f: ProjectForm) => f.name.trim().length >= 2 && (!f.startDate || !f.endDate || f.endDate >= f.startDate) && contractProblem(f) === null;

const EMPTY_FORM: ProjectForm = { name: '', zohoCode: '', managerUserId: '', portfolioId: '', clientId: '', startDate: '', endDate: '', ...EMPTY_CONTRACT };

const fromProject = (p: ProjectDto): ProjectForm => ({ name: p.name, zohoCode: p.zohoCode ?? '', managerUserId: p.manager?.userId ?? '', portfolioId: p.portfolio?.id ?? '', clientId: p.client?.id ?? '', startDate: p.startDate ?? '', endDate: p.endDate ?? '', ...contractFormOf(p.contract) });

const initialForm = (p: ProjectDto | null): ProjectForm => (p ? fromProject(p) : EMPTY_FORM);

const orNull = (v: string) => v.trim() || null;

/** What the form sends: empty boxes become «nothing chosen». */
const toInput = (f: ProjectForm) => ({ name: f.name.trim(), zohoCode: orNull(f.zohoCode), managerUserId: orNull(f.managerUserId), portfolioId: orNull(f.portfolioId), clientId: orNull(f.clientId), startDate: orNull(f.startDate), endDate: orNull(f.endDate), contract: toContractInput(f) });

function useProjectForm(project: ProjectDto | null, close: () => void) {
  const { t } = useTranslation('projects');
  const save = useSaveProject();
  const [form, setForm] = useState<ProjectForm>(() => initialForm(project));
  const submit = async () => {
    try {
      await save.mutateAsync({ ...(project && { id: project.id }), ...toInput(form) });
      toast.success(t(project ? 'saved' : 'added'));
      close();
    } catch {
      /* shown inside the dialog */
    }
  };
  return { form, setForm, save, submit, valid: isValid(form) };
}

/** Add or edit a project: only the name is required; the contract box is optional (its number and value go together) and the plan is filled inside the project (phase 2). */
export function ProjectDialog({ project, onClose }: { project: ProjectDto | null; onClose: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const options = useProjectOptions();
  const { form, setForm, save, submit, valid } = useProjectForm(project, onClose);
  const managerName = project?.manager ? (i18n.language === 'ar' ? project.manager.nameAr : project.manager.nameEn) : null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={project ? t('edit') : t('new')} wide>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        <ProjectFields form={form} setForm={setForm} options={options.data} managerName={managerName} valueLocked={!!project?.contract} />
        <SaveBar onCancel={onClose} onSave={() => void submit()} disabled={!valid || save.isPending} />
      </div>
    </Dialog>
  );
}
