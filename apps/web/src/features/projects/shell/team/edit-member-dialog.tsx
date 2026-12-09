import type { ProjectMemberDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, DateInput, Dialog, DialogFooter, FormField, Select } from '@/shared/ui';
import { useEditMember } from '../../api';

/** «Edit the role of <name>»: the role and the day it starts (the person stays). */
export function EditMemberDialog({ projectId, member, roles, onClose }: { projectId: string; member: ProjectMemberDto; roles: { id: string; name: string }[]; onClose: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const edit = useEditMember(projectId);
  const [roleId, setRoleId] = useState(member.roleId);
  const [startsOn, setStartsOn] = useState(member.startsOn);
  const name = (i18n.language === 'ar' ? member.nameAr : member.nameEn) || member.nameAr;
  const guard = useSubmitGuard({ roleId: roleId ? undefined : tc('validation.pick'), startsOn: startsOn ? undefined : tc('validation.date') });
  const save = guard.run(async () => {
    try {
      await edit.mutateAsync({ id: member.id, roleId, startsOn });
      toast.success(t('team.changed'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('team.editTitle', { name })}>
      <div className="grid gap-4">
        <FormField label={`${t('team.role')} *`} error={guard.error('roleId')}>{(p) => <Select {...p} aria-label={t('team.role')} value={roleId} onChange={(e) => setRoleId(e.target.value)}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>}</FormField>
        <FormField label={`${t('team.startsOn')} *`} error={guard.error('startsOn')}>{(p) => <DateInput {...p} value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />}</FormField>
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={edit.isPending} onClick={save}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
