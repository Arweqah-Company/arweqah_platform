import type { ProjectDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, Dialog } from '@/shared/ui';
import { useProjectOptions, useSaveProject } from './api';
import { ProjectFields, type ProjectForm } from './project-fields';

const isValid = (f: ProjectForm) => f.name.trim().length >= 2 && (!f.startDate || !f.endDate || f.endDate >= f.startDate);

const EMPTY_FORM: ProjectForm = { name: '', zohoCode: '', managerUserId: '', portfolioId: '', clientId: '', startDate: '', endDate: '' };

const fromProject = (p: ProjectDto): ProjectForm => ({ name: p.name, zohoCode: p.zohoCode ?? '', managerUserId: p.manager?.userId ?? '', portfolioId: p.portfolio?.id ?? '', clientId: p.client?.id ?? '', startDate: p.startDate ?? '', endDate: p.endDate ?? '' });

const initialForm = (p: ProjectDto | null): ProjectForm => (p ? fromProject(p) : EMPTY_FORM);

const orNull = (v: string) => v.trim() || null;

/** What the form sends: empty boxes become «nothing chosen». */
const toInput = (f: ProjectForm) => ({ name: f.name.trim(), zohoCode: orNull(f.zohoCode), managerUserId: orNull(f.managerUserId), portfolioId: orNull(f.portfolioId), clientId: orNull(f.clientId), startDate: orNull(f.startDate), endDate: orNull(f.endDate) });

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

/** Add or edit a project: only the name is required; the contract and the plan are filled inside the project (phase 2). */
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
        <ProjectFields form={form} setForm={setForm} options={options.data} managerName={managerName} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
          <Button disabled={!valid || save.isPending} onClick={() => void submit()}>{tc('actions.save')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
