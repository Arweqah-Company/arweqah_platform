import type { PrintDocumentDto } from '@arweqah-platform/shared';
import { amountOf } from '../../domain/rules/payment-figures';

/** The number printed on a draft (`DR-…`) or an invoice (`INV-…`): the project's code (or the start of its id) and the payment's place in the list. */
export function documentNumber(kind: PrintDocumentDto['kind'], project: { zohoCode: string | null; id: string }, position: number): string {
  return `${kind === 'draft' ? 'DR' : 'INV'}-${project.zohoCode ?? project.id.slice(0, 8)}-${position + 1}`;
}

/** Before tax, the tax and the total of a payment; every figure null without the amounts key. */
export function documentFigures(amount: number | null, vatPercent: number | null): Pick<PrintDocumentDto, 'beforeTax' | 'vatPercent' | 'vat' | 'total'> {
  if (amount === null) return { beforeTax: null, vatPercent: null, vat: null, total: null };
  const rate = vatPercent ?? 0;
  const vat = Math.round(amount * rate) / 100;
  return { beforeTax: amount, vatPercent: rate, vat, total: Math.round((amount + vat) * 100) / 100 };
}

/** The deliverables a payment covers, with their plan codes and names (an id no longer in the plan is left out). */
export function coveredDeliverables(ids: string[], items: { id: string; name: string }[], codes: Map<string, string>): { code: string; name: string }[] {
  const byId = new Map(items.map((i) => [i.id, i.name]));
  return ids.flatMap((id) => (byId.has(id) ? [{ code: codes.get(id) ?? '', name: byId.get(id) as string }] : []));
}

/** One payment's amount, or null when the contract has no value or the caller lacks the amounts key. */
export function amountOfPayment(contractValue: number | null | undefined, payment: { amount: number | null; percent: number }, amounts: boolean): number | null {
  return amounts && contractValue != null ? amountOf(contractValue, payment) : null;
}
