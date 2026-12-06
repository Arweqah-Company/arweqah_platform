import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectChangeEmailRepository } from '../../domain/contracts/project-change-email.repository';
import { ProjectChangeEmail, ProjectChangeRequest } from '../../domain/entities/project-change-request.entities';
import type { ChangeEmailView, ChangeEmailWrite } from '../../domain/types/project-change-email.types';

const toView = (e: ProjectChangeEmail): ChangeEmailView => ({ id: e.id, changeId: e.changeId, to: e.toEmails, failed: e.failedEmails, subject: e.subject, body: e.body, attachPdf: e.attachPdf, status: e.status as ChangeEmailView['status'], error: e.error, sentBy: e.sentBy, sentAt: e.createdAt });

@Injectable()
export class TypeOrmProjectChangeEmailRepository extends ProjectChangeEmailRepository {
  constructor(
    @InjectRepository(ProjectChangeEmail) private readonly repo: Repository<ProjectChangeEmail>,
    @InjectRepository(ProjectChangeRequest) private readonly changes: Repository<ProjectChangeRequest>,
  ) {
    super();
  }

  async listOfProject(projectId: string): Promise<ChangeEmailView[]> {
    const ids = (await this.changes.find({ where: { projectId }, select: { id: true } })).map((c) => c.id);
    if (ids.length === 0) return [];
    return (await this.repo.find({ where: { changeId: In(ids) }, order: { createdAt: 'DESC' } })).map(toView);
  }

  async listOfChange(changeId: string): Promise<ChangeEmailView[]> {
    return (await this.repo.find({ where: { changeId }, order: { createdAt: 'DESC' } })).map(toView);
  }

  async find(changeId: string, id: string): Promise<ChangeEmailView | null> {
    const found = await this.repo.findOneBy({ id, changeId });
    return found ? toView(found) : null;
  }

  async insert(data: ChangeEmailWrite, tx?: TransactionContext): Promise<string> {
    const manager = tx ? managerOf(tx, this.repo.manager) : this.repo.manager;
    const { to, failed, sentBy, ...rest } = data;
    return (await manager.getRepository(ProjectChangeEmail).save({ ...rest, toEmails: to, failedEmails: failed, sentBy })).id;
  }

  async settle(id: string, result: { failed: string[]; status: ChangeEmailView['status']; error: string | null }): Promise<void> {
    await this.repo.update({ id }, { failedEmails: result.failed, status: result.status, error: result.error });
  }
}
