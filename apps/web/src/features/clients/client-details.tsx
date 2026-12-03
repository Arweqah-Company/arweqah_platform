import { CorePermission, type ClientDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { Badge, Button, DetailsDialog } from '@/shared/ui';

/** A client's facts (a client has no page of its own): e-mail, phone and the projects it owns. */
export function ClientDetails({ client, onEdit, onClose }: { client: ClientDto; onEdit: () => void; onClose: () => void }) {
  const { t } = useTranslation('clients');
  const { t: tc } = useTranslation();
  const ltr = (value: string | null) => (value ? <span dir="ltr">{value}</span> : null);
  const projects = client.projectNames.length ? <span className="flex flex-wrap gap-1">{client.projectNames.map((n) => <Badge key={n} tone="info">{n}</Badge>)}</span> : t('noProjects');
  return (
    <DetailsDialog
      title={client.name}
      rows={[[t('email'), ltr(client.email)], [t('phone'), ltr(client.phone)], [`${t('projects')} (${client.projectsCount})`, projects]]}
      onClose={onClose}
      footer={<Can permission={CorePermission.ClientsUpdate}><Button onClick={onEdit}>{tc('actions.edit')}</Button></Can>}
    />
  );
}
