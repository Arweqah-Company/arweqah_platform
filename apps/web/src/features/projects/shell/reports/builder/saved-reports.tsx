import { type ReportDefinition, type SavedReportDto } from '@arweqah-platform/shared';
import { Eye, Save } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDate } from '@/shared/lib/format-date';
import { Badge, Button, ConfirmDialog, Dialog, DialogFooter, FormField, Input, RowAction, Switch } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useCreateSavedReport, useDeleteSavedReport, useSavedReports, useUpdateSavedReport } from '../../../report-builder-api';
import { useProjectKeys } from '../../project-access';
import { PROJECT_KEYS } from '../../project-keys';
import { sendable } from './builder-model';

interface Props {
  projectId: string;
  definition: ReportDefinition;
  /** The saved report on the screen now (opened from the list or just saved), if any. */
  current: SavedReportDto | null;
  onOpen: (report: SavedReportDto | null) => void;
}

function SaveDialog({ projectId, definition, current, onSaved, onClose }: { projectId: string; definition: ReportDefinition; current: SavedReportDto | null; onSaved: (r: SavedReportDto) => void; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const create = useCreateSavedReport(projectId);
  const [name, setName] = useState(current?.name ?? '');
  const [shared, setShared] = useState(current?.shared ?? false);
  const clean = name.trim();
  const save = async () => {
    try {
      onSaved(await create.mutateAsync({ name: clean, definition: sendable(definition), shared: shared && can(PROJECT_KEYS.builderShare) }));
      toast.success(t('reports.builder.saved'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('reports.builder.saveTitle')}>
      <div className="flex flex-col gap-4">
        <FormField label={t('reports.builder.name')} error={clean === '' ? t('reports.builder.nameRequired') : undefined}>{(p) => <Input {...p} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />}</FormField>
        {can(PROJECT_KEYS.builderShare) && <label className="flex items-center justify-between gap-3 text-sm">{t('reports.builder.shareWithTeam')}<Switch label={t('reports.builder.shareWithTeam')} checked={shared} onChange={setShared} /></label>}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={clean === '' || create.isPending} onClick={save}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}

function UpdateButton({ projectId, definition, current, onSaved }: { projectId: string; definition: ReportDefinition; current: SavedReportDto; onSaved: (r: SavedReportDto) => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const update = useUpdateSavedReport(projectId);
  const run = async () => {
    try {
      onSaved(await update.mutateAsync({ id: current.id, name: current.name, shared: current.shared, definition: sendable(definition) }));
      toast.success(t('reports.builder.updated'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return <Button variant="secondary" disabled={update.isPending} onClick={run}>{t('reports.builder.update', { name: current.name })}</Button>;
}

function SavedRow({ report, canDelete, onOpen, onDelete }: { report: SavedReportDto; canDelete: boolean; onOpen: () => void; onDelete: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <li className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 ${report.runnable ? 'cursor-pointer hover:bg-petrol-50' : ''}`} onClick={report.runnable ? onOpen : undefined}>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{report.name}</p>
        <p className="text-xs text-muted">{t('reports.builder.byOn', { name: report.createdByName || '—', date: formatDate(report.updatedAt) })}</p>
      </div>
      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <Badge tone={report.shared ? 'info' : 'neutral'}>{t(report.shared ? 'reports.builder.sharedBadge' : 'reports.builder.privateBadge')}</Badge>
        {!report.runnable && <Badge tone="warning">{t('reports.builder.locked')}</Badge>}
        <Button variant="secondary" size="sm" disabled={!report.runnable} onClick={onOpen}><Eye className="size-4" aria-hidden />{t('reports.builder.open')}</Button>
        {canDelete && <RowAction label={t('reports.builder.deleteSaved')} icon={TrashBin} danger onClick={onDelete} />}
      </div>
    </li>
  );
}

/** «My saved reports»: the reports saved by name (mine, and those the team shares), opened with one click, and the buttons that save the one on the screen. */
export function SavedReports({ projectId, definition, current, onOpen }: Props) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const saved = useSavedReports(projectId);
  const remove = useDeleteSavedReport(projectId);
  const [dialog, setDialog] = useState(false);
  const [doomed, setDoomed] = useState<SavedReportDto | null>(null);
  const drop = async () => {
    if (!doomed) return;
    try {
      await remove.mutateAsync(doomed.id);
      if (current?.id === doomed.id) onOpen(null);
      toast.success(t('reports.builder.deleted'));
      setDoomed(null);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <section id="saved-reports" aria-label={t('reports.builder.saved')} className="flex flex-col gap-3 rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-5" data-tour="project-report-saved">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">{t('reports.builder.mySaved')}</h3>
        {can(PROJECT_KEYS.builderSave) && (
          <div className="flex flex-wrap gap-2">
            {current?.mine && <UpdateButton projectId={projectId} definition={definition} current={current} onSaved={onOpen} />}
            <Button onClick={() => setDialog(true)}><Save className="size-4" aria-hidden />{t('reports.builder.saveAs')}</Button>
          </div>
        )}
      </div>
      {saved.data && saved.data.reports.length === 0 && <p className="text-sm text-muted">{t('reports.builder.noneSaved')}</p>}
      <ul className="flex flex-col gap-2">
        {(saved.data?.reports ?? []).map((r) => <SavedRow key={r.id} report={r} canDelete={r.mine || can(PROJECT_KEYS.builderDelete)} onOpen={() => onOpen(r)} onDelete={() => setDoomed(r)} />)}
      </ul>
      {dialog && <SaveDialog projectId={projectId} definition={definition} current={current} onSaved={(r) => { onOpen(r); document.getElementById('saved-reports')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }} onClose={() => setDialog(false)} />}
      {doomed && <ConfirmDialog open onOpenChange={(o) => !o && setDoomed(null)} tone="danger" title={t('reports.builder.confirmDelete', { name: doomed.name })} confirmLabel={tc('actions.delete')} onConfirm={drop} />}
    </section>
  );
}
