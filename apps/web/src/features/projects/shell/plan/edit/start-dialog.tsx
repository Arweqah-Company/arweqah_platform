import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, DateInput, Dialog, DialogFooter, FormField } from '@/shared/ui';

interface Props {
  open: boolean;
  start: string;
  /** Checks and applies the new start; returns the error code (and the day it names) or null when it was applied. */
  onSave: (day: string) => { code: string; day?: string } | null;
  onClose: () => void;
}

/** «Project start»: the day every activity with no predecessor starts from. A working day of the calendar, and not after the first actual start. It is part of the working copy and is kept with the plan. */
export function StartDialog({ open, start, onSave, onClose }: Props) {
  const { t } = useTranslation('projects');
  const [value, setValue] = useState(start);
  const [error, setError] = useState<{ code: string; day?: string } | null>(null);
  const save = () => {
    const problem = onSave(value);
    setError(problem);
    if (!problem) onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={t('plan.startDlg.title')}>
      <div className="flex flex-col gap-4">
        <FormField label={t('plan.startDlg.date')} hint={t('plan.startDlg.hint')}>{(p) => <DateInput {...p} value={value} onChange={(e) => setValue(e.target.value)} />}</FormField>
        {error && <Alert tone="danger">{t(`plan.startDlg.error.${error.code}`, { day: error.day })}</Alert>}
      </div>
      <DialogFooter><Button onClick={save}>{t('plan.startDlg.save')}</Button></DialogFooter>
    </Dialog>
  );
}
