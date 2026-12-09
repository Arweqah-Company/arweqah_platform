import type { ProjectFileEntryDto } from '@arweqah-platform/shared';
import { Download, Eye, FileText, Link as LinkIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/shared/lib/format-date';
import { Button, FilePreviewDialog, RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

const size = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function EntryIcons({ projectId, entry, onView, onDelete }: { projectId: string; entry: ProjectFileEntryDto; onView: () => void; onDelete: (e: ProjectFileEntryDto) => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const isFile = entry.kind === 'file';
  const href = `/api/projects/${projectId}/files/entries/${entry.id}/content`;
  return (
    <span className="flex items-center">
      {isFile && can(PROJECT_KEYS.filesPreview) && <RowAction label={tc('actions.view')} icon={Eye} onClick={onView} />}
      {isFile && can(PROJECT_KEYS.filesDownload) && <Button asChild variant="ghost" size="icon" className="text-link"><a href={href} download aria-label={t('files.download')} title={t('files.download')}><Download className="size-5" aria-hidden /></a></Button>}
      {!isFile && entry.url && <Button asChild variant="ghost" size="icon" className="text-link"><a href={entry.url} target="_blank" rel="noreferrer noopener" aria-label={t('files.openLink')} title={t('files.openLink')}><LinkIcon className="size-5" aria-hidden /></a></Button>}
      {can(PROJECT_KEYS.filesDelete) && <RowAction label={tc('actions.delete')} icon={TrashBin} danger onClick={() => onDelete(entry)} />}
    </span>
  );
}

function EntryName({ projectId, entry, onOpen }: { projectId: string; entry: ProjectFileEntryDto; onOpen: () => void }) {
  const { can } = useProjectKeys(projectId);
  const name = <span dir="ltr">{entry.name}</span>;
  if (entry.kind === 'file' && can(PROJECT_KEYS.filesPreview)) return <button type="button" onClick={onOpen} className="truncate text-start font-bold text-link hover:underline">{name}</button>;
  return <b className="truncate">{name}</b>;
}

/** One file or link under a document type: its name (opens the preview window), its size or «link», who added it and when, and its icons (view, download, delete), each with its key. */
export function EntryRow({ projectId, entry, by, onDelete }: { projectId: string; entry: ProjectFileEntryDto; by: string; onDelete: (e: ProjectFileEntryDto) => void }) {
  const { t } = useTranslation('projects');
  const [open, setOpen] = useState(false);
  const isFile = entry.kind === 'file';
  const base = `/projects/${projectId}/files/entries/${entry.id}`;
  const Icon = isFile ? FileText : LinkIcon;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-3 py-2">
      <span className="flex min-w-0 items-center gap-2">
        <Icon className="size-4 shrink-0 text-link" aria-hidden />
        <span className="flex min-w-0 flex-col">
          <EntryName projectId={projectId} entry={entry} onOpen={() => setOpen(true)} />
          <span className="text-xs text-muted">{isFile ? size(entry.size ?? 0) : t('files.link')} · {by || '—'} · <span dir="ltr">{formatDateTime(entry.addedAt)}</span></span>
        </span>
      </span>
      <EntryIcons projectId={projectId} entry={entry} onView={() => setOpen(true)} onDelete={onDelete} />
      {open && <FilePreviewDialog file={{ name: entry.name, contentType: entry.contentType ?? '', previewPath: `${base}/preview`, downloadUrl: `/api${base}/content` }} onClose={() => setOpen(false)} />}
    </div>
  );
}
