import { formatDateTime } from '@/shared/lib/format-date';
import { CorePermission, isReactableEvent, type ReactionKey, type TicketEventDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/cn';
import { errorMessage } from '@/shared/lib/error-message';
import { Avatar, ConfirmDialog, MentionedText, ReactionBar } from '@/shared/ui';
import { useDeleteReply, useReactToReply, useUnreactToReply } from '../api';
import { TicketFiles } from './ticket-files';
import { ReplyEditor } from './ticket-reply-editor';

interface EntryProps {
  ticketId: string;
  event: TicketEventDto;
  /** Show «Reply» on this entry (it is a reply, the ticket takes replies and the person holds the key). */
  canAnswer: boolean;
  onAnswer?: () => void;
  nested?: boolean;
}

/** The chips of reactions and their picker; a refusal shows as a message. */
function Reactions({ ticketId, event }: { ticketId: string; event: TicketEventDto }) {
  const { t: tc } = useTranslation();
  const react = useReactToReply(ticketId);
  const unreact = useUnreactToReply(ticketId);
  const fail = (error: unknown) => toast.error(errorMessage(tc, error));
  return <ReactionBar reactions={event.reactions} permission={CorePermission.TicketsReplyReact} onReact={(reaction: ReactionKey) => react.mutate({ eventId: event.id, reaction }, { onError: fail })} onRemove={() => unreact.mutate(event.id, { onError: fail })} />;
}

const LINK = 'rounded-md px-1 py-0.5 text-xs font-bold text-muted hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2';

/** Under the bubble, like a social post: the reactions, then «Reply», «Edit» and «Delete» for whoever may. */
function ActionRow({ ticketId, event, canAnswer, onAnswer, onEdit, onDelete }: EntryProps & { onEdit: () => void; onDelete: () => void }) {
  const { t } = useTranslation('tickets');
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 px-2">
      {isReactableEvent(event) && <Reactions ticketId={ticketId} event={event} />}
      {canAnswer && onAnswer && <button type="button" className={LINK} aria-label={t('reply.answer')} onClick={onAnswer}>{t('reply.answerShort')}</button>}
      {event.mayEdit && <button type="button" className={LINK} aria-label={t('reply.edit')} onClick={onEdit}>{t('reply.editShort')}</button>}
      {event.mayDelete && <button type="button" className={cn(LINK, 'hover:text-danger-text')} onClick={onDelete}>{t('reply.delete')}</button>}
    </div>
  );
}

/** Who, what and when of an entry, with the «edited» mark. */
function BubbleHeader({ event }: { event: TicketEventDto }) {
  const { t } = useTranslation('tickets');
  const kind = [t(`events.${event.type}`), event.replyTo && t('reply.inReplyTo', { name: event.replyTo.name })].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-muted">
      <span className="font-bold text-fg">{event.actor?.name ?? t('timeline.system')} <span className="font-normal text-muted">· {kind}</span></span>
      <span>{event.isEdited && !event.isDeleted && `${t('reply.edited')} · `}<time dateTime={event.createdAt}>{formatDateTime(event.createdAt)}</time></span>
    </div>
  );
}

/** The text of an entry (or the box that edits it) and its files; a deleted reply says so and shows nothing else. */
function BubbleBody({ ticketId, event, editing, onDone }: { ticketId: string; event: TicketEventDto; editing: boolean; onDone: () => void }) {
  const { t } = useTranslation('tickets');
  if (event.isDeleted) return <p className="mt-1 text-sm italic text-muted">{t('reply.deleted')}</p>;
  return (
    <>
      {editing ? <ReplyEditor ticketId={ticketId} event={event} onDone={onDone} /> : event.body && <div className="mt-1"><MentionedText body={event.body} people={event.mentions} /></div>}
      <TicketFiles ticketId={ticketId} event={event} />
    </>
  );
}

/** The bubble: header, then body. */
function Bubble(props: { ticketId: string; event: TicketEventDto; editing: boolean; onDone: () => void }) {
  return (
    <div className="rounded-2xl rounded-ss-sm border border-neutral-200 bg-white px-4 py-3 shadow-sm shadow-ink/5">
      <BubbleHeader event={props.event} />
      <BubbleBody {...props} />
    </div>
  );
}

/** One entry of the conversation, laid out like a comment on a social post: the author's picture beside a bubble, and under it the reactions and the buttons. */
export function Entry(props: EntryProps) {
  const { ticketId, event, nested } = props;
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteReply(ticketId);
  const confirmDelete = () => remove.mutate(event.id, { onSuccess: () => { setConfirming(false); toast.success(t('reply.deletedDone')); }, onError: (error) => toast.error(errorMessage(tc, error)) });
  return (
    <div id={`event-${event.id}`} className="flex gap-3">
      <Avatar name={event.actor?.name ?? t('timeline.system')} src={event.actorPhotoUrl} size={nested ? 'sm' : 'md'} />
      <div className="min-w-0 flex-1">
        <Bubble ticketId={ticketId} event={event} editing={editing} onDone={() => setEditing(false)} />
        {!event.isDeleted && <ActionRow {...props} onEdit={() => setEditing(true)} onDelete={() => setConfirming(true)} />}
      </div>
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} tone="danger" title={t('reply.deleteTitle')} description={t('reply.deleteText')} confirmLabel={t('reply.delete')} busy={remove.isPending} onConfirm={confirmDelete} />
    </div>
  );
}
