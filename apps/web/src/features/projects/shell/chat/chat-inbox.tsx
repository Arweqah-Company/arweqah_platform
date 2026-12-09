import { projectRequestCode, type ChatThreadRowDto, type ChatThreadsDto } from '@arweqah-platform/shared';
import { CheckCheck, ExternalLink } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/cn';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDate } from '@/shared/lib/format-date';
import { Badge, Button, SearchInput, SegmentedControl } from '@/shared/ui';
import { readAllCall, useChatCall } from '../../chat-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { narrowThreads, viewPath, type InboxFilter, type SourceFilter } from './chat-model';

interface Props {
  projectId: string;
  data: ChatThreadsDto | undefined;
  selected: string;
  term: string;
  filter: InboxFilter;
  source: SourceFilter;
  onSource: (s: SourceFilter) => void;
  onTerm: (v: string) => void;
  onFilter: (f: InboxFilter) => void;
  onSelect: (ref: string) => void;
}

interface RowProps {
  projectId: string;
  row: ChatThreadRowDto;
  title: string;
  active: boolean;
  onSelect: () => void;
}

/** Where a line comes from: «Project», «Record: risk» or «Request ط-001». */
function sourceLabel(row: ChatThreadRowDto, t: (k: string, o?: Record<string, unknown>) => string): string {
  if (row.kind === 'project') return t('chat.source.project');
  if (row.kind === 'request') return t('chat.source.request', { number: projectRequestCode(row.seq ?? 0) });
  return t('chat.source.record', { type: t(`records.type.${row.recordType ?? 'risk'}`) });
}

function Row(props: RowProps) {
  const { projectId, row, title, active, onSelect } = props;
  const { t } = useTranslation('projects');
  const to = viewPath(projectId, row);
  return (
    <li className={cn('flex items-stretch border-b border-neutral-100 hover:bg-petrol-50', active && 'bg-petrol-50')}>
      <button type="button" aria-current={active} onClick={onSelect} className="flex min-w-0 flex-1 flex-col gap-1 px-3 py-3 text-start">
        <span className="flex items-center justify-between gap-2"><b className="truncate text-sm">{title}</b>{row.lastAt && <span className="shrink-0 text-xs text-muted">{formatDate(row.lastAt)}</span>}</span>
        <span><Badge tone="neutral">{sourceLabel(row, t as never)}</Badge></span>
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-xs text-muted">{row.lastBody ? `${row.lastAuthor ? `${row.lastAuthor}: ` : ''}${row.lastBody.replace(/\{\{mention:[^}]+\}\}/g, '@')}` : t('chat.noMessagesYet')}</span>
          <span className="flex shrink-0 gap-1">{row.mentions > 0 && <Badge tone="warning">@{row.mentions}</Badge>}{row.unread > 0 && <Badge tone="info"><span aria-label={t('chat.unreadCount', { n: row.unread })}>{row.unread}</span></Badge>}</span>
        </span>
      </button>
      {to && <Link to={to} className="flex shrink-0 items-center gap-1 px-3 text-sm font-medium text-link" aria-label={t('chat.viewIn', { title })}><ExternalLink className="size-4" aria-hidden />{t('chat.view')}</Link>}
    </li>
  );
}

/** The chips (all, unread, mentions of me) and «mark all read». */
function Chips({ projectId, data, filter, onFilter }: Pick<Props, 'projectId' | 'data' | 'filter' | 'onFilter'>) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const call = useChatCall(projectId);
  const markAll = async () => {
    try {
      await call.mutateAsync(readAllCall);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <SegmentedControl label={t('chat.filter')} value={filter} onChange={onFilter} choices={[{ id: 'all', label: t('chat.filters.all') }, { id: 'unread', label: `${t('chat.filters.unread')}${data?.unreadTotal ? ` (${data.unreadTotal})` : ''}` }, { id: 'mentions', label: t('chat.filters.mentions') }]} />
      {can(PROJECT_KEYS.chatMarkRead) && <Button variant="secondary" size="sm" disabled={call.isPending || !data?.unreadTotal} onClick={markAll}><CheckCheck className="size-4" aria-hidden />{t('chat.markAllRead')}</Button>}
    </div>
  );
}

/** The right side of the inbox: search, the chips, the project's conversation and one line per item of the records tab. */
export function ChatInbox({ projectId, data, selected, term, filter, source, onSource, onTerm, onFilter, onSelect }: Props) {
  const { t } = useTranslation('projects');
  const projectTitle = t('chat.projectThread');
  const rows = narrowThreads(data?.rows ?? [], { term, filter, projectTitle, source });
  return (
    <aside aria-label={t('chat.inbox')} className="flex min-h-0 flex-col gap-3" data-tour="project-chat-inbox">
      <SearchInput aria-label={t('chat.searchLabel')} placeholder={t('chat.searchPlaceholder')} value={term} onChange={(e) => onTerm(e.target.value)} className="sm:max-w-none" />
      <SegmentedControl label={t('chat.sourceFilter')} value={source} onChange={onSource} choices={[{ id: 'all', label: t('chat.sources.all') }, { id: 'project', label: t('chat.sources.project') }, { id: 'record', label: t('chat.sources.record') }, { id: 'request', label: t('chat.sources.request') }]} />
      <Chips projectId={projectId} data={data} filter={filter} onFilter={onFilter} />
      <ul className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-neutral-200 bg-white">
        {rows.length === 0 ? <li className="p-4 text-sm text-muted">{term || filter !== 'all' || source !== 'all' ? t('chat.emptySearch') : t('chat.emptyInbox')}</li> : rows.map((r) => <Row key={r.ref} projectId={projectId} row={r} title={r.kind === 'project' ? projectTitle : r.title} active={r.ref === selected} onSelect={() => onSelect(r.ref)} />)}
      </ul>
    </aside>
  );
}
