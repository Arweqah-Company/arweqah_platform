import { type ChangeRequestDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDateTime } from '@/shared/lib/format-date';
import { useMaxUploadBytes } from '@/shared/lib/use-max-upload';
import { useUploader } from '@/shared/lib/use-uploader';
import { Alert, Badge, Button, FileDropzone } from '@/shared/ui';
import { useContractCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

/** The items of a request: each value with its state: not executed, executed (who, when, what was entered) or executed partly (entered differently). */
export function ChangeItemsView({ projectId, change }: { projectId: string; change: ChangeRequestDto }) {
  const { t } = useTranslation('projects');
  if (change.items.length === 0) return null;
  return (
    <section className="grid gap-2" data-testid="change-items-view">
      <h3 className="font-bold">{t('payments.change.items.title')}</h3>
      {change.items.map((item) => (
        <div key={item.id} className="grid gap-1 rounded-2xl border border-neutral-200 p-3">
          <b>{item.title}</b>
          {item.values.map((v, i) => <ValueState key={i} value={v} />)}
        </div>
      ))}
      <AddendumBlock projectId={projectId} change={change} />
    </section>
  );
}

function AddendumBlock({ projectId, change }: { projectId: string; change: ChangeRequestDto }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const call = useContractCall(projectId);
  const max = useMaxUploadBytes();
  const set = async (fileId: string | null) => {
    try {
      await call.mutateAsync({ path: `/changes/${change.id}/addendum`, method: 'put', body: { fileId } });
      toast.success(t(fileId ? 'payments.change.addendum.attached' : 'payments.change.addendum.removed'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const uploader = useUploader({ files: [], max: 1, onChange: (stored) => void set(stored[0]?.id ?? null) });
  const editable = can(PROJECT_KEYS.chgAddendum) && change.status !== 'rejected' && change.status !== 'cancelled';
  return (
    <div className="grid gap-2">
      {change.noAddendum && <Alert tone="warning">{t('payments.change.addendum.missing')}</Alert>}
      {change.addendumFileId ? <div className="flex items-center gap-2 text-sm"><Badge tone="success">{t('payments.change.addendum.has')}</Badge>{editable && <Button variant="ghost" size="sm" disabled={call.isPending} onClick={() => void set(null)}>{t('payments.change.addendum.remove')}</Button>}</div> : editable && <FileDropzone compact maxBytes={max} busy={uploader.busy || call.isPending} onFiles={(f) => void uploader.pick(f)} label={t('payments.change.addendum.label')} />}
      {uploader.error && <Alert tone="danger">{uploader.error}</Alert>}
    </div>
  );
}

type ItemValue = ChangeRequestDto['items'][number]['values'][number];

/** One value of an item and where it stands. */
function ValueState({ value: v }: { value: ItemValue }) {
  const { t, i18n } = useTranslation('projects');
  const by = v.executedBy ? (i18n.language === 'ar' ? v.executedBy.nameAr : v.executedBy.nameEn || v.executedBy.nameAr) : '';
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>{t(`valueKind.${v.kind}`)}{v.recordName ? ` · ${v.recordName}` : ''}</span>
      <span dir="ltr" className="text-muted">→ {v.newValue}</span>
      {v.executedAt ? <Badge tone={v.partial ? 'warning' : 'success'}>{t(v.partial ? 'payments.change.items.partial' : 'payments.change.items.executed')}</Badge> : <Badge tone="neutral">{t('payments.change.items.notExecuted')}</Badge>}
      {v.executedAt && <span className="text-xs text-muted">{by} · <span dir="ltr">{formatDateTime(v.executedAt)}</span>{v.partial && <> · {t('payments.change.items.entered')} <span dir="ltr">{v.appliedValue}</span></>}</span>}
    </div>
  );
}
