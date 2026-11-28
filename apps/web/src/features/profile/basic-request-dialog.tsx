import { basicRequestSchema, type BasicRequestInput, type EmployeeDto } from '@arweqah-platform/shared';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useLookups } from '@/features/employees';
import { isRealDay } from '@/shared/lib/date-mask';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, Combobox, DateInput, Dialog, DialogFooter, FormField, Input, Select } from '@/shared/ui';
import { useSaveBasicDirect, useSendBasicRequest } from './api';
import { BASIC_FIELDS, type BasicField } from './own-editable';

interface Draft { fullName: string; gender: string; nationalityId: string; birthDate: string; maritalStatusId: string }

const draftOf = (e: EmployeeDto): Draft => ({ fullName: e.fullName, gender: e.gender === null ? '' : String(e.gender), nationalityId: e.nationalityId ?? '', birthDate: e.birthDate ?? '', maritalStatusId: e.maritalStatusId ?? '' });

/** What each field sends when it differs from the record (the text is trimmed, the gender is a number); an empty field sends nothing. */
const SEND: { [K in keyof Draft]: (value: string) => string | number } = {
  fullName: (v) => v.trim(),
  gender: Number,
  nationalityId: (v) => v,
  birthDate: (v) => v,
  maritalStatusId: (v) => v,
};

/** Only what differs from the record is asked for: a field left as it is, or empty, is not a change. */
export function changesOf(draft: Draft, record: Draft, fields: readonly BasicField[] = BASIC_FIELDS): BasicRequestInput {
  const keys = (Object.keys(SEND) as (keyof Draft)[]).filter((k) => fields.includes(k as BasicField));
  const changed = keys.filter((k) => draft[k].trim() !== '' && draft[k].trim() !== record[k]);
  return Object.fromEntries(changed.map((k) => [k, SEND[k](draft[k])])) as BasicRequestInput;
}

/** The fields of the window: only the ones it is for (the others are changed or asked for in the other window). */
function RequestFields({ draft, set, fields, birthProblem }: { draft: Draft; set: (key: keyof Draft) => (value: string) => void; fields: readonly BasicField[]; birthProblem: string | undefined }) {
  const { t, i18n } = useTranslation('profile');
  const lookups = useLookups().data;
  const shows = (field: BasicField) => fields.includes(field);
  const label = (x: { nameAr: string; nameEn: string }) => (i18n.language === 'ar' ? x.nameAr : x.nameEn);
  return (
    <>
        {shows('fullName') && <FormField label={t('basic.fullName')} error={draft.fullName.trim() ? undefined : t('request.errors.fullName')}>{(p) => <Input {...p} value={draft.fullName} onChange={(e) => set('fullName')(e.target.value)} />}</FormField>}
        {shows('gender') && <FormField label={t('basic.gender')}>
          {(p) => <Select {...p} value={draft.gender} onChange={(e) => set('gender')(e.target.value)}><option value="" disabled>{t('request.choose')}</option><option value="0">{t('basic.male')}</option><option value="1">{t('basic.female')}</option></Select>}
        </FormField>}
        {shows('nationalityId') && <FormField label={t('basic.nationality')}>{(p) => <Combobox {...p} label={t('basic.nationality')} value={draft.nationalityId} onChange={(v) => set('nationalityId')(v ?? '')} options={(lookups?.countries ?? []).map((c) => ({ value: c.id, label: label(c) }))} />}</FormField>}
        {shows('birthDate') && <FormField label={t('basic.birthDate')} hint={t('request.birthHint')} error={birthProblem}>{(p) => <DateInput {...p} value={draft.birthDate} onChange={(e) => set('birthDate')(e.target.value)} />}</FormField>}
        {shows('maritalStatusId') && <FormField label={t('basic.maritalStatus')}>
          {(p) => <Select {...p} value={draft.maritalStatusId} onChange={(e) => set('maritalStatusId')(e.target.value)}><option value="" disabled>{t('request.choose')}</option>{(lookups?.maritalStatuses ?? []).map((m) => <option key={m.id} value={m.id}>{label(m)}</option>)}</Select>}
        </FormField>}
    </>
  );
}

/** The texts of each window. */
const TEXT = { edit: { title: 'edit.title', description: 'edit.description', done: 'edit.saved', send: 'edit.save' }, request: { title: 'request.title', description: 'request.description', done: 'request.sent', send: 'request.send' } } as const;

/** The saving of the window: a request for HR, or the change itself for whoever may edit these details (FR-228). */
function useSubmitBasic(employee: EmployeeDto, mode: 'request' | 'edit') {
  const send = useSendBasicRequest();
  const save = useSaveBasicDirect(employee.id);
  const active = mode === 'edit' ? save : send;
  return { mutateAsync: (input: BasicRequestInput) => active.mutateAsync(input), isPending: active.isPending, isError: active.isError, error: active.error };
}

/**
 * «Change my basic data»: the details filled with the record's values. `request` (FR-162) creates a request for HR and nothing changes until it approves;
 * `edit` (FR-228) is for the details the person's grant of «edit employees» gives them: it saves them at once, in the same window.
 */
export function BasicRequestDialog({ employee, open, onOpenChange, fields = BASIC_FIELDS, mode = 'request' }: { employee: EmployeeDto; open: boolean; onOpenChange: (open: boolean) => void; /** The details in the window. */ fields?: readonly BasicField[]; mode?: 'request' | 'edit' }) {
  const { t } = useTranslation('profile');
  const { t: tc } = useTranslation();
  const send = useSubmitBasic(employee, mode);
  const text = TEXT[mode];
  // A save that ends after the window was replaced (the record changed on the server) must not close the replacement: it closes only the window that started it.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const record = draftOf(employee);
  const [draft, setDraft] = useState<Draft>(record);
  const set = (key: keyof Draft) => (value: string) => setDraft((prev) => ({ ...prev, [key]: value }));
  const parsed = basicRequestSchema.safeParse(changesOf(draft, record, fields));
  const birthWrong = !parsed.success && parsed.error.issues.some((i) => i.path[0] === 'birthDate');
  const birthProblem = birthWrong ? t(isRealDay(draft.birthDate) ? 'request.errors.birthDate' : 'request.errors.birthFormat') : undefined; // a half-typed day is told to be finished, not judged by its age
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!parsed.success) return;
    try {
      await send.mutateAsync(parsed.data);
      toast.success(t(text.done));
      if (alive.current) onOpenChange(false);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t(text.title)} description={t(text.description)} wide>
      <form className="grid gap-x-5 gap-y-4 sm:grid-cols-2" onSubmit={(e) => void submit(e)} noValidate>
        <RequestFields draft={draft} set={set} fields={fields} birthProblem={birthProblem} />
        {send.isError && <div className="sm:col-span-2"><Alert>{errorMessage(tc, send.error)}</Alert></div>}
        {mode === 'request' && <div className="sm:col-span-2"><Alert tone="info">{t('request.note')}</Alert></div>}
        <div className="sm:col-span-2">
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>{tc('actions.cancel')}</Button>
            <Button type="submit" disabled={send.isPending || !parsed.success}>{t(text.send)}</Button>
          </DialogFooter>
        </div>
      </form>
    </Dialog>
  );
}
