import type { ChatThreadRowDto, ChatThreadsDto } from '@arweqah-platform/shared';
import { CheckCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/cn';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDate } from '@/shared/lib/format-date';
import { Badge, Button, SearchInput, SegmentedControl } from '@/shared/ui';
import { readAllCall, useChatCall } from '../../chat-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { narrowThreads, type InboxFilter } from './chat-model';

interface Props {
  projectId: string;
  data: ChatThreadsDto | undefined;
  selected: string;
  term: string;
  filter: InboxFilter;
  onTerm: (v: string) => void;
  onFilter: (f: InboxFilter) => void;
  onSelect: (ref: string) => void;
}

function Row({ row, title, active, onSelect }: { row: ChatThreadRowDto; title: string; active: boolean; onSelect: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <li>
      <button type="button" aria-current={active} onClick={onSelect} className={cn('flex w-full flex-col gap-1 border-b border-neutral-100 px-3 py-3 text-start hover:bg-petrol-50', active && 'bg-petrol-50')}>
        <span className="flex items-center justify-between gap-2"><b className="truncate text-sm">{title}</b>{row.lastAt && <span className="shrink-0 text-xs text-muted">{formatDate(row.lastAt)}</span>}</span>
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-xs text-muted">{row.lastBody ? `${row.lastAuthor ? `${row.lastAuthor}: ` : ''}${row.lastBody.replace(/\{\{mention:[^}]+\}\}/g, '@')}` : t('chat.noMessagesYet')}</span>
          <span className="flex shrink-0 gap-1">{row.mentions > 0 && <Badge tone="warning">@{row.mentions}</Badge>}{row.unread > 0 && <Badge tone="info"><span aria-label={t('chat.unreadCount', { n: row.unread })}>{row.unread}</span></Badge>}</span>
        </span>
      </button>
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
export function ChatInbox({ projectId, data, selected, term, filter, onTerm, onFilter, onSelect }: Props) {
  const { t } = useTranslation('projects');
  const projectTitle = t('chat.projectThread');
  const rows = narrowThreads(data?.rows ?? [], term, filter, projectTitle);
  return (
    <aside aria-label={t('chat.inbox')} className="flex min-h-0 flex-col gap-3" data-tour="project-chat-inbox">
      <SearchInput aria-label={t('chat.searchLabel')} placeholder={t('chat.searchPlaceholder')} value={term} onChange={(e) => onTerm(e.target.value)} className="sm:max-w-none" />
      <Chips projectId={projectId} data={data} filter={filter} onFilter={onFilter} />
      <ul className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-neutral-200 bg-white">
        {rows.length === 0 ? <li className="p-4 text-sm text-muted">{term || filter !== 'all' ? t('chat.emptySearch') : t('chat.emptyInbox')}</li> : rows.map((r) => <Row key={r.ref} row={r} title={r.kind === 'project' ? projectTitle : r.title} active={r.ref === selected} onSelect={() => onSelect(r.ref)} />)}
      </ul>
    </aside>
  );
}
