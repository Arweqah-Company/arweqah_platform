import { useTranslation } from 'react-i18next';
import { Select } from '@/shared/ui';
import { useProjectTeam } from '../../api';
import { NO_OWNER } from './targets-model';

/** One member of the project team (the owner of a target or a work). `optional` adds the «no owner» choice. */
export function TeamSelect({ projectId, value, onChange, optional, id, 'aria-invalid': invalid, 'aria-describedby': describedBy }: { projectId: string; value: string; onChange: (v: string) => void; optional?: boolean; id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) {
  const { t, i18n } = useTranslation('projects');
  const team = useProjectTeam(projectId, true);
  return (
    <Select id={id} aria-invalid={invalid} aria-describedby={describedBy} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value={NO_OWNER}>{optional ? t('targets.noOwner') : t('targets.pickOwner')}</option>
      {(team.data?.members ?? []).map((m) => <option key={m.id} value={m.userId}>{(i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr}</option>)}
    </Select>
  );
}
