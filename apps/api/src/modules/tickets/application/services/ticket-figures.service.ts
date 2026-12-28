import { Injectable } from '@nestjs/common';
import { CorePermission, FIGURES_WINDOW_DAYS, riyadhToday, type FiguresDeskRef, type TicketFiguresBlockDto, type TicketFiguresDto, type TicketFiguresQuery } from '@arweqah-platform/shared';
import { Clock } from '../../../../common/application/clock';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { OrgDirectoryService } from '../../../org/application/services/org-directory.service';
import { TicketDirectory } from '../../domain/contracts/ticket-directory.port';
import { TicketFiguresRepository } from '../../domain/contracts/ticket-figures.repository';
import { DeskNotFoundError } from '../../domain/errors/ticket.errors';
import { groupRatings, totalRatings } from '../../domain/rules/rating-figures.rules';
import type { FiguresFilter, TicketRow } from '../../domain/types/ticket.types';
import { departmentsFor } from '../policies/department-scope';
import { TicketTransformer } from '../transformers/ticket.transformer';

const DAY_MS = 86_400_000;

type NodeNames = Awaited<ReturnType<OrgDirectoryService['describeNodes']>>;

/**
 * The figures page: the last 30 days, of one department or added up over every department the person may see (a desk
 * manager: theirs; a platform manager: all of the organization structure). Counts include personal tickets; lists never do (the manager does not see those).
 */
@Injectable()
export class TicketFiguresService {
  constructor(
    private readonly figures: TicketFiguresRepository,
    private readonly directory: TicketDirectory,
    private readonly org: OrgDirectoryService,
    private readonly transformer: TicketTransformer,
    private readonly clock: Clock,
  ) {}

  /** The page (`key` = view) and the downloaded report (`key` = export): a desk outside the reach of the key is not found. */
  async figuresFor(ctx: AccessContext, query: TicketFiguresQuery, key: string = CorePermission.TicketsFiguresView): Promise<TicketFiguresDto> {
    const departments = await departmentsFor(ctx, key, this.directory);
    const wanted = query.deskId ? departments.filter((d) => d.orgNodeId === query.deskId) : departments;
    if (query.deskId && !wanted.length) throw new DeskNotFoundError();
    // Every department of the organization structure the person may see, set up for tickets or not (an unset one counts zero).
    const names = await this.org.describeNodes(departments.map((d) => d.orgNodeId));
    const filter = { deskIds: wanted.map((d) => d.orgNodeId), userId: query.userId ?? null };
    const [figures, people] = await Promise.all([this.block(filter, names), this.figures.assignees(filter.deskIds)]);
    const desks = departments.map((d) => ({ id: d.orgNodeId, parentId: d.parentId, nameAr: names.get(d.orgNodeId)?.nameAr ?? '', nameEn: names.get(d.orgNodeId)?.nameEn ?? '' }));
    return { windowDays: FIGURES_WINDOW_DAYS, desks: desks.sort((a, b) => a.nameAr.localeCompare(b.nameAr, 'ar')), scope: query.deskId ? 'desk' : 'all', people, figures: query.deskId ? { ...figures, ratingsByDesk: [] } : figures };
  }

  private async block(filter: FiguresFilter, names: NodeNames): Promise<TicketFiguresBlockDto> {
    const now = this.clock.now();
    const since = new Date(now.getTime() - FIGURES_WINDOW_DAYS * DAY_MS);
    const [rows, attention, ratings, taskMinutes, mine] = await Promise.all([
      this.figures.deskFigures(filter, since),
      this.figures.needsAttention(filter, riyadhToday(now), now),
      this.figures.ratings(filter, since),
      this.figures.taskMinutes(filter, riyadhToday(since)),
      this.figures.personTickets(filter, since),
    ]);
    const ref = (id: string): FiguresDeskRef => ({ deskId: id, deskNameAr: names.get(id)?.nameAr ?? '', deskNameEn: names.get(id)?.nameEn ?? '' });
    const item = (r: TicketRow) => this.transformer.toListItem(r, names.get(r.deskId), now);
    return {
      ...rows,
      byType: rows.byType.map((r) => ({ ...r, ...ref(r.deskId) })),
      byAssignee: rows.byAssignee.map((r) => ({ ...r, ...ref(r.deskId) })),
      needsAttention: attention.map(item),
      personTickets: mine.map(item),
      taskMinutes,
      ratings: totalRatings(ratings),
      ratingsByAssignee: groupRatings(ratings, (r) => r.userId ?? '').map((g) => ({ userId: g.row.userId, name: g.row.name, ...g.ratings })),
      ratingsByDesk: groupRatings(ratings, (r) => r.deskId).map((g) => ({ ...ref(g.row.deskId), ...g.ratings })),
    };
  }
}
