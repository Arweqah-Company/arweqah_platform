import type { ProjectStageItemDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { StageFields, useStageErrors, type StageForm } from '@/features/stage-lists';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, Dialog, DialogFooter } from '@/shared/ui';
import { useProjectFiles, useSaveExtraItem } from '../../api';

/** «Exceptional item for this project»: the name, the stage and what it links to (the same fields as the base lists). */
export function ExtraDialog({ projectId, item, stage, onClose }: { projectId: string; item: ProjectStageItemDto | null; stage: number; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSaveExtraItem(projectId);
  const files = useProjectFiles(projectId, true);
  const [form, setForm] = useState<StageForm>({ stage, name: item?.name ?? '', linkKind: item?.linkKind ?? 'none', linkRef: item?.linkRef ?? '' });
  const guard = useSubmitGuard(useStageErrors(form));
  const submit = guard.run(async () => {
    try {
      await save.mutateAsync({ ...(item && { id: item.id }), stage: form.stage as number, name: form.name.trim(), linkKind: form.linkKind, linkRef: form.linkKind === 'none' ? null : form.linkRef });
      toast.success(t(item ? 'stages.extraSaved' : 'stages.extraAdded'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t(item ? 'stages.extraEdit' : 'stages.extraTitle')}>
      <div className="grid gap-4">
        <Alert tone="info">{t('stages.extraNote')}</Alert>
        <StageFields form={form} setForm={setForm} error={guard.error} documents={files.data?.documents ?? []} />
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={save.isPending} onClick={submit}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
