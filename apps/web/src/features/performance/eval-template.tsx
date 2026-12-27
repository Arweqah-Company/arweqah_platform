import { resultOfContent, type EvalFileContent, type EvalFileResult } from '@arweqah-platform/shared';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { readImportSheets, ImportFileError } from '@/shared/data-exchange/read-sheet';
import { downloadBlob } from '@/shared/data-exchange/export-file';
import { buildWorkbookTemplate } from '@/shared/data-exchange/template';
import { Alert, Button } from '@/shared/ui';
import { useTemplates } from './api';
import { readTemplate } from './eval-template-content';
import { evalSheets } from './eval-template-sheets';

export interface TemplateUpload {
  result: EvalFileResult;
  content: EvalFileContent;
  errors: string[];
}

export const isTemplateFile = (file: File): boolean => /\.xlsx$/i.test(file.name);

/** A filled template read in the browser; `failure` is why the file itself could not be read. */
export function useTemplateUpload() {
  const { t } = useTranslation('performance');
  const { t: common } = useTranslation();
  const [upload, setUpload] = useState<TemplateUpload | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // Clearing also drops a read still running: its answer belongs to a file the person has left.
  const latest = useRef(0);
  const clear = () => { latest.current += 1; setUpload(null); setFailure(null); };
  const read = async (file: File) => {
    clear();
    const turn = latest.current;
    const sheets = evalSheets(t);
    try {
      const reading = readTemplate(await readImportSheets(file, sheets), sheets, common);
      if (turn !== latest.current) return;
      setUpload({ ...reading, result: { ...resultOfContent(reading.content), saved: false } });
    } catch (error) {
      if (turn !== latest.current) return;
      setFailure(error instanceof ImportFileError && error.reason === 'empty' ? 'empty' : 'unreadable');
    }
  };
  return { upload, failure, read, clear };
}

/** «Download the template»: the workbook filled with what is kept now. */
export function TemplateDownload() {
  const { t } = useTranslation('performance');
  const templates = useTemplates();
  const download = async () => {
    try {
      const prompts = { date: { title: '', text: '' }, phone: { title: '', text: '' } };
      const blob = await buildWorkbookTemplate(evalSheets(t, templates.data), { template: '', lists: t('file.template.listsSheet'), prompts });
      downloadBlob(blob, `${t('file.template.fileName')}.xlsx`);
    } catch {
      toast.error(t('file.template.downloadFailed'));
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" disabled={templates.isLoading} onClick={() => void download()}>{t('file.template.download')}</Button>
      <span className="text-sm text-muted">{t('file.template.downloadHint')}</span>
    </div>
  );
}

export function TemplateErrors({ errors }: { errors: string[] }) {
  const { t } = useTranslation('performance');
  if (!errors.length) return null;
  return (
    <Alert tone="danger">
      {t('file.template.cellErrors')}
      <ul className="list-disc ps-5">{errors.slice(0, 30).map((e) => <li key={e}>{e}</li>)}</ul>
    </Alert>
  );
}
