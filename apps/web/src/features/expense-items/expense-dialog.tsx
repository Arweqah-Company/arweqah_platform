import type { ExpenseItemDto, ExpenseLevel } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Alert, Button, Dialog, FormField, Input } from '@/shared/ui';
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
  const save = useSaveExpenseItem();
  const [name, setName] = useState(node?.name ?? '');
  const submit = async () => {
    try {
      await save.mutateAsync(node ? { id: node.id, name: name.trim() } : { parentId: parent?.id ?? null, name: name.trim() });
      toast.success(t(node ? 'saved' : 'added'));
      onOpenChange(false);
    } catch {
      /* shown inside the dialog */
    }
  };
  return { name, setName, save, submit, valid: name.trim().length >= 2 };
}

export function ExpenseDialog(props: Props) {
  const { t } = useTranslation('expense-items');
  const { t: tc } = useTranslation();
  const rules = useRules();
  const { node, parent, open, onOpenChange } = props;
  const { name, setName, save, submit, valid } = useExpenseForm(props);
  const level = levelOf(node, parent);
  const nameRule = (value: string) => (value.trim() === '' ? t('nameRequired') : rules.text(2)(value));
  const live = useLiveError(name, nameRule);
  const place = node ? node.path.slice(0, -1) : parent ? parent.path : [];
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t(node ? `edit.${level}` : `new.${level}`)}>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        {place.length > 0 && <p className="text-sm text-muted">{t('under', { path: place.join(' › ') })}</p>}
        <FormField label={`${t('nameLabel')} *`} error={live.error}>{(p) => <Input {...p} placeholder={t(`placeholder.${level}`)} onBlur={live.onBlur} value={name} onChange={(e) => setName(e.target.value)} />}</FormField>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>{tc('actions.cancel')}</Button>
          <Button disabled={!valid || save.isPending} onClick={() => void submit()}>{tc('actions.save')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
