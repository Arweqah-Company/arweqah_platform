import type { ReportDetailDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Button, DialogFooter } from '@/shared/ui';
import { useCorrectReport, useIssueReport, useShareReport } from '../../reports-api';
import { reportKey, summaryReady } from './reports-model';

interface Props { projectId: string; report: ReportDetailDto; can: (key: string) => boolean; onEdit: (report: ReportDetailDto) => void }

/** What a draft allows (edit, issue) or an issued report allows (correct, share or withdraw), each by its key. */
function useReportRun() {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  return async (action: () => Promise<unknown>, done: string) => {
    try {
      await action();
      toast.success(t(done));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
}

function DraftActions({ projectId, report, can, onEdit }: Props) {
  const { t } = useTranslation('projects');
  const issue = useIssueReport(projectId);
  const run = useReportRun();
  return (
    <>
      {can(reportKey('edit')) && <Button variant="secondary" onClick={() => onEdit(report)}>{t('reports.edit')}</Button>}
      {can(reportKey('issue')) && <Button disabled={!summaryReady(report.summary) || issue.isPending} onClick={() => run(() => issue.mutateAsync(report.id), 'reports.issued')}>{t('reports.issue')}</Button>}
    </>
  );
}

function IssuedActions({ projectId, report, can }: Props) {
  const { t } = useTranslation('projects');
  const correct = useCorrectReport(projectId);
  const share = useShareReport(projectId);
  const run = useReportRun();
  const shared = report.sharedWithOwner;
  return (
    <>
      {can(reportKey('create')) && <Button variant="secondary" disabled={correct.isPending} onClick={() => run(() => correct.mutateAsync(report.id), 'reports.correctionMade')}>{t('reports.correct')}</Button>}
      {can(reportKey('share')) && <Button variant="secondary" disabled={share.isPending} onClick={() => run(() => share.mutateAsync({ id: report.id, shared: !shared }), shared ? 'reports.withdrawn' : 'reports.sharedDone')}>{t(shared ? 'reports.withdraw' : 'reports.share')}</Button>}
    </>
  );
}

export function ReportActions(props: Props) {
  return <DialogFooter>{props.report.state === 'draft' ? <DraftActions {...props} /> : <IssuedActions {...props} />}</DialogFooter>;
}
