import type { PortalMessageDto } from '@arweqah-platform/shared';
import { Reply } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/shared/lib/format-date';
import { Alert, Avatar, Badge, Button, Textarea } from '@/shared/ui';
import { PortalError, usePortalAct, usePortalMessages } from './api';

const nameOf = (m: PortalMessageDto, lang: string): string => (lang.startsWith('ar') ? m.authorNameAr : m.authorNameEn) || m.authorNameAr || m.authorNameEn || '—';

function Message({ message, parent, onReply }: { message: PortalMessageDto; parent?: PortalMessageDto; onReply: () => void }) {
  const { t, i18n } = useTranslation('owner-portal');
  const name = nameOf(message, i18n.language);
  return (
    <li className="flex gap-3">
      <Avatar name={name} size="sm" className={message.side === 'owner' ? 'bg-orange-700' : undefined} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm"><b>{name}</b><Badge tone={message.side === 'owner' ? 'warning' : 'info'}>{t(`requests.side.${message.side}`)}</Badge><span className="text-xs text-muted">{formatDateTime(message.createdAt)}</span></div>
        {parent && <p className="mt-1 border-s-2 border-neutral-200 ps-2 text-xs text-muted">{parent.deleted ? t('conversation.deleted') : parent.body.slice(0, 120)}</p>}
        {message.deleted ? <p className="mt-1 text-sm italic text-muted">{t('conversation.deleted')}</p> : <p className="mt-1 whitespace-pre-line text-sm">{message.body}</p>}
        {!message.deleted && <Button variant="ghost" size="sm" onClick={onReply}><Reply className="size-4 rtl:-scale-x-100" aria-hidden />{t('conversation.reply')}</Button>}
      </div>
    </li>
  );
}

/** The conversation of a shared request: the team's messages and the owner party's, a box to write in and an answer to any message. A preview shows it working without saving. */
export function PortalConversation({ token, requestId }: { token: string; requestId: string }) {
  const { t, i18n } = useTranslation('owner-portal');
  const list = usePortalMessages(token, requestId);
  const act = usePortalAct(token);
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<PortalMessageDto | null>(null);
  const rows = list.data ?? [];
  const send = () => act.mutate({ path: `requests/${requestId}/messages`, body: { body: body.trim(), parentId: replyTo?.id ?? null } }, { onSuccess: () => { setBody(''); setReplyTo(null); } });
  return (
    <section aria-label={t('conversation.title')} className="mt-5 border-t border-neutral-200 pt-4">
      <h3 className="mb-3 text-base font-bold">{t('conversation.title')}</h3>
      {list.error ? <Alert tone="danger">{t('unavailable')}</Alert> : rows.length === 0 ? <p className="text-sm text-muted">{t('conversation.empty')}</p> : <ul className="grid gap-4">{rows.map((m) => <Message key={m.id} message={m} parent={rows.find((p) => p.id === m.parentId)} onReply={() => setReplyTo(m)} />)}</ul>}
      <div className="mt-4 grid gap-2">
        {replyTo && <p className="text-xs text-muted">{t('conversation.replyingTo', { name: nameOf(replyTo, i18n.language) })} <button type="button" className="text-link underline" onClick={() => setReplyTo(null)}>{t('conversation.cancelReply')}</button></p>}
        <Textarea aria-label={t('conversation.write')} placeholder={t('conversation.write')} rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
        {act.error instanceof PortalError && <Alert tone="danger">{t('unavailable')}</Alert>}
        <div className="flex items-center justify-between gap-2"><p className="text-xs text-muted">{t('conversation.recorded')}</p><Button disabled={act.isPending || body.trim() === ''} onClick={send}>{t('conversation.send')}</Button></div>
      </div>
    </section>
  );
}
