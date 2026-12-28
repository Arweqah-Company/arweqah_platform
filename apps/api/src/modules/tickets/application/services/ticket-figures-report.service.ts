import { Injectable } from '@nestjs/common';
import { CorePermission, type TicketFiguresDto, type TicketFiguresReportQuery } from '@arweqah-platform/shared';
import { PdfRenderer } from '../../../../common/application/pdf-renderer';
import { formatRiyadhMoment } from '../../../../common/domain/riyadh-date';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { FIGURES_REPORT_WORDS, type FiguresReportWords } from '../messages/figures-report.messages';
import { figuresSections } from '../transformers/figures-report.transformer';
import { TicketFiguresService } from './ticket-figures.service';

/** Who the report is about: the unit (or all of them), and the person when one is chosen. */
function about(dto: TicketFiguresDto, words: FiguresReportWords, query: TicketFiguresReportQuery): string {
  const desk = dto.desks.find((d) => d.id === query.deskId);
  const unit = desk ? (query.lang === 'ar' ? desk.nameAr : desk.nameEn) : words.allDesks;
  const person = dto.people.find((p) => p.id === query.userId)?.name;
  return [unit, person, words.days(dto.windowDays)].filter(Boolean).join(' — ');
}

/** The figures page as a PDF, for the reach of the export key (FR-302). */
@Injectable()
export class TicketFiguresReportService {
  constructor(
    private readonly figures: TicketFiguresService,
    private readonly pdf: PdfRenderer,
  ) {}

  async pdfOf(ctx: AccessContext, query: TicketFiguresReportQuery): Promise<Buffer> {
    const dto = await this.figures.figuresFor(ctx, query, CorePermission.TicketsFiguresExport);
    const words = FIGURES_REPORT_WORDS[query.lang];
    return this.pdf.render({
      title: words.title,
      subtitle: about(dto, words, query),
      rows: [],
      sections: figuresSections({ dto, words, ar: query.lang === 'ar', person: !!query.userId }),
      footer: words.footer(formatRiyadhMoment(new Date())),
      rtl: query.lang === 'ar',
    });
  }
}
