import { MAX_PROJECT_ABOUT } from '@arweqah-platform/shared';
import { PenLine } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Button, Dialog, DialogFooter, FormField, RowAction, Textarea } from '@/shared/ui';
import { useSaveAbout } from '../../overview-api';
import { CardEmpty, OverviewCard } from './overview-card';

function AboutDialog({ projectId, value, onClose }: { projectId: string; value: string; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const [text, setText] = useState(value);
  const save = useSaveAbout(projectId);
  const submit = async () => {
    try {
      await save.mutateAsync({ about: text });
      toast.success(t('overview.about.saved'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={t('overview.about.edit')}>
      <FormField label={t('overview.about.title')} hint={t('overview.about.hint', { max: MAX_PROJECT_ABOUT })}>
        {(p) => <Textarea {...p} rows={8} maxLength={MAX_PROJECT_ABOUT} value={text} onChange={(e) => setText(e.target.value)} />}
      </FormField>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button onClick={submit} disabled={save.isPending}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}

/** «About the project»: the free text «Summary and goals», edited from a pen button (key `edit_summary`). */
export function OverviewAboutCard({ projectId, about, canEdit }: { projectId: string; about: string | null; canEdit: boolean }) {
  const { t } = useTranslation('projects');
  const [editing, setEditing] = useState(false);
  return (
    <OverviewCard title={t('overview.about.title')} action={canEdit ? <RowAction label={t('overview.about.edit')} icon={PenLine} onClick={() => setEditing(true)} /> : undefined} tour="overview-about">
      {about ? <p className="whitespace-pre-line text-sm">{about}</p> : <CardEmpty>{t('overview.about.empty')}</CardEmpty>}
      {editing && <AboutDialog projectId={projectId} value={about ?? ''} onClose={() => setEditing(false)} />}
    </OverviewCard>
  );
}
