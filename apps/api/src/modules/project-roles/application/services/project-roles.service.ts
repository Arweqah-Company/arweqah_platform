import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { ProjectRoleDto } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { ProjectRoleUsagePort } from '../../domain/contracts/project-role-usage.port';
import { ProjectRoleRepository } from '../../domain/contracts/project-role.repository';
import { ProjectRoleInUseError, ProjectRoleNameTakenError, ProjectRoleSystemError } from '../../domain/errors/project-role.errors';
import type { ProjectRoleView } from '../../domain/types/project-role.types';
import { PROJECT_ROLE_AUDIT } from '../messages/project-role.messages';
import { toProjectRoleDto } from '../transformers/project-role.transformer';

/** No team key exists in phase 1: the keys are generated from the sections of a project (phase 2). */
const KEY_TOTAL = 0;

@Injectable()
export class ProjectRolesService {
  constructor(
    private readonly repo: ProjectRoleRepository,
    private readonly usage: ProjectRoleUsagePort,
    private readonly tx: TransactionRunner,
    private readonly events: EventEmitter2,
  ) {}

  async list(): Promise<ProjectRoleDto[]> {
    return Promise.all((await this.repo.list()).map((r) => this.toDto(r)));
  }

  async create(name: string, actorId: string): Promise<ProjectRoleDto> {
    if (await this.repo.nameTaken(name)) throw new ProjectRoleNameTakenError();
    const id = await this.tx.run((tx) => this.repo.insert(name, false, tx));
    this.audit(actorId, PROJECT_ROLE_AUDIT.created, id, { name });
    return this.toDto(await this.get(id));
  }

  async rename(id: string, name: string, actorId: string): Promise<ProjectRoleDto> {
    const current = await this.get(id);
    if (await this.repo.nameTaken(name, id)) throw new ProjectRoleNameTakenError();
    await this.tx.run((tx) => this.repo.rename(id, name, tx));
    this.audit(actorId, PROJECT_ROLE_AUDIT.renamed, id, { from: current.name, name });
    return this.toDto(await this.get(id));
  }

  async remove(id: string, actorId: string): Promise<void> {
    const current = await this.get(id);
    if (current.isSystem) throw new ProjectRoleSystemError();
    if ((await this.usage.memberCount(id)) > 0) throw new ProjectRoleInUseError();
    await this.tx.run((tx) => this.repo.softDelete(id, tx));
    this.audit(actorId, PROJECT_ROLE_AUDIT.deleted, id, { name: current.name });
  }

  private async toDto(role: ProjectRoleView): Promise<ProjectRoleDto> {
    return toProjectRoleDto(role, await this.usage.memberCount(role.id), KEY_TOTAL);
  }

  private async get(id: string): Promise<ProjectRoleView> {
    const found = await this.repo.find(id);
    if (!found) throw new NotFoundError('ProjectRole', id);
    return found;
  }

  private audit(actorId: string | null, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'project_role', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
