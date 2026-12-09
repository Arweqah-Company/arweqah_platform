import { PLAN_TONES, type PlanTone, type PlanToneNames } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, DialogFooter } from '@/shared/ui';
import { TONE_STYLE } from '../plan-tones';

interface Props {
  open: boolean;
  names: PlanToneNames;
  onSave: (names: PlanToneNames) => void;
  onClose: () => void;
}

/** «Name the colours»: a box per colour with its swatch; an empty box (or the standard name) keeps the standard name. The names show in the colour key under the chart. */
export function ToneNamesDialog({ open, names, onSave, onClose }: Props) {
  const { t } = useTranslation('projects');
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={t('plan.tone.title')}>
      {open && <Form names={names} onSave={onSave} onClose={onClose} />}
    </Dialog>
  );
}

function Form({ names, onSave, onClose }: Omit<Props, 'open'>) {
  const { t } = useTranslation('projects');
  const [draft, setDraft] = useState<Record<string, string>>(Object.fromEntries(PLAN_TONES.map((k) => [k, names[k] ?? ''])));
  const save = () => {
    const kept = PLAN_TONES.flatMap((k) => { const v = (draft[k] ?? '').trim().slice(0, 24); return v && v !== t(`plan.tone.${k}`) ? [[k, v] as [PlanTone, string]] : []; });
    onSave(Object.fromEntries(kept));
    onClose();
  };
  return (
    <>
      <ul className="flex flex-col gap-3">
        {PLAN_TONES.map((k) => (
          <li key={k} className="flex items-center gap-3">
            <i aria-hidden className={`size-5 shrink-0 rounded-md ${TONE_STYLE[k].swatch}`} />
            <input maxLength={24} aria-label={t('plan.tone.of', { name: t(`plan.tone.${k}`) })} placeholder={t(`plan.tone.${k}`)} className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm focus-visible:border-link" value={draft[k] ?? ''} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">{t('plan.tone.note')}</p>
      <DialogFooter>
        <Button onClick={save}>{t('plan.tone.save')}</Button>
      </DialogFooter>
    </>
  );
}
