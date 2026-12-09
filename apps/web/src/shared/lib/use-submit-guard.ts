import { useEffect, useState } from 'react';

/** The window the person is working in: the topmost dialog, or the page. */
function workArea(): ParentNode {
  const dialogs = document.querySelectorAll('[role="dialog"]');
  return dialogs[dialogs.length - 1] ?? document;
}

/** Takes the person to the first field that is wrong: it is scrolled into view and focused. */
function showFirstProblem(): void {
  const first = workArea().querySelector<HTMLElement>('[aria-invalid="true"]');
  first?.scrollIntoView({ block: 'center' });
  first?.focus({ preventScroll: true });
}

/**
 * A save button that is never switched off for what is missing. Give it what is wrong now, field by field (`errors`: the
 * translated message of each wrong field, or nothing); pressing save with something wrong shows each message **under its own
 * field** (`error(field)`, pass it to `FormField error`) and takes the person to the first one, instead of doing nothing. A
 * message goes by itself as the person fixes the field. Wrap the save action with `run`.
 */
export function useSubmitGuard(errors: Record<string, string | undefined>): { attempted: boolean; error: (field: string) => string | undefined; run: <A extends unknown[]>(action: (...args: A) => unknown) => (...args: A) => void } {
  const [attempts, setAttempts] = useState(0);
  const wrong = Object.values(errors).some(Boolean);
  useEffect(() => {
    if (attempts > 0) showFirstProblem();
  }, [attempts]);
  const run = <A extends unknown[]>(action: (...args: A) => unknown) => (...args: A): void => {
    if (wrong) setAttempts((n) => n + 1);
    else void action(...args);
  };
  return { attempted: attempts > 0, error: (field) => (attempts > 0 ? errors[field] : undefined), run };
}
