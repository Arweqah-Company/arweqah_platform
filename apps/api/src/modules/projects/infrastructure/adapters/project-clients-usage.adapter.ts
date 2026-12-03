import { Injectable } from '@nestjs/common';
import { ClientProjectsPort } from '../../../clients/domain/contracts/client-projects.port';
import { ProjectRepository } from '../../domain/contracts/project.repository';

/** The real answer for the clients page: the names of the projects each client has. */
@Injectable()
export class ProjectClientsUsageAdapter extends ClientProjectsPort {
  constructor(private readonly repo: ProjectRepository) {
    super();
  }

  async projectNamesByClient(clientIds: string[]): Promise<Map<string, string[]>> {
    const byClient = new Map<string, string[]>();
    for (const p of await this.repo.byClients(clientIds)) byClient.set(p.clientId as string, [...(byClient.get(p.clientId as string) ?? []), p.name]);
    return byClient;
  }
}
