import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectOwnerLinkRepository } from '../../domain/contracts/project-owner-link.repository';
import { ProjectOwnerLink, ProjectOwnerShare } from '../../domain/entities/project-owner-link.entities';
import type { OwnerLinkSettingsWrite, OwnerLinkView, OwnerLinkWrite } from '../../domain/types/project-owner-link.types';

const toView = (l: ProjectOwnerLink): OwnerLinkView => ({ projectId: l.projectId, status: l.status === 'disabled' ? 'disabled' : 'active', expiresAt: l.expiresAt, allowRequests: l.allowRequests, notifyEmail: l.notifyEmail, createdBy: l.createdBy, issuedAt: l.issuedAt, tokenCipher: l.tokenCipher });

@Injectable()
export class TypeOrmProjectOwnerLinkRepository extends ProjectOwnerLinkRepository {
  constructor(
    @InjectRepository(ProjectOwnerLink) private readonly repo: Repository<ProjectOwnerLink>,
    @InjectRepository(ProjectOwnerShare) private readonly shares: Repository<ProjectOwnerShare>,
  ) {
    super();
  }

  async find(projectId: string): Promise<OwnerLinkView | null> {
    const found = await this.repo.findOneBy({ projectId });
    return found ? toView(found) : null;
  }

  async upsert(projectId: string, data: OwnerLinkWrite, tx: TransactionContext): Promise<void> {
    const links = managerOf(tx, this.repo.manager).getRepository(ProjectOwnerLink);
    const current = await links.findOneBy({ projectId });
    await links.save({ ...(current ?? {}), projectId, ...data, status: 'active', issuedAt: new Date(), disabledBy: null, disabledAt: null });
  }

  async disable(projectId: string, actorId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(ProjectOwnerLink, { projectId }, { status: 'disabled', disabledBy: actorId, disabledAt: new Date() });
  }

  async updateSettings(projectId: string, data: OwnerLinkSettingsWrite, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).update(ProjectOwnerLink, { projectId }, data);
  }

  async sharedSections(projectId: string): Promise<string[]> {
    return (await this.shares.find({ where: { projectId } })).map((s) => s.section);
  }

  async replaceShares(projectId: string, sections: string[], actorId: string, tx: TransactionContext): Promise<void> {
    const manager = managerOf(tx, this.repo.manager);
    await manager.delete(ProjectOwnerShare, { projectId });
    if (sections.length > 0) await manager.getRepository(ProjectOwnerShare).insert(sections.map((section) => ({ projectId, section, sharedBy: actorId })));
  }
}
