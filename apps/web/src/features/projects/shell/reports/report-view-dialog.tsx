import type { ReportDetailDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, SegmentedControl } from '@/shared/ui';
import { useReport } from '../../reports-api';
import { useProjectKeys } from '../project-access';
import { ReportActions } from './report-actions';
import { ReportPreview } from './report-preview';
import { reportKey } from './reports-model';

interface Props { projectId: string; id: string; onEdit: (report: ReportDetailDto) => void; onClose: () => void }

/** The copies this person may read: the internal one by `view_internal`, the owner party's by `view_owner`. */
function useCopies(can: (key: string) => boolean) {
  const { t } = useTranslation('projects');
  return [...(can(reportKey('view_internal')) ? [{ id: 'internal' as const, label: t('reports.copyInternal') }] : []), ...(can(reportKey('view_owner')) ? [{ id: 'owner' as const, label: t('reports.copyOwner') }] : [])];
}

/** One report with its two copies (the owner party's is built by the API) and the actions its state allows. */
export function ReportViewDialog({ projectId, id, onEdit, onClose }: Props) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const choices = useCopies(can);
  const [version, setVersion] = useState<'internal' | 'owner'>(choices[0]?.id ?? 'internal');
  const report = useReport(projectId, id, version);
  const r = report.data;
  return (
    <Dialog open xl onOpenChange={(o) => !o && onClose()} title={r ? t('reports.title', { n: r.number }) : t('reports.tab')}>
      {choices.length > 1 && <div className="mb-3"><SegmentedControl value={version} onChange={setVersion} choices={choices} label={t('reports.copy')} /></div>}
      {r && <ReportPreview report={r} version={version} projectId={projectId} />}
      {r && <ReportActions projectId={projectId} report={r} version={version} can={can} onEdit={onEdit} />}
    </Dialog>
  );
}
