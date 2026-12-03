import { PROJECT_STAGES } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';

/** The name of a stage (0…4) in the language of the screen. */
export function useStageNames(): (n: number) => string {
  const { i18n } = useTranslation();
  return (n) => PROJECT_STAGES.find((s) => s.number === n)?.[i18n.language === 'ar' ? 'ar' : 'en'] ?? String(n);
}
