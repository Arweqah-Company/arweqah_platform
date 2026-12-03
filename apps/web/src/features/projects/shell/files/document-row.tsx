import type { ProjectDocumentDto, ProjectFileEntryDto } from '@arweqah-platform/shared';
import { ChevronDown, FileUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Badge, RowAction, Switch } from '@/shared/ui';
import { useSetRequired } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { EntryRow } from './entry-row';

interface Props {
  projectId: string;
  document: ProjectDocumentDto;
  /** The entries shown (after the filters) and all of them (for «N of M»). */
  shown: ProjectFileEntryDto[];
  total: number;
  filtering: boolean;
  open: boolean;
  by: (e: ProjectFileEntryDto) => string;
  onToggle: () => void;
  onAdd: () => void;
  onDelete: (e: ProjectFileEntryDto) => void;
}

/** A document type as a row: arrow, name, «required», code, the count of its files and the add icon; opening it lists its files and links. */
function CountBadge({ shown, total, filtering, onToggle }: Pick<Props, 'shown' | 'total' | 'filtering' | 'onToggle'>) {
  const { t } = useTranslation('projects');
  if (shown.length === 0) return <Badge tone="neutral">{t('files.none')}</Badge>;
  const label = filtering && shown.length !== total ? t('files.countOf', { n: shown.length, m: total }) : t('files.count', { n: shown.length });
  return <button type="button" onClick={onToggle}><Badge tone="success">{label}</Badge></button>;
}

function RequiredSwitch({ projectId, document: d }: { projectId: string; document: ProjectDocumentDto }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const set = useSetRequired(projectId);
  const change = async (required: boolean) => {
    try {
      await set.mutateAsync({ code: d.code, required });
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return <Switch label={t('files.requiredSwitch', { name: d.name })} checked={d.required} disabled={set.isPending} onChange={change} />;
}

export function DocumentRow({ projectId, document: d, shown, total, filtering, open, by, onToggle, onAdd, onDelete }: Props) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const canAdd = can(PROJECT_KEYS.filesUpload) || can(PROJECT_KEYS.filesAddLink);
  return (
    <div>
      <div className="flex items-center justify-between gap-3 border-t border-neutral-200 px-4 py-2">
        <span className="flex min-w-0 items-center gap-2">
          {shown.length > 0 ? (
            <button type="button" aria-expanded={open} aria-label={t(open ? 'files.hideFiles' : 'files.showFiles')} onClick={onToggle} className="grid size-7 place-items-center rounded-md text-link hover:bg-neutral-50"><ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden /></button>
          ) : <span className="inline-block w-7" />}
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">{d.name} {d.required && <Badge tone="warning">{t('files.required')}</Badge>}</span>
            <span dir="ltr" className="block text-xs text-muted">{d.code}</span>
          </span>
        </span>
        <span className="flex items-center gap-1">
          {can(PROJECT_KEYS.filesRequired) && <RequiredSwitch projectId={projectId} document={d} />}
          <CountBadge shown={shown} total={total} filtering={filtering} onToggle={onToggle} />
          {canAdd && <RowAction label={t('files.addIcon')} icon={FileUp} onClick={onAdd} />}
        </span>
      </div>
      {open && shown.length > 0 && <div className="flex flex-col gap-2 bg-neutral-50 px-4 pb-3 pt-2">{shown.map((e) => <EntryRow key={e.id} projectId={projectId} entry={e} by={by(e)} onDelete={onDelete} />)}</div>}
    </div>
  );
}
