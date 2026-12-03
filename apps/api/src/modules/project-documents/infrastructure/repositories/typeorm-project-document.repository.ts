import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectDocumentRepository } from '../../domain/contracts/project-document.repository';
import { ProjectDocumentType } from '../../domain/entities/project-document-type.entity';
import type { ProjectDocumentView, ProjectDocumentWrite } from '../../domain/types/project-document.types';

const toView = (d: ProjectDocumentType): ProjectDocumentView => ({ id: d.id, mainSection: d.mainSection, seq: d.seq, name: d.name, description: d.description, required: d.required });

@Injectable()
export class TypeOrmProjectDocumentRepository extends ProjectDocumentRepository {
  constructor(@InjectRepository(ProjectDocumentType) private readonly repo: Repository<ProjectDocumentType>) {
    super();
  }

  async list(): Promise<ProjectDocumentView[]> {
    return (await this.repo.find({ order: { mainSection: 'ASC', seq: 'ASC' } })).map(toView);
  }

  async find(id: string): Promise<ProjectDocumentView | null> {
    const found = await this.repo.findOneBy({ id });
    return found ? toView(found) : null;
  }

  async nameTaken(mainSection: number, name: string, exceptId?: string): Promise<boolean> {
    const query = this.repo.createQueryBuilder('d').where('d.main_section = :mainSection AND lower(btrim(d.name)) = lower(btrim(:name))', { mainSection, name });
    if (exceptId) query.andWhere('d.id <> :exceptId', { exceptId });
    return (await query.getCount()) > 0;
  }

  /** One statement takes the next number of the section (deleted rows keep theirs, so a code is never reused); a clash of two parallel inserts fails on the unique code and is retried by the caller's transaction. */
  async insert(data: ProjectDocumentWrite, tx: TransactionContext): Promise<string> {
    const rows: { id: string }[] = await managerOf(tx, this.repo.manager).query(
      `INSERT INTO project_document_types (main_section, seq, name, description, required)
       SELECT $1, COALESCE(MAX(seq), 0) + 1, $2, $3, $4 FROM project_document_types WHERE main_section = $1
       RETURNING id`,
      [data.mainSection, data.name, data.description, data.required],
    );
    return (rows[0] as { id: string }).id;
  }

  async update(id: string, data: Omit<ProjectDocumentWrite, 'mainSection'>, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectDocumentType).update({ id }, { name: data.name, description: data.description, required: data.required });
  }

  async softDelete(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.repo.manager).getRepository(ProjectDocumentType).softDelete({ id });
  }

  count(): Promise<number> {
    return this.repo.count();
  }
}
