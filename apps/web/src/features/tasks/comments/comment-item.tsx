import type { TaskCommentDto, TaskConversationDto } from '@arweqah-platform/shared';
import { MessageSquareReply, PenLine } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { CommentPost, ConfirmDialog, FileChip, MentionedText, RowAction } from '@/shared/ui';
import { CommentComposer } from './comment-composer';
import { CommentReactions } from './comment-reactions';
import { commentFileUrl, useDeleteComment } from './comments.api';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

interface Props {
  taskId: string;
  conversation: TaskConversationDto;
  comment: TaskCommentDto;
  /** The comment being answered (the box opens under it), and the one being edited. */
  replying: boolean;
  onReply: () => void;
  onDone: () => void;
}

function Files({ taskId, comment }: { taskId: string; comment: TaskCommentDto }) {
  if (comment.files.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {comment.files.map((f) => (
        <li key={f.id}><FileChip file={{ name: f.name, contentType: f.contentType, previewPath: `/tasks/${taskId}/comments/${comment.id}/files/${f.id}/preview`, downloadUrl: commentFileUrl(taskId, comment.id, f.id) }} /></li>
      ))}
    </ul>
  );
}

function Actions({ comment, conversation, onReply, onEdit, onDelete }: { comment: TaskCommentDto; conversation: TaskConversationDto; onReply: () => void; onEdit: () => void; onDelete: () => void }) {
  const { t } = useTranslation('tasks');
  return (
    <div className="flex">
      {conversation.can.reply && !comment.isDeleted && <RowAction label={t('comments.reply')} icon={MessageSquareReply} onClick={onReply} />}
      {comment.mayEdit && <RowAction label={t('comments.edit')} icon={PenLine} onClick={onEdit} />}
      {comment.mayDelete && <RowAction label={t('comments.delete')} icon={TrashBin} onClick={onDelete} danger />}
    </div>
  );
}

/** What is inside the bubble: the text (or the box that edits it) and the files. */
function CommentBody({ taskId, conversation, comment, editing, onDone }: { taskId: string; conversation: TaskConversationDto; comment: TaskCommentDto; editing: boolean; onDone: () => void }) {
  return (
    <div className="mt-1">
      {editing ? <CommentComposer taskId={taskId} conversation={conversation} target={{ type: 'edit', comment }} onDone={onDone} /> : <MentionedText body={comment.body} people={comment.mentions} />}
      <Files taskId={taskId} comment={comment} />
    </div>
  );
}

/** Under the bubble: the reactions, then the icons «Reply», «Edit» and «Delete» (red) for whoever may. */
function Footer({ comment, taskId, conversation, onReply, onEdit, onDelete }: { comment: TaskCommentDto; taskId: string; conversation: TaskConversationDto; onReply: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
      <CommentReactions taskId={taskId} comment={comment} />
      <Actions comment={comment} conversation={conversation} onReply={onReply} onEdit={onEdit} onDelete={onDelete} />
    </div>
  );
}

/** One comment, laid out like a social post (the shared `CommentPost`): the author's picture beside a bubble, the reactions and icon buttons under it. */
export function CommentItem({ taskId, conversation, comment, replying, onReply, onDone }: Props) {
  const { t } = useTranslation('tasks');
  const { t: tc } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteComment(taskId);
  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(comment.id);
      setConfirming(false);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const footer = !comment.isDeleted && <Footer comment={comment} taskId={taskId} conversation={conversation} onReply={onReply} onEdit={() => setEditing(true)} onDelete={() => setConfirming(true)} />;
  return (
    <li>
      <CommentPost id={`comment-${comment.id}`} name={comment.author.name} photoUrl={comment.authorPhotoUrl} nested={comment.parentId !== null} meta={comment.replyTo && t('comments.inReplyTo', { name: comment.replyTo.name })} at={comment.createdAt} edited={comment.isEdited && t('comments.edited')} deletedText={comment.isDeleted && t('comments.deleted')} footer={footer}>
        <CommentBody taskId={taskId} conversation={conversation} comment={comment} editing={editing} onDone={() => { setEditing(false); onDone(); }} />
      </CommentPost>
      {replying && <div className="ms-12 mt-3 rounded-2xl border border-neutral-200 bg-white p-3"><CommentComposer taskId={taskId} conversation={conversation} target={{ type: 'reply', comment }} onDone={onDone} /></div>}
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} tone="danger" title={t('comments.deleteTitle')} description={t('comments.deleteText')} confirmLabel={t('comments.delete')} busy={remove.isPending} onConfirm={() => void confirmDelete()} />
    </li>
  );
}
