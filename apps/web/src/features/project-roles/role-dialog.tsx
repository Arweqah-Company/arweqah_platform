import type { ProjectRoleDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError } from '@/shared/lib/live-validation';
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

/** The field sits in its own component so that "touched" starts fresh every time the dialog opens. */
function RoleFields({ name, setName }: { name: string; setName: (value: string) => void }) {
  const { t } = useTranslation('project-roles');
  const { t: tc } = useTranslation();
  const live = useLiveError(name, (value: string) => (value.trim() === '' ? t('nameRequired') : value.trim().length < 2 ? tc('validation.minLength', { min: 2 }) : undefined));
  return <FormField label={`${t('name')} *`} error={live.error}>{(p) => <Input {...p} placeholder={t('namePlaceholder')} onBlur={live.onBlur} value={name} onChange={(e) => setName(e.target.value)} />}</FormField>;
}

/** Add a role (the name only: its keys are set after saving) or rename one. */
export function RoleDialog({ role, open, onOpenChange, onSaved }: Props) {
  const { t } = useTranslation('project-roles');
  const { t: tc } = useTranslation();
  const save = useSaveProjectRole();
  const [name, setName] = useState(role?.name ?? '');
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
        <RoleFields name={name} setName={setName} />
        {!role && <Alert tone="info">{t('keysAfterSave')}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>{tc('actions.cancel')}</Button>
          <Button disabled={name.trim().length < 2 || save.isPending} onClick={() => void submit()}>{tc('actions.save')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
