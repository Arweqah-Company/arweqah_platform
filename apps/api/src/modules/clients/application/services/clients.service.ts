import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { ClientDto, UpsertClientInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { ClientProjectsPort } from '../../domain/contracts/client-projects.port';
import { ClientRepository } from '../../domain/contracts/client.repository';
import { ClientInUseError, ClientNameTakenError } from '../../domain/errors/client.errors';
import { CLIENT_AUDIT } from '../messages/client.messages';
import { toClientDto } from '../transformers/client.transformer';

@Injectable()
export class ClientsService {
  constructor(
    private readonly repo: ClientRepository,
    private readonly projects: ClientProjectsPort,
    private readonly tx: TransactionRunner,
    private readonly events: EventEmitter2,
  ) {}

  async list(): Promise<ClientDto[]> {
    const clients = await this.repo.list();
    const names = await this.projects.projectNamesByClient(clients.map((c) => c.id));
    return clients.map((c) => toClientDto(c, names.get(c.id) ?? []));
  }

  /** Id and name of every client, for the lists that choose one (the project form). */
  async options(): Promise<{ id: string; name: string }[]> {
    return (await this.repo.list()).map((c) => ({ id: c.id, name: c.name }));
  }

  /** The name and e-mail of a client, for the documents a project sends it; null when the client is unknown. */
  async contactOf(id: string): Promise<{ name: string; email: string | null } | null> {
    const client = await this.repo.find(id);
    return client ? { name: client.name, email: client.email } : null;
  }

  async create(input: UpsertClientInput, actorId: string): Promise<ClientDto> {
    if (await this.repo.nameTaken(input.name)) throw new ClientNameTakenError();
    const id = await this.tx.run((tx) => this.repo.insert(input, tx));
    this.audit(actorId, CLIENT_AUDIT.created, id, { name: input.name });
    return this.get(id);
  }

  async update(id: string, input: UpsertClientInput, actorId: string): Promise<ClientDto> {
    await this.require(id);
    if (await this.repo.nameTaken(input.name, id)) throw new ClientNameTakenError();
    await this.tx.run((tx) => this.repo.update(id, input, tx));
    this.audit(actorId, CLIENT_AUDIT.updated, id, { name: input.name });
    return this.get(id);
  }

  /** A client that has projects is not deleted: its projects are moved to another client first. */
  async remove(id: string, actorId: string): Promise<void> {
    await this.require(id);
    const names = await this.projects.projectNamesByClient([id]);
    if ((names.get(id) ?? []).length > 0) throw new ClientInUseError();
    await this.tx.run((tx) => this.repo.softDelete(id, tx));
    this.audit(actorId, CLIENT_AUDIT.deleted, id, {});
  }

  private async get(id: string): Promise<ClientDto> {
    const client = await this.require(id);
    const names = await this.projects.projectNamesByClient([id]);
    return toClientDto(client, names.get(id) ?? []);
  }

  private async require(id: string) {
    const client = await this.repo.find(id);
    if (!client) throw new NotFoundError('Client', id);
    return client;
  }

  private audit(actorId: string, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'client', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
