import type { ReportPrintInput } from '@arweqah-platform/shared';
import { FileDown, FolderInput } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Button } from '@/shared/ui';
import { printReportPdf, useSaveReportPrint } from '../../reports-api';
import { useProjectKeys } from '../project-access';
import { reportKey } from './reports-model';

/** Saves a file the browser was given as bytes. */
function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** «PDF» and «Save to documents» of the table on screen (a detailed or a custom report), each by its own key. `table` is what the screen shows, named and formatted; nothing is sent while it is empty. */
export function PrintButtons({ projectId, table }: { projectId: string; table: Omit<ReportPrintInput, 'lang'> | null }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const save = useSaveReportPrint(projectId);
  const [busy, setBusy] = useState(false);
  const lang = i18n.language.startsWith('en') ? 'en' : 'ar';
  const run = async (action: (input: ReportPrintInput) => Promise<unknown>, done?: string) => {
    if (!table) return;
    setBusy(true);
    try {
      await action({ ...table, lang });
      if (done) toast.success(t(done));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {can(reportKey('pdf')) && <Button variant="secondary" disabled={!table || busy} onClick={() => run(async (input) => download(await printReportPdf(projectId, input), `${input.title}.pdf`))}><FileDown className="size-4" aria-hidden />{t('reports.pdf')}</Button>}
      {can(reportKey('save_to_docs')) && <Button variant="secondary" disabled={!table || busy || save.isPending} onClick={() => run((input) => save.mutateAsync(input), 'reports.savedToFiles')}><FolderInput className="size-4" aria-hidden />{t('reports.saveToFiles')}</Button>}
    </>
  );
}
