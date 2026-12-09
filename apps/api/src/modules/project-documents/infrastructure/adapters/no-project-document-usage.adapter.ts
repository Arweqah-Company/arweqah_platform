import { Injectable } from '@nestjs/common';
import { ProjectDocumentUsagePort } from '../../domain/contracts/project-document-usage.port';

/** The stand-in until stage lists and project files provide the real port: no document type is used yet. */
@Injectable()
export class NoProjectDocumentUsageAdapter extends ProjectDocumentUsagePort {
  isUsed(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
