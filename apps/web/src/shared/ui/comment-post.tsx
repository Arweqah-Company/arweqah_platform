import type { ReactNode } from 'react';
import { formatDateTime } from '../lib/format-date';
import { Avatar } from './avatar';

/** The panel a conversation sits on: white with a border, so the grey bubbles inside it stand out from the page. */
export function CommentPanel({ children, label, className }: { children: ReactNode; label?: string; className?: string }) {
  return <section aria-label={label} className={`flex flex-col gap-4 rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-4 sm:p-6 ${className ?? ''}`}>{children}</section>;
}

interface Props {
  /** Becomes the element's `id` (so a notice can link to it). */
  id: string;
  name: string;
  photoUrl?: string | null;
  /** An answer inside a thread has a smaller picture. */
  nested?: boolean;
  /** What follows the name: the kind of entry, who it answers. */
  meta?: ReactNode;
  at: string;
  /** «Edited» mark, shown before the time. */
  edited?: string | false;
  /** A deleted comment shows only this text in the bubble. */
  deletedText?: string | false;
  /** The text, files or editing box inside the bubble. */
  children?: ReactNode;
  /** Under the bubble: the reactions and the icon buttons. */
  footer?: ReactNode;
}

/** One comment laid out like a social post: the author's picture beside a grey bubble (name, time, text), and under it the reactions and buttons. Tickets and tasks share it. */
export function CommentPost({ id, name, photoUrl, nested, meta, at, edited, deletedText, children, footer }: Props) {
  return (
    <div id={id} className="flex gap-3">
      <Avatar name={name} src={photoUrl} size={nested ? 'sm' : 'md'} />
      <div className="min-w-0 flex-1">
        <div className="rounded-2xl rounded-ss-sm border border-neutral-200 bg-neutral-50 px-4 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-muted">
            <span className="font-bold text-fg">{name}{meta && <span className="font-normal text-muted"> · {meta}</span>}</span>
            <span>{edited && !deletedText && `${edited} · `}<time dateTime={at}>{formatDateTime(at)}</time></span>
          </div>
          {deletedText ? <p className="mt-1 text-sm italic text-muted">{deletedText}</p> : children}
        </div>
        {footer}
      </div>
    </div>
  );
}
