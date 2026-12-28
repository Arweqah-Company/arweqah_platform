import { CorePermission, type TicketFiguresDto } from '@arweqah-platform/shared';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { usePermissions } from '@/core/permissions/can';
import { buildExportBlob, downloadBlob, exportFilename } from '@/shared/data-exchange/export-file';
import { errorMessage } from '@/shared/lib/error-message';
import { Button } from '@/shared/ui';
import { figuresReport, type FiguresChoice } from './api';
import { RATING_KEYS, ratingCells } from './figures-ratings';

const WIDTH = 6;

/** The sheet: the indicators as «name, value», then the ratings per employee (or the chosen person's tickets). */
function sheetRows(dto: TicketFiguresDto, person: boolean, t: (key: string) => string, ar: boolean): string[][] {
  const { figures } = dto;
  const value = (v: number | null) => (v === null ? '—' : String(v));
  const indicators: string[][] = [
    [t('figures.openNow'), String(figures.openNow)],
    [t('figures.incoming'), String(figures.incoming)],
    [t('figures.avgFirstResponse'), value(figures.avgFirstResponseHours)],
    [t('figures.avgResolution'), value(figures.avgResolutionHours)],
    ...(['confirmed', 'auto', 'notExecuted', 'reopened'] as const).map((k) => [t(`figures.${k}`), String(figures.outcomes[k])]),
    [t('figures.taskHours'), value(Math.round((figures.taskMinutes / 60) * 10) / 10)],
    ...RATING_KEYS.map((k, i) => [t(`figures.ratings.${k}`), ratingCells(figures.ratings)[i]!]),
  ];
  const table = person
    ? [[t('columns.number'), t('columns.title'), t('columns.type'), t('columns.status')], ...figures.personTickets.map((x) => [String(x.number), x.title, ar ? x.typeNameAr : x.typeNameEn, t(`status.${x.status}`)])]
    : [[t('columns.assignee'), ...RATING_KEYS.map((k) => t(`figures.ratings.${k}`))], ...figures.ratingsByAssignee.map((r) => [r.name ?? t('groups.unassigned'), ...ratingCells(r)])];
  return [...indicators, [], ...table].map((row) => Array.from({ length: WIDTH }, (_, i) => row[i] ?? ''));
}

/** «PDF» (built by the server) and «Excel» (built here) of what the page shows, behind `tickets.figures_export`. */
export function FiguresDownload({ data, choice }: { data: TicketFiguresDto; choice: FiguresChoice }) {
  const { t, i18n } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const { can } = usePermissions();
  const [busy, setBusy] = useState(false);
  if (!can(CorePermission.TicketsFiguresExport)) return null;
  const ar = i18n.language === 'ar';
  const run = async (file: () => Promise<{ blob: Blob; name: string }>) => {
    setBusy(true);
    try {
      const { blob, name } = await file();
      downloadBlob(blob, name);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      setBusy(false);
    }
  };
  const columns = Array.from({ length: WIDTH }, (_, i) => ({ id: String(i), header: i === 0 ? t('figures.title') : '', value: (row: string[]) => row[i] ?? '' }));
  return (
    <>
      <Button variant="secondary" disabled={busy} onClick={() => void run(async () => ({ blob: await figuresReport(choice, ar ? 'ar' : 'en'), name: exportFilename('ticket-figures', 'xlsx').replace('.xlsx', '.pdf') }))}>
        <FileDown className="size-4" aria-hidden />
        {t('figures.pdf')}
      </Button>
      <Button variant="secondary" disabled={busy} onClick={() => void run(async () => ({ blob: await buildExportBlob('xlsx', columns, sheetRows(data, !!choice.userId, t, ar)), name: exportFilename('ticket-figures', 'xlsx') }))}>
        <FileSpreadsheet className="size-4" aria-hidden />
        {t('figures.excel')}
      </Button>
    </>
  );
}
