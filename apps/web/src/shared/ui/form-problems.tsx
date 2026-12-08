import { useTranslation } from 'react-i18next';
import { Alert } from './alert';

/** What the person still has to fix before the form can be saved (shown after they press save; empty = nothing is drawn). */
export function FormProblems({ problems }: { problems: string[] }) {
  const { t } = useTranslation();
  if (problems.length === 0) return null;
  return (
    <Alert tone="danger">
      <p className="font-bold">{t('validation.fixBefore')}</p>
      <ul className="mt-1 list-disc ps-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
    </Alert>
  );
}
