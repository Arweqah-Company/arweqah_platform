import type { ClientDto } from '@arweqah-platform/shared';
import type { ClientView } from '../../domain/types/client.types';

export const toClientDto = (client: ClientView, projectNames: string[]): ClientDto => ({
  id: client.id,
  name: client.name,
  email: client.email,
  phone: client.phone,
  projectsCount: projectNames.length,
  projectNames,
});
