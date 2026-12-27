import { EVAL_FILE_MAX, type EvalFileResult } from '@arweqah-platform/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ApiError } from '@/core/api/api-client';
import { TITLE_FILE_ACCEPT, TITLE_FILE_MAX_BYTES } from '@/shared/lib/read-document';
import { useDocumentReader } from '@/shared/lib/use-document-reader';
import { Alert, Button, Dialog, DialogFooter, FileDropzone, FormField, Textarea } from '@/shared/ui';
import { readEvalFile, useConfirmEvalFile, useSaveEvalFile } from './api';
import { AiNotes, AiOffer } from './eval-file-ai';
import { Findings, isSound } from './eval-file-findings';
import { formatNumber } from '@/shared/lib/format-number';
import { isTemplateFile, TemplateDownload, TemplateErrors, useTemplateUpload, type TemplateUpload } from './eval-template';

/** The server's check of a text: the result belongs to the text it was made for, so a check that finishes after the text changed is never used. */
function useEvalCheck(text: string) {
  const [checked, setChecked] = useState<{ text: string; result: EvalFileResult } | null>(null);
  const check = useMutation({ mutationFn: (value: string) => readEvalFile({ text: value, dryRun: true }), onSuccess: (r, value) => setChecked({ text: value, result: r }) });
  return { check, result: checked && checked.text === text ? checked.result : null, run: (value: string) => { setChecked(null); check.mutate(value); }, forget: () => setChecked(null), adopt: (result: EvalFileResult, sent: string) => setChecked({ text: sent, result }) };
}

/** What the check found, with the AI's marks when it made the reading. */
function ResultPart({ result }: { result: EvalFileResult }) {
  return (
    <>
      <AiNotes result={result} />
      <Findings result={result} />
    </>
  );
}

/** A sound result may be saved; one the AI made needs its content, so what is saved is what was reviewed. */
const canSave = (result: EvalFileResult | null): boolean => !!result && isSound(result) && (result.source !== 'ai' || !!result.content);

/** What a filled template says: its wrong cells, then the same table as a file's. */
function TemplatePart({ upload, failure }: { upload: TemplateUpload | null; failure: string | null }) {
  const { t } = useTranslation('performance');
  return (
    <>
      {failure && <Alert tone="danger">{t(`file.readErrors.${failure}`)}</Alert>}
      {upload && <TemplateErrors errors={upload.errors} />}
      {upload && <Findings result={upload.result} />}
    </>
  );
}

/** What «Save» sends: the filled template or the AI's reading as the reviewed content, otherwise the text itself. */
function useEvalSave({ text, result, upload, onClose }: { text: string; result: EvalFileResult | null; upload: TemplateUpload | null; onClose: () => void }) {
  const { t } = useTranslation('performance');
  const save = useSaveEvalFile();
  const confirm = useConfirmEvalFile();
  const count = (upload?.result ?? result)?.stages.length ?? 0;
  const finished = { onSuccess: () => { toast.success(t('file.saved', { count })); onClose(); } };
  const onSave = () => {
    if (upload) return confirm.mutate({ content: upload.content, source: 'template' }, finished);
    if (result?.source === 'ai' && result.content) return confirm.mutate({ content: result.content, source: 'ai' }, finished);
    save.mutate(text, finished);
  };
  return { onSave, saveable: canSave(result) || soundTemplate(upload), pending: save.isPending || confirm.isPending, failed: saveFailure(t, save.error ?? confirm.error) };
}

/** The buttons under the dialog: save (off, with the reason beside it, until a sound file was extracted) and close. */
function FileFooter({ saveable, saving, onSave, onClose }: { saveable: boolean; saving: boolean; onSave: () => void; onClose: () => void }) {
  const { t } = useTranslation('performance');
  return (
    <DialogFooter>
      {!saveable && <span className="me-auto self-center text-sm text-muted">{t('file.saveOff')}</span>}
      <Button disabled={!saveable || saving} onClick={onSave}>{t('file.save')}</Button>
      <Button variant="secondary" onClick={onClose}>{t('close')}</Button>
    </DialogFooter>
  );
}

/** The words for a refused or failed save, or null. */
const saveFailure = (t: (key: string) => string, error: unknown): string | null => (error instanceof ApiError ? t('file.saveRefused') : error ? t('file.saveFailed') : null);

/** A template with no wrong cell is saveable like a sound file. */
const soundTemplate = (upload: TemplateUpload | null): boolean => !!upload && !upload.errors.length && isSound(upload.result);

/** The dialog that reads the evaluation file: a filled Excel template, pasted text, or a txt, Word or PDF file read in the browser; the server checks it and nothing is saved before «Save». */
export function EvalFileDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation('performance');
  const [text, setText] = useState('');
  const [empty, setEmpty] = useState(false);
  const { check, result, run, forget, adopt } = useEvalCheck(text);
  const template = useTemplateUpload();
  const reader = useDocumentReader((value) => { setText(value); setEmpty(false); run(value); });
  const pick = (files: File[]) => {
    const file = files[0];
    if (!file) return;
    template.clear();
    if (!isTemplateFile(file)) return void reader.read(files);
    setText('');
    forget();
    void template.read(file);
  };
  const extract = () => { setEmpty(!text.trim()); if (text.trim()) run(text); };
  const saving = useEvalSave({ text, result, upload: template.upload, onClose });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('file.title')} description={t('file.description')} xl>
      <div className="flex flex-col gap-4">
        <TemplateDownload />
        <FileDropzone label={t('file.pick')} accept={`${TITLE_FILE_ACCEPT},.xlsx`} maxBytes={TITLE_FILE_MAX_BYTES} hint={t('file.hint')} busy={check.isPending} onFiles={pick} />
        {reader.failure && <Alert tone="danger">{t(`file.readErrors.${reader.failure}`)}</Alert>}
        <FormField label={t('file.paste')} hint={t('file.limit', { max: formatNumber(EVAL_FILE_MAX) })}>{(p) => <Textarea {...p} rows={6} placeholder={t('file.pastePlaceholder')} value={text} maxLength={EVAL_FILE_MAX} onChange={(e) => { setText(e.target.value); setEmpty(false); forget(); template.clear(); }} />}</FormField>
        <div><Button disabled={check.isPending} onClick={extract}>{t('file.check')}</Button></div>
        <p role="alert" className="text-sm text-danger-text empty:hidden">{empty ? t('file.pasteFirst') : undefined}</p>
        <AiOffer text={text} onResult={(answer, sent) => sent === text && adopt(answer, sent)} />
        {check.isError && <Alert tone="danger">{t('file.checkFailed')}</Alert>}
        {result && <ResultPart result={result} />}
        <TemplatePart upload={template.upload} failure={template.failure} />
        {saving.failed && <Alert tone="danger">{saving.failed}</Alert>}
      </div>
      <FileFooter saveable={saving.saveable} saving={saving.pending} onSave={saving.onSave} onClose={onClose} />
    </Dialog>
  );
}
