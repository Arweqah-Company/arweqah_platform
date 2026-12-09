import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectOwnerInvitationRepository } from '../../domain/contracts/project-owner-invitation.repository';
import { ProjectOwnerInvitation } from '../../domain/entities/project-owner-link.entities';
import type { OwnerInvitationView, OwnerInvitationWrite } from '../../domain/types/project-owner-link.types';

const toView = (r: ProjectOwnerInvitation): OwnerInvitationView => ({ id: r.id, projectId: r.projectId, subject: r.subject, body: r.body, separatePassword: r.separatePassword, recipients: r.recipients, status: r.status, sentBy: r.sentBy ?? '', createdAt: r.createdAt });

@Injectable()
export class TypeOrmProjectOwnerInvitationRepository extends ProjectOwnerInvitationRepository {
  constructor(@InjectRepository(ProjectOwnerInvitation) private readonly repo: Repository<ProjectOwnerInvitation>) {
    super();
  }

  async add(data: OwnerInvitationWrite, tx: TransactionContext): Promise<string> {
    const saved = await managerOf(tx, this.repo.manager).save(ProjectOwnerInvitation, managerOf(tx, this.repo.manager).create(ProjectOwnerInvitation, data));
    return saved.id;
  }

  async list(projectId: string): Promise<OwnerInvitationView[]> {
    return (await this.repo.find({ where: { projectId }, order: { createdAt: 'DESC' } })).map(toView);
  }
}
