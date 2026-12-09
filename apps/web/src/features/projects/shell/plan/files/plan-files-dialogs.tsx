import type { PlanDto } from '@arweqah-platform/shared';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { downloadBlob } from '@/shared/data-exchange/export-file';
import { formatDate } from '@/shared/lib/format-date';
import { Alert, Button, Dialog, DialogFooter, FileDropzone, SegmentedControl } from '@/shared/ui';
import type { EditRow } from '../edit/plan-edit';
import type { FileProblem, FileRow } from './plan-file-types';
import { planTemplateCsv, planToCsv, rowsFromCsv } from './plan-csv';
import { buildEditRows, type ImportResult } from './plan-import';
import { planToMspXml, rowsFromMspXml } from './plan-msp';

const MAX_BYTES = 5 * 1024 * 1024;
const FORMATS = ['csv', 'msp', 'template'] as const;
type Format = (typeof FORMATS)[number];

const downloadTemplate = () => downloadBlob(new Blob([planTemplateCsv()], { type: 'text/csv;charset=utf-8' }), 'plan-template.csv');

/** «Export»: the plan as a CSV for Excel, an MS Project XML, or the empty template. */
export function PlanExportDialog({ open, plan, title, onClose }: { open: boolean; plan: PlanDto; title: string; onClose: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const [format, setFormat] = useState<Format>('csv');
  const person = (r: { assignee: { nameAr: string; nameEn: string } | null }) => (r.assignee ? (i18n.language === 'ar' ? r.assignee.nameAr : r.assignee.nameEn) || r.assignee.nameAr : '');
  const day = formatDate(plan.today);
  const download = () => {
    if (format === 'csv') downloadBlob(new Blob([planToCsv(plan.rows, person)], { type: 'text/csv;charset=utf-8' }), `plan-${day}.csv`);
    else if (format === 'msp') downloadBlob(new Blob([planToMspXml(plan.rows, title)], { type: 'application/xml' }), `plan-${day}.xml`);
    else downloadTemplate();
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={t('plan.files.exportTitle')}>
      <SegmentedControl label={t('plan.files.format')} value={format} onChange={setFormat} choices={FORMATS.map((id) => ({ id, label: t(`plan.files.formats.${id}`) }))} />
      <p className="mt-3 text-sm text-muted">{t(`plan.files.formatNote.${format}`)}</p>
      <DialogFooter>
        <Button onClick={download}>{t('plan.files.download')}</Button>
        <Button variant="secondary" onClick={onClose}>{t('plan.files.close')}</Button>
      </DialogFooter>
    </Dialog>
  );
}

async function readPlanFile(file: File): Promise<{ rows: FileRow[]; problems: FileProblem[] } | null> {
  const text = await file.text();
  return file.name.toLowerCase().endsWith('.xml') ? rowsFromMspXml(text) : rowsFromCsv(text);
}

/** «Upload the plan»: a CSV or an MS Project XML in the drop box; rows are matched to the plan by their path (same stage › deliverable › … names), updated or added, never duplicated; the result opens as a working copy to review and save. */
export function PlanImportDialog({ open, plan, onClose, onOpen }: { open: boolean; plan: PlanDto; onClose: () => void; onOpen: (rows: EditRow[]) => void }) {
  const { t } = useTranslation('projects');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const pick = async (files: File[]) => {
    const parsed = files[0] ? await readPlanFile(files[0]) : null;
    setUnreadable(!parsed || parsed.rows.length === 0);
    setResult(parsed && parsed.rows.length > 0 ? buildEditRows(parsed.rows, { existing: plan.rows, team: plan.team, fileProblems: parsed.problems }) : null);
  };
  const close = () => { setResult(null); setUnreadable(false); onClose(); };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()} title={t('plan.files.importTitle')} wide>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3">
        <span className="text-sm text-muted">{t('plan.files.templateNote')}</span>
        <Button variant="secondary" size="sm" onClick={downloadTemplate}><Download className="size-4" aria-hidden />{t('plan.files.downloadTemplate')}</Button>
      </div>
      <FileDropzone label={t('plan.files.dropLabel')} accept=".csv,.xml" maxBytes={MAX_BYTES} hint={t('plan.files.dropHint')} onFiles={pick} />
      {unreadable && <div className="mt-3"><Alert tone="danger">{t('plan.files.unreadable')}</Alert></div>}
      {result && (
        <div className="mt-3 flex flex-col gap-2">
          <Alert tone="info">{t('plan.files.summary', { rows: result.rows.length, updated: result.updated, added: result.added })}</Alert>
          {result.problems.length > 0 && (
            <Alert tone="warning">
              <p className="font-semibold">{t('plan.files.problems', { n: result.problems.length })}</p>
              <ul className="list-disc ps-5">{result.problems.slice(0, 8).map((p, i) => <li key={`${p.line}-${p.code}-${i}`}>{t('plan.files.problemLine', { line: p.line })}: {t(`plan.files.problem.${p.code}`)}</li>)}</ul>
            </Alert>
          )}
        </div>
      )}
      <DialogFooter>
        <Button disabled={!result} onClick={() => { if (result) { onOpen(result.rows); close(); } }}>{t('plan.files.openDraft')}</Button>
        <Button variant="secondary" onClick={close}>{t('plan.files.close')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
