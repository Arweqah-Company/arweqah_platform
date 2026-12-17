import type { OverviewDetailsDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { CardEmpty, OverviewCard } from './overview-card';

type Member = NonNullable<OverviewDetailsDto['team']>[number];
type Holder = NonNullable<OverviewDetailsDto['stakeholders']>[number];

/** «Our team»: the members and their team roles, with the button to the settings. */
export function OverviewTeamCard({ projectId, members }: { projectId: string; members: Member[] }) {
  const { t, i18n } = useTranslation('projects');
  return (
    <OverviewCard title={t('overview.team.title')} to={`/projects/${projectId}/settings?tab=team`} linkLabel={t('overview.team.settings')} tour="overview-team">
      {members.length === 0 ? <CardEmpty>{t('overview.team.empty')}</CardEmpty> : (
        <ul className="flex flex-col gap-1">
          {members.map((m) => (
            <li key={m.userId} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm">
              <b>{(i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr}</b>
              <span className="text-muted">{m.roleName}</span>
            </li>
          ))}
        </ul>
      )}
    </OverviewCard>
  );
}

/** «Owner party stakeholders»: names and e-mails, with the button to all of them. */
export function OverviewPeopleCard({ projectId, people }: { projectId: string; people: Holder[] }) {
  const { t } = useTranslation('projects');
  return (
    <OverviewCard title={t('overview.people.title')} to={`/projects/${projectId}/stake`} linkLabel={t('overview.people.all')} tour="overview-people">
      {people.length === 0 ? <CardEmpty>{t('overview.people.empty')}</CardEmpty> : (
        <ul className="flex flex-col gap-1">
          {people.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm">
              <b>{p.name}</b>
              <span className="text-muted" dir="ltr">{p.email}</span>
            </li>
          ))}
        </ul>
      )}
    </OverviewCard>
  );
}
