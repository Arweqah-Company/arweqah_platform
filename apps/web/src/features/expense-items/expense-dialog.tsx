import type { ExpenseItemDto, ExpenseLevel } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useRules } from '@/shared/lib/live-validation';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Dialog, FormField, Input, SaveBar } from '@/shared/ui';
import { useSaveExpenseItem } from './api';

interface Props {
  /** The node being renamed, or null when adding. */
  node: ExpenseItemDto | null;
  /** Adding: the node it goes under (null = a new stamp). */
  parent: ExpenseItemDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const levelOf = (node: ExpenseItemDto | null, parent: ExpenseItemDto | null): ExpenseLevel => node?.level ?? (parent ? ((parent.level + 1) as ExpenseLevel) : 1);

/** The name is the only field: the level comes from where the node goes and never changes. */
function useExpenseForm({ node, parent, onOpenChange }: Props) {
  const { t } = useTranslation('expense-items');
  const rules = useRules();
  const save = useSaveExpenseItem();
  const [name, setName] = useState(node?.name ?? '');
  const guard = useSubmitGuard({ name: name.trim() === '' ? t('nameRequired') : rules.text(2)(name) });
  const submit = async () => {
    try {
      await save.mutateAsync(node ? { id: node.id, name: name.trim() } : { parentId: parent?.id ?? null, name: name.trim() });
      toast.success(t(node ? 'saved' : 'added'));
      onOpenChange(false);
    } catch {
      /* shown inside the dialog */
    }
  };
  return { name, setName, save, submit, guard };
}

export function ExpenseDialog(props: Props) {
  const { t } = useTranslation('expense-items');
  const { t: tc } = useTranslation();
  const { node, parent, open, onOpenChange } = props;
  const { name, setName, save, submit, guard } = useExpenseForm(props);
  const level = levelOf(node, parent);
  const place = node ? node.path.slice(0, -1) : parent ? parent.path : [];
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t(node ? `edit.${level}` : `new.${level}`)}>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        {place.length > 0 && <p className="text-sm text-muted">{t('under', { path: place.join(' › ') })}</p>}
        <FormField label={`${t('nameLabel')} *`} error={guard.error('name')}>{(p) => <Input {...p} placeholder={t(`placeholder.${level}`)} value={name} onChange={(e) => setName(e.target.value)} />}</FormField>
        <SaveBar onCancel={() => onOpenChange(false)} onSave={guard.run(submit)} disabled={save.isPending} />
      </div>
    </Dialog>
  );
}
