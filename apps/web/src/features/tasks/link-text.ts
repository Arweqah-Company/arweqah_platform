import type { TaskLinkDto } from '@arweqah-platform/shared';

/** What the task belongs to, in one line: the ticket's number and title, or the project and the item inside it. */
export const linkText = (link: TaskLinkDto | null | undefined): string => (link ? [link.number, link.title, link.item?.title].filter(Boolean).join(' · ') : '');

export const linkPath = (link: TaskLinkDto): string => `/${link.kind === 'ticket' ? 'tickets' : 'projects'}/${link.id}`;
