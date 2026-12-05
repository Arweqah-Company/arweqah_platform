import type { StakeholderPasswordDto } from '@arweqah-platform/shared';
import { Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert, Button, Dialog, DialogFooter, FormField, Input } from '@/shared/ui';

/** «Password for <name>»: shown once; the platform keeps only a hash, so a lost one is regenerated. */
export function PasswordDialog({ result, onClose }: { result: StakeholderPasswordDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${result.stakeholder.email}\n${result.password}`);
      toast.success(t('stake.copied'));
    } catch {
      toast.error(t('stake.copyFailed'));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('stake.passwordTitle', { name: result.stakeholder.name })}>
      <div className="grid gap-4">
        <Alert tone="warning">{t('stake.passwordNote')}</Alert>
        <FormField label={t('stake.email')}>{(p) => <Input {...p} dir="ltr" readOnly value={result.stakeholder.email} />}</FormField>
        <FormField label={t('stake.password')}>{(p) => <Input {...p} dir="ltr" readOnly value={result.password} />}</FormField>
      </div>
      <DialogFooter>
        <Button onClick={copy}><Copy className="size-4" aria-hidden />{t('stake.copy')}</Button>
        <Button variant="secondary" onClick={onClose}>{tc('actions.close')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
