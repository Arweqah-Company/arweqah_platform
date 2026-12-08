import { useState } from 'react';

/**
 * A save button that is never switched off for what is missing: pressing it with something wrong shows the list of what to
 * fix (`problems`, already translated) instead of doing nothing; once fixed the list goes by itself. Wrap the action with `run`.
 */
export function useSubmitGuard(problems: string[]): { shown: string[]; run: <A extends unknown[]>(action: (...args: A) => unknown) => (...args: A) => void } {
  const [attempted, setAttempted] = useState(false);
  const run = <A extends unknown[]>(action: (...args: A) => unknown) => (...args: A): void => {
    if (problems.length > 0) setAttempted(true);
    else void action(...args);
  };
  return { shown: attempted ? problems : [], run };
}
