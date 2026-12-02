import { CorePermission, isReactableEvent, type ReactionKey, type TicketEventDto } from '@arweqah-platform/shared';
import { MessageSquareReply, PenLine } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { CommentPost, ConfirmDialog, MentionedText, ReactionBar, RowAction } from '@/shared/ui';
import { useDeleteReply, useReactToReply, useUnreactToReply } from '../api';
import { TicketFiles } from './ticket-files';
import { ReplyEditor } from './ticket-reply-editor';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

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

/** Under the bubble, like a social post: the reactions, then «Reply», «Edit» and «Delete» (red) as icons for whoever may. */
function ActionRow({ ticketId, event, canAnswer, onAnswer, onEdit, onDelete }: EntryProps & { onEdit: () => void; onDelete: () => void }) {
  const { t } = useTranslation('tickets');
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
      {isReactableEvent(event) && <Reactions ticketId={ticketId} event={event} />}
      {canAnswer && onAnswer && <RowAction label={t('reply.answer')} icon={MessageSquareReply} onClick={onAnswer} />}
      {event.mayEdit && <RowAction label={t('reply.edit')} icon={PenLine} onClick={onEdit} />}
      {event.mayDelete && <RowAction label={t('reply.delete')} icon={TrashBin} onClick={onDelete} danger />}
    </div>
  );
}

/** The text of an entry (or the box that edits it) and its files. */
function EntryBody({ ticketId, event, editing, onDone }: { ticketId: string; event: TicketEventDto; editing: boolean; onDone: () => void }) {
  return (
    <>
      {editing ? <ReplyEditor ticketId={ticketId} event={event} onDone={onDone} /> : event.body && <div className="mt-1"><MentionedText body={event.body} people={event.mentions} /></div>}
      <TicketFiles ticketId={ticketId} event={event} />
    </>
  );
}

/** One entry of the conversation, laid out like a comment on a social post (the shared `CommentPost`). */
export function Entry(props: EntryProps) {
  const { ticketId, event, nested } = props;
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteReply(ticketId);
  const confirmDelete = () => remove.mutate(event.id, { onSuccess: () => { setConfirming(false); toast.success(t('reply.deletedDone')); }, onError: (error) => toast.error(errorMessage(tc, error)) });
  const meta = [t(`events.${event.type}`), event.replyTo && t('reply.inReplyTo', { name: event.replyTo.name })].filter(Boolean).join(' · ');
  return (
    <>
      <CommentPost id={`event-${event.id}`} name={event.actor?.name ?? t('timeline.system')} photoUrl={event.actorPhotoUrl} nested={nested} meta={meta} at={event.createdAt} edited={event.isEdited && t('reply.edited')} deletedText={event.isDeleted && t('reply.deleted')} footer={!event.isDeleted && <ActionRow {...props} onEdit={() => setEditing(true)} onDelete={() => setConfirming(true)} />}>
        <EntryBody ticketId={ticketId} event={event} editing={editing} onDone={() => setEditing(false)} />
      </CommentPost>
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} tone="danger" title={t('reply.deleteTitle')} description={t('reply.deleteText')} confirmLabel={t('reply.delete')} busy={remove.isPending} onConfirm={confirmDelete} />
    </>
  );
}
