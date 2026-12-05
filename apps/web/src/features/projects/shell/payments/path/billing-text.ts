import { INVOICE_STAGES, PAYMENT_STEPS, stepText, type InvoiceStageId } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';

/** The names of the billing stages and steps and the role in charge of each, in the language of the screen (the fixed tables of the shared package). */
export function useBillingText() {
  const { i18n } = useTranslation();
  const en = i18n.language.startsWith('en');
  const stage = (id: InvoiceStageId) => {
    const found = INVOICE_STAGES.find((s) => s.id === id)!;
    return { name: en ? found.en : found.ar, note: en ? found.noteEn : found.noteAr };
  };
  const step = (id: string) => {
    const text = stepText(PAYMENT_STEPS.find((s) => s.id === id)!);
    return { name: en ? text.en : text.ar, role: en ? text.roleEn : text.roleAr, attach: PAYMENT_STEPS.find((s) => s.id === id)!.attach };
  };
  return { stage, step, personName: (p: { nameAr: string; nameEn: string }) => (en ? p.nameEn : p.nameAr) };
}
