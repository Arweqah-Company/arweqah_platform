import type { ProjectRoleDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, Dialog, FormField, Input } from '@/shared/ui';
import { useSaveProjectRole } from './api';

interface Props {
  /** The role being renamed, or null for a new role. */
  role: ProjectRoleDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the saved role (the page selects it in the list). */
  onSaved: (role: ProjectRoleDto) => void;
}

/** The name field: its message (if any) sits right under it. */
function RoleFields({ name, setName, error }: { name: string; setName: (value: string) => void; error?: string }) {
  const { t } = useTranslation('project-roles');
  return <FormField label={`${t('name')} *`} error={error}>{(p) => <Input {...p} placeholder={t('namePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} />}</FormField>;
}

/** Add a role (the name only: its keys are set after saving) or rename one. */
export function RoleDialog({ role, open, onOpenChange, onSaved }: Props) {
  const { t } = useTranslation('project-roles');
  const { t: tc } = useTranslation();
  const save = useSaveProjectRole();
  const [name, setName] = useState(role?.name ?? '');
  const trimmed = name.trim();
  const guard = useSubmitGuard({ name: trimmed === '' ? t('nameRequired') : trimmed.length < 2 ? tc('validation.minLength', { min: 2 }) : undefined });
  const submit = async () => {
    try {
      const saved = await save.mutateAsync({ id: role?.id, name: name.trim() });
      toast.success(role ? t('renamed') : t('added'));
      onSaved(saved);
      onOpenChange(false);
    } catch {
      /* shown inside the dialog */
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={role ? t('rename') : t('new')}>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        <RoleFields name={name} setName={setName} error={guard.error('name')} />
        {!role && <Alert tone="info">{t('keysAfterSave')}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>{tc('actions.cancel')}</Button>
          <Button disabled={save.isPending} onClick={guard.run(submit)}>{tc('actions.save')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
