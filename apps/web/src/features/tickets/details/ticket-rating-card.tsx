import type { TicketDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { StarsShown } from '@/shared/ui';

/** What the sender gave this ticket when they confirmed its closing, and the average of the person it went to (FR-251). Only for those the API sends it to. */
export function TicketRatingCard({ ticket }: { ticket: TicketDto }) {
  const { t } = useTranslation('tickets');
  const { rating } = ticket;
  if (!rating) return null;
  return (
    <section aria-label={t('rating.heading')} className="flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-4">
      <h2 className="text-sm font-bold text-muted">{t('rating.heading')}</h2>
      <div className="flex flex-wrap items-center gap-3">
        <StarsShown value={rating.stars} size="size-6" />
        <span className="text-sm font-bold">{t('rating.of', { stars: rating.stars })}</span>
        <span className="text-sm text-muted">{rating.ratedUser ? t('rating.ratedUser', { name: rating.ratedUser.name }) : t('rating.ratedDesk')}</span>
      </div>
      <p className="text-sm text-muted">{t('rating.average', { average: rating.average, count: rating.count })}</p>
    </section>
  );
}
