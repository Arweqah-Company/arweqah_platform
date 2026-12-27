import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import { EMPTY_CAREER_CONTENT, type CareerContent, type CareerContentImportResultDto, type ImportCareerContentInput } from '@arweqah-platform/shared';
import { CareerContentRepository } from '../../domain/contracts/career-content.repository';
import { CareerContentStaleError } from '../../domain/errors/career-profile.errors';
import { mergeImport } from '../../domain/rules/content-import.rules';
import { CareerContentService } from './career-content.service';

/** One title of the content file (FR-290): a dry run says what would happen; a real run saves a new version of the title's content. */
@Injectable()
export class ContentImportService {
  constructor(
    private readonly content: CareerContentRepository,
    private readonly saves: CareerContentService,
  ) {}

  async import({ titleCode, content, dryRun, expectedVersion }: ImportCareerContentInput, actorId: string): Promise<CareerContentImportResultDto> {
    const code = titleCode.toUpperCase();
    const title = (await this.content.findByCodes([code])).get(code);
    if (!title) return { dryRun, status: 'rejected', reason: 'title_not_found' };
    const current = title.content ?? EMPTY_CAREER_CONTENT;
    const next = mergeImport(current, content);
    const answer = { dryRun, reason: null, version: title.version };
    if (isDeepStrictEqual(next, current)) return { ...answer, status: 'unchanged' };
    if (dryRun) return { ...answer, status: 'updated' };
    return (await this.save(title.titleId, next, expectedVersion!, actorId)) ? { ...answer, status: 'updated' } : { ...answer, status: 'rejected', reason: 'content_changed' };
  }

  /** False when the title was saved since the version the person previewed. */
  private async save(titleId: string, content: CareerContent, expectedVersion: number, actorId: string): Promise<boolean> {
    try {
      await this.saves.save(titleId, { content, expectedVersion }, actorId);
      return true;
    } catch (error) {
      if (!(error instanceof CareerContentStaleError)) throw error;
      return false;
    }
  }
}
