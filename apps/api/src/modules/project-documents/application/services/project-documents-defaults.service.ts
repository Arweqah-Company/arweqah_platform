import { Injectable, Logger } from '@nestjs/common';
import { ProjectDocumentRepository } from '../../domain/contracts/project-document.repository';
import { PROJECT_DOCUMENT_SEED } from '../../../../database/seeds/data/project-documents.data';
import { TransactionRunner } from '../../../../common/application/transaction-runner';

/** Fills the catalog with the owner's 54 document types the first time (idempotent: nothing happens once the catalog has rows). */
@Injectable()
export class ProjectDocumentsDefaultsService {
  private readonly logger = new Logger('Seed');

  constructor(private readonly repo: ProjectDocumentRepository, private readonly tx: TransactionRunner) {}

  async ensure(): Promise<void> {
    if ((await this.repo.count()) > 0) return;
    await this.tx.run(async (tx) => {
      for (const d of PROJECT_DOCUMENT_SEED) await this.repo.insert({ mainSection: d.mainSection, name: d.name, description: d.description, required: d.required }, tx);
    });
    this.logger.log(`Project document types created: ${PROJECT_DOCUMENT_SEED.length}`);
  }
}
