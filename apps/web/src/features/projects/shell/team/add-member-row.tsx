import type { ProjectTeamDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useDebounced } from '@/shared/lib/use-debounced';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, Combobox, DateInput, FormField, Select } from '@/shared/ui';
import { useAddMember, useProjectPeople } from '../../api';

const today = () => new Date().toISOString().slice(0, 10);

/** The add row of the team tab: the person (search from the first letter), the role, the day the role starts and «Add member». */
export function AddMemberRow({ projectId, team }: { projectId: string; team: ProjectTeamDto }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const add = useAddMember(projectId);
  const [search, setSearch] = useState('');
  const people = useProjectPeople(useDebounced(search, 250), true);
  const [userId, setUserId] = useState('');
  const [roleId, setRoleId] = useState(team.roles[1]?.id ?? team.roles[0]?.id ?? '');
  const [startsOn, setStartsOn] = useState(today());
  const taken = new Set(team.members.map((m) => m.userId));
  const options = (people.data ?? []).filter((x) => !taken.has(x.id)).map((x) => ({ value: x.id, label: i18n.language === 'ar' ? x.nameAr : x.nameEn }));
  const guard = useSubmitGuard({ userId: userId ? undefined : t('team.pickEmployee'), roleId: roleId ? undefined : tc('validation.pick'), startsOn: startsOn ? undefined : tc('validation.date') });
  const submit = guard.run(async () => {
    try {
      await add.mutateAsync({ userId, roleId, startsOn });
      setUserId('');
      toast.success(t('team.added'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  });
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <FormField label={`${t('team.employee')} *`} error={guard.error('userId')}>{(p) => <Combobox {...p} label={t('team.employee')} value={userId} onSearch={setSearch} onChange={(v) => setUserId(v ?? '')} options={options} placeholder={t('managerPlaceholder')} />}</FormField>
      <FormField label={`${t('team.role')} *`} error={guard.error('roleId')}>{(p) => <Select {...p} aria-label={t('team.role')} value={roleId} onChange={(e) => setRoleId(e.target.value)}>{team.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>}</FormField>
      <FormField label={`${t('team.startsOn')} *`} error={guard.error('startsOn')}>{(p) => <DateInput {...p} value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />}</FormField>
      <div className="flex items-end">
        <Button disabled={add.isPending} onClick={submit}><Plus className="size-4" aria-hidden />{t('team.add')}</Button>
      </div>
    </div>
  );
}
