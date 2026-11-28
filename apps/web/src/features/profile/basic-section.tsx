import { CorePermission, type EmployeeDto } from '@arweqah-platform/shared';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { usePermissions } from '@/core/permissions/can';
import { BasicRequestChanges } from '@/features/employees';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, SectionCard } from '@/shared/ui';
import { useBasicRequest, useCancelBasicRequest } from './api';
import { BasicRequestDialog } from './basic-request-dialog';
import { EnglishNameField } from './english-name-field';
import { BASIC_FIELDS, ownEditable } from './own-editable';

/** My request to change the basic data: waiting (with a cancel button) or just rejected (with HR's reason). */
function RequestStatus({ employee }: { employee: EmployeeDto }) {
  const { t } = useTranslation('profile');
  const { t: tc } = useTranslation();
  const request = useBasicRequest(true).data;
  const cancel = useCancelBasicRequest();
  if (!request || (request.status !== 'pending' && request.status !== 'rejected')) return null;
  const run = async () => {
    try {
      await cancel.mutateAsync();
      toast.success(t('request.cancelled'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  if (request.status === 'rejected') return <div className="sm:col-span-2"><Alert tone="warning"><strong>{t('request.rejectedTitle')}</strong>{request.rejectionReason ? ` — ${t('request.rejectedReason', { reason: request.rejectionReason })}` : ''}</Alert></div>;
  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <Alert tone="info"><strong>{t('request.pendingTitle')}</strong> {t('request.pendingBody')}</Alert>
      <BasicRequestChanges employee={employee} request={request} />
      <div><Button variant="secondary" disabled={cancel.isPending} onClick={() => void run()}>{t('request.cancel')}</Button></div>
    </div>
  );
}

/** Which basic details the person changes here at once (their grant of «edit employees» gives them, FR-228) and which they ask HR for (FR-162). */
function useBasicRoutes(employee: EmployeeDto) {
  const direct = ownEditable(employee).basicDirect;
  return { direct, asked: BASIC_FIELDS.filter((f) => !direct.includes(f)) };
}

/** What the person's grant of «edit employees» lets them change is saved from the card at once (the same fields as the employee page, one list, FR-228); only the rest goes to HR as a request (FR-162). */
function BasicActions({ direct, asks, open }: { direct: boolean; asks: boolean; open: (dialog: 'edit' | 'request') => void }) {
  const { t } = useTranslation('profile');
  return (
    <div className="flex flex-wrap gap-2">
      {direct && <Button variant="secondary" size="sm" onClick={() => open('edit')}>{t('basic.editDirect')}</Button>}
      {asks && <Button variant="secondary" size="sm" onClick={() => open('request')}>{t('request.button')}</Button>}
    </div>
  );
}

/** The basic personal data kept in the employee record (name, gender, nationality, birth date, marital status): HR keeps it; the employee asks for a change and HR approves (FR-162). */
export function BasicSection({ employee }: { employee: EmployeeDto }) {
  const { t, i18n } = useTranslation('profile');
  const ar = i18n.language === 'ar';
  const canAsk = usePermissions().can(CorePermission.ProfileUpdateBasic);
  const { direct, asked } = useBasicRoutes(employee);
  const waiting = useBasicRequest(canAsk).data?.status === 'pending';
  const [dialog, setDialog] = useState<'edit' | 'request' | null>(null);
  const named = (v: { nameAr: string; nameEn: string } | null) => (v ? (ar ? v.nameAr : v.nameEn) : null);
  const facts: [string, string | null | undefined][] = [
    [t('basic.fullName'), employee.fullName],
    [t('basic.gender'), employee.gender === null ? null : t(employee.gender === 0 ? 'basic.male' : 'basic.female')],
    [t('basic.nationality'), named(employee.names.nationality)],
    [t('basic.birthDate'), employee.birthDate],
    [t('basic.maritalStatus'), named(employee.names.maritalStatus)],
  ];
  return (
    <SectionCard id="basic" title={t('basic.title')} description={t('basic.description')} action={<BasicActions direct={direct.length > 0} asks={canAsk && !waiting && asked.length > 0} open={setDialog} />}>
      <div className="grid gap-4 text-sm sm:col-span-2 sm:grid-cols-2">
        {facts.map(([label, value], i) => (
          <Fragment key={label}>
            <dl>
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-0.5">{value || '—'}</dd>
            </dl>
            {i === 0 && <EnglishNameField employee={employee} />}
          </Fragment>
        ))}
      </div>
      {canAsk && <RequestStatus employee={employee} />}
      {/* A record that changed on the server resets the window (its draft is a copy of the old values, which would be sent back as changes); a refetch with nothing new keeps what the person typed. */}
      {dialog && <BasicRequestDialog key={`${dialog}-${employee.updatedAt}`} employee={employee} open mode={dialog} onOpenChange={(o) => !o && setDialog(null)} fields={dialog === 'edit' ? direct : asked} />}
    </SectionCard>
  );
}
