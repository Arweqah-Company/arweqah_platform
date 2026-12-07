import { changeRequestCode, type ProjectContractPageDto, type ValueKind, type ValueReason } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMaxUploadBytes } from '@/shared/lib/use-max-upload';
import { useUploader } from '@/shared/lib/use-uploader';
import { Alert, FileDropzone, FormField, Select, Textarea } from '@/shared/ui';
import { useProjectContract } from '../../api';

interface Pick { itemId: string; valueIndex: number; label: string }

/** The values of approved change requests that ask for this value and were not executed yet. */
export function pickableItems(page: ProjectContractPageDto | undefined, kind: ValueKind, recordId: string | null): Pick[] {
  if (!page) return [];
  return page.changes.filter((c) => c.status === 'approved').flatMap((c) => c.items.flatMap((i) => i.values.flatMap((v, valueIndex) => (v.kind === kind && (v.recordId === null || v.recordId === recordId) && !v.executedAt ? [{ itemId: i.id, valueIndex, label: `${changeRequestCode(c.seq)} · ${i.title} · ${v.newValue}` }] : []))));
}

const keyOf = (r: ValueReason | undefined): string => (r?.type === 'change_item' ? `${r.itemId}:${r.valueIndex}` : r?.type === 'correction' ? 'correction' : '');

/** «Why does this agreed value change?» (FR-275): an item of an approved change request (it is shown as executed afterwards), or an entry correction with a note and an optional document. Shown only when the value really changes. */
export function ValueReasonField({ projectId, kind, recordId, value, onChange, correctionOnly = false }: { projectId: string; kind: ValueKind; recordId: string | null; value: ValueReason | undefined; onChange: (reason: ValueReason | undefined) => void; correctionOnly?: boolean }) {
  const { t } = useTranslation('projects');
  const page = useProjectContract(projectId);
  const items = correctionOnly ? [] : pickableItems(page.data, kind, recordId);
  const choose = (key: string) => {
    if (key === 'correction') onChange({ type: 'correction', note: value?.type === 'correction' ? value.note : '', fileId: null });
    else if (key === '') onChange(undefined);
    else onChange({ type: 'change_item', itemId: key.split(':')[0] as string, valueIndex: Number(key.split(':')[1]) });
  };
  return (
    <div className="grid gap-3 rounded-xl border border-dashed border-neutral-200 bg-petrol-50 p-4" data-testid="value-reason">
      <Alert tone="info">{t('valueReason.intro')}</Alert>
      <FormField label={`${t('valueReason.label')} *`}>
        {(p) => (
          <Select {...p} aria-label={t('valueReason.label')} value={keyOf(value)} onChange={(e) => choose(e.target.value)}>
            <option value="">{t('valueReason.choose')}</option>
            {items.map((i) => <option key={`${i.itemId}:${i.valueIndex}`} value={`${i.itemId}:${i.valueIndex}`}>{i.label}</option>)}
            <option value="correction">{t('valueReason.correction')}</option>
          </Select>
        )}
      </FormField>
      {items.length === 0 && value?.type !== 'correction' && <p className="text-xs text-muted">{t(correctionOnly ? 'valueReason.severalValues' : 'valueReason.noItems')}</p>}
      {value?.type === 'correction' && <CorrectionFields value={value} onChange={onChange} />}
    </div>
  );
}

function CorrectionFields({ value, onChange }: { value: Extract<ValueReason, { type: 'correction' }>; onChange: (reason: ValueReason) => void }) {
  const { t } = useTranslation('projects');
  const max = useMaxUploadBytes();
  const uploader = useUploader({ files: [], max: 1, onChange: (stored) => onChange({ ...value, fileId: stored[0]?.id ?? null }) });
  return (
    <>
      <FormField label={`${t('valueReason.note')} *`} hint={t('valueReason.noteHint')}>{(p) => <Textarea {...p} rows={2} maxLength={1000} value={value.note} onChange={(e) => onChange({ ...value, note: e.target.value })} />}</FormField>
      <FileDropzone compact maxBytes={max} busy={uploader.busy} onFiles={(f) => void uploader.pick(f)} label={t('valueReason.document')} />
      {value.fileId && <p className="text-xs text-muted">{t('valueReason.documentAttached')}</p>}
      {uploader.error && <Alert tone="danger">{uploader.error}</Alert>}
    </>
  );
}

/** A reason is complete when an item is chosen, or a correction has its note. */
export const reasonComplete = (r: ValueReason | undefined): boolean => !!r && (r.type === 'change_item' || r.note.trim().length >= 3);

/** The reason of a save: kept while the value changes; `blocked` while one is needed and not complete, `reason` is what the request carries. */
export function useValueReason(needed: boolean) {
  const [reason, setReason] = useState<ValueReason | undefined>(undefined);
  return { reason: needed ? reason : undefined, setReason, blocked: needed && !reasonComplete(reason) };
}
