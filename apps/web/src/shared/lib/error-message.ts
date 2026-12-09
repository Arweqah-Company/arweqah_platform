import type { TFunction } from 'i18next';
import { ApiError } from '@/core/api/api-client';
import { formatNumber } from './format-number';

/** The numbers an API error carries in `details` (a count, an amount) for its message to say; a validation error's list of issues carries none. */
function detailParams(details: unknown): Record<string, string> {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return {};
  return Object.fromEntries(Object.entries(details).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, formatNumber(v as number)]));
}

/** Turns an API error into a sentence that says what happened and how to fix it. */
export function errorMessage(t: TFunction, error: unknown): string {
  if (!(error instanceof ApiError)) return t('errors.generic');
  if (error.status === 403) return t('errors.forbidden');
  if (error.status === 404) return t('errors.notFound');
  const key = `errors.${error.code}`;
  return t(key, { defaultValue: error.message || t('errors.generic'), ...detailParams(error.details) });
}
