import type { ReactNode } from 'react';

/** A person or a portfolio in the language of the screen (the other name when one is empty, a dash when none). */
export const named = (lang: string, p: { nameAr: string; nameEn: string } | null): string => (p ? (lang === 'ar' ? p.nameAr : p.nameEn) || p.nameAr : '—');

/** One labelled value of a card's fact grid. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="font-medium">{children}</div>
    </div>
  );
}
