import i18n, { type TFunction } from 'i18next';
import { ApiError } from '@/core/api/api-client';
import { formatNumber } from './format-number';

/** The numbers an API error carries in `details` (a count, an amount) for its message to say; a validation error's list of issues carries none. */
function detailParams(details: unknown): Record<string, string> {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return {};
  return Object.fromEntries(Object.entries(details).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, formatNumber(v as number)]));
}

/** The sentence a rule's own error carries in both languages (`details.messageAr` / `messageEn`), in the language of `t`; undefined when it carries none. */
function ownSentence(t: TFunction, details: unknown): string | undefined {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return undefined;
  const { messageAr, messageEn } = details as { messageAr?: unknown; messageEn?: unknown };
  const text = ((t as { lng?: string }).lng ?? i18n.language ?? 'ar').startsWith('en') ? messageEn : messageAr;
  return typeof text === 'string' && text ? text : undefined;
}

/** Turns an API error into a sentence that says what happened and how to fix it. */
export function errorMessage(t: TFunction, error: unknown): string {
  if (!(error instanceof ApiError)) return t('errors.generic');
  if (error.status === 403) return t('errors.forbidden');
  if (error.status === 404) return t('errors.notFound');
  const key = `errors.${error.code}`;
  return t(key, { defaultValue: ownSentence(t, error.details) ?? (error.message || t('errors.generic')), ...detailParams(error.details) });
}
