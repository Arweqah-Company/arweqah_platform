import { CorePermission, TICKET_ARCHIVE_DAYS } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePermissions } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { saveWithToast } from '@/shared/lib/use-save-toast';
import { Alert, Button, FormField, Input, SectionCard } from '@/shared/ui';
import { useArchiveSettings, useSaveArchiveSettings } from '../api';

function ArchiveSettingsForm({ days, minDays }: { days: number; minDays: number }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const save = useSaveArchiveSettings();
  const [value, setValue] = useState(days);
  const submit = saveWithToast(save.mutateAsync, t('archive.settings.saved'));
  const min = Math.max(TICKET_ARCHIVE_DAYS.min, minDays);
  const valid = Number.isInteger(value) && value >= min && value <= TICKET_ARCHIVE_DAYS.max;
  return (
    <div className="flex flex-col gap-4">
      <FormField label={t('archive.settings.days')} hint={t('archive.settings.hint', { min })} error={valid ? undefined : t('archive.settings.range', { min, max: TICKET_ARCHIVE_DAYS.max })}>
        {(p) => <Input {...p} type="number" dir="ltr" min={min} max={TICKET_ARCHIVE_DAYS.max} step={1} value={Number.isNaN(value) ? '' : value} onChange={(e) => setValue(e.target.value === '' ? Number.NaN : Number(e.target.value))} />}
      </FormField>
      {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
      <div><Button disabled={!valid || save.isPending || value === days} onClick={() => void submit({ archiveAfterDays: value })}>{t('archive.settings.save')}</Button></div>
    </div>
  );
}

/** The platform's one number of the automatic archive: a closed ticket leaves every list after this many days (FR-233). Only for whoever holds the key. */
export function ArchiveSettingsCard() {
  const { t } = useTranslation('tickets');
  const allowed = usePermissions().can(CorePermission.TicketsSettingsEdit);
  const settings = useArchiveSettings(allowed);
  if (!allowed || !settings.data) return null;
  return (
    <SectionCard id="archive" title={t('archive.settings.title')} description={t('archive.settings.description')}>
      <div className="sm:col-span-2"><ArchiveSettingsForm key={settings.data.archiveAfterDays} days={settings.data.archiveAfterDays} minDays={settings.data.minDays} /></div>
    </SectionCard>
  );
}
