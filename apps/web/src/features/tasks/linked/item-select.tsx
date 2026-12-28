import { PROJECT_ITEM_KINDS, type ProjectItemOptionDto, type ProjectItemRef } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Combobox } from '@/shared/ui';

interface Props {
  options: ProjectItemOptionDto[];
  value: string | null;
  onChange: (item: ProjectItemRef | null) => void;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  disabled?: boolean;
}

/** Which item of the project the task belongs to, searched by name, its kind beside it; the first choice is the project itself. */
export function ItemSelect({ options, value, onChange, 'aria-label': label, ...field }: Props) {
  const { t } = useTranslation('tasks');
  const choose = (id: string | null) => {
    const found = options.find((o) => o.id === id);
    onChange(found ? { kind: found.kind, id: found.id } : null);
  };
  const listed = PROJECT_ITEM_KINDS.flatMap((kind) => options.filter((o) => o.kind === kind)).map((o) => ({ value: o.id, label: o.title, hint: t(`linked.kind.${o.kind}`) }));
  return <Combobox {...field} label={label ?? t('linked.item')} value={value ?? ''} options={[{ value: '', label: t('linked.noItem') }, ...listed]} onChange={choose} />;
}
