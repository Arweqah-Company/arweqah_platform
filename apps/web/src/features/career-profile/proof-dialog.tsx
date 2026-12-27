import { PROOF_KINDS, PROOF_NOTE_MAX, type LearningRecordDto, type ProofKind } from '@arweqah-platform/shared';
import { useMaxUploadBytes } from '@/shared/lib/use-max-upload';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert, Button, Dialog, DialogFooter, FileDropzone, FormField, Input, Textarea } from '@/shared/ui';
import { useSubmitProof } from './api';

/** The kind of proof as a card to choose: what it is and who approves it. */
function KindCards({ value, onChange }: { value: ProofKind; onChange: (kind: ProofKind) => void }) {
  const { t } = useTranslation('career-profile');
  return (
    <div role="radiogroup" aria-label={t('proof.kind')} className="grid gap-2">
      {PROOF_KINDS.map((kind) => (
        <label key={kind} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-300 bg-white p-3 has-[:checked]:border-link has-[:checked]:bg-petrol-50 has-[:checked]:ring-2 has-[:checked]:ring-link">
          <input type="radio" name="proof-kind" className="mt-1 size-4 accent-petrol-800" checked={value === kind} onChange={() => onChange(kind)} />
          <span><b className="block text-fg">{t(`proof.kinds.${kind}.title`)}</b><span className="text-sm text-muted">{t(`proof.kinds.${kind}.hint`)}</span></span>
        </label>
      ))}
    </div>
  );
}

const HTTPS = /^https:\/\/\S+$/i;

/** What the person shows as the proof: a file, a written text or a link (at least one). */
function useEvidence() {
  const [file, setFile] = useState<File>();
  const [note, setNote] = useState('');
  const [link, setLink] = useState('');
  const badLink = !!link.trim() && !HTTPS.test(link.trim());
  const empty = !file && !note.trim() && !link.trim();
  const value = { file, note: note.trim() || undefined, link: link.trim() || undefined };
  return { file, setFile, note, setNote, link, setLink, badLink, empty, value };
}

/** The three ways to show the proof. */
function EvidenceFields({ evidence, busy }: { evidence: ReturnType<typeof useEvidence>; busy: boolean }) {
  const { t } = useTranslation('career-profile');
  const maxBytes = useMaxUploadBytes();
  const { file, setFile, note, setNote, link, setLink, badLink, empty } = evidence;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-medium">{t('proof.evidence')}</legend>
      <FileDropzone label={t('proof.pick')} hint={t('proof.fileHint')} accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" maxBytes={maxBytes} busy={busy} onFiles={(files) => setFile(files[0])} />
      {file && <p className="text-sm text-muted">{t('proof.chosenFile', { name: file.name })}</p>}
      <FormField label={t('proof.note')}>{(p) => <Textarea {...p} rows={3} maxLength={PROOF_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />}</FormField>
      <FormField label={t('proof.link')} error={badLink ? t('editor.linkInvalid') : undefined}>{(p) => <Input {...p} dir="ltr" maxLength={500} placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />}</FormField>
      {empty && <p className="text-sm text-muted">{t('proof.evidenceRequired')}</p>}
    </fieldset>
  );
}

/** «Send a proof»: its kind and what shows it; a rejected proof shows why it was rejected. */
export function ProofDialog({ unitId, unitTitle, record, onClose }: { unitId: string; unitTitle: string; record?: LearningRecordDto; onClose: () => void }) {
  const { t } = useTranslation('career-profile');
  const send = useSubmitProof();
  const [kind, setKind] = useState<ProofKind>('certificate');
  const evidence = useEvidence();
  const submit = () => send.mutate({ unitId, kind, ...evidence.value }, { onSuccess: () => { toast.success(t('proof.sent')); onClose(); } });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('proof.title')} description={unitTitle}>
      {record?.status === 'rej' && <Alert tone="danger">{t('proof.rejectedBecause', { reason: record.rejectionReason })}</Alert>}
      <KindCards value={kind} onChange={setKind} />
      <EvidenceFields evidence={evidence} busy={send.isPending} />
      {send.isError && <Alert tone="danger">{t('proof.failed')}</Alert>}
      <DialogFooter>
        <Button disabled={evidence.empty || evidence.badLink || send.isPending} onClick={submit}>{t('proof.send')}</Button>
        <Button variant="secondary" onClick={onClose}>{t('file.close')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
