import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import { EMPTY_CAREER_CONTENT, type CareerContentImportResultDto, type ImportCareerContentInput } from '@arweqah-platform/shared';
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

  async import({ titleCode, content, dryRun }: ImportCareerContentInput, actorId: string): Promise<CareerContentImportResultDto> {
    const code = titleCode.toUpperCase();
    const title = (await this.content.findByCodes([code])).get(code);
    if (!title) return { dryRun, status: 'rejected', reason: 'title_not_found' };
    const current = title.content ?? EMPTY_CAREER_CONTENT;
    const next = mergeImport(current, content);
    if (isDeepStrictEqual(next, current)) return { dryRun, status: 'unchanged', reason: null };
    if (!dryRun) {
      try {
        await this.saves.save(title.titleId, { content: next, expectedVersion: title.version }, actorId);
      } catch (error) {
        if (!(error instanceof CareerContentStaleError)) throw error;
        return { dryRun, status: 'rejected', reason: 'content_changed' };
      }
    }
    return { dryRun, status: 'updated', reason: null };
  }
}
