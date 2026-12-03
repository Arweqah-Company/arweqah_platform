import { Injectable } from '@nestjs/common';
import { ProjectDocumentsService } from '../../../project-documents/application/services/project-documents.service';
import { StageListDocumentsPort } from '../../domain/contracts/stage-list-documents.port';

/** Serves the document names from the project documents module's exported service. */
@Injectable()
export class ProjectDocumentsNamesAdapter extends StageListDocumentsPort {
  constructor(private readonly documents: ProjectDocumentsService) {
    super();
  }

  async namesByCode(codes: string[]): Promise<Map<string, string>> {
    if (codes.length === 0) return new Map();
    const wanted = new Set(codes);
    return new Map((await this.documents.list()).filter((d) => wanted.has(d.code)).map((d) => [d.code, d.name]));
  }
}
