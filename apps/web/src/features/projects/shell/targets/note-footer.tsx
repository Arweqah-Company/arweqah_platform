import { useTranslation } from 'react-i18next';
import { Button, DialogFooter, FormField, Input } from '@/shared/ui';

/** The optional note and the cancel / save buttons that close the small «record a value» windows of the targets. */
export function NoteFooter({ label, note, onNote, onClose, pending, onSave }: { label: string; note: string; onNote: (v: string) => void; onClose: () => void; pending: boolean; onSave: () => void }) {
  const { t: tc } = useTranslation();
  return (
    <>
      <div className="mt-4"><FormField label={label}>{(p) => <Input {...p} maxLength={500} value={note} onChange={(e) => onNote(e.target.value)} />}</FormField></div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={pending} onClick={onSave}>{tc('actions.save')}</Button>
      </DialogFooter>
    </>
  );
}
