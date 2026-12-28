import { useTranslation } from 'react-i18next';
import { Select } from './form-field';

/** "Group by": a select with a "none" choice and the ways a list can be grouped. The label and the "none" choice are the same words on every list (tickets and tasks said it two ways before). */
export function GroupSelect<V extends string>({ options, value, onChange }: { options: { value: V; label: string }[]; value: V | ''; onChange: (value: V | '') => void }) {
  const { t } = useTranslation();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="whitespace-nowrap text-muted">{t('grouping.label')}</span>
      <Select aria-label={t('grouping.label')} className="h-11 min-w-40" value={value} onChange={(e) => onChange(e.target.value as V | '')}>
        <option value="">{t('grouping.none')}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>
    </label>
  );
}
