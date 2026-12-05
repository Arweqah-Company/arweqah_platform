import type { ProjectRequestMessageDto } from '@arweqah-platform/shared';

export interface Thread {
  root: ProjectRequestMessageDto;
  /** Every reply under the root, however deep, oldest first. */
  replies: ProjectRequestMessageDto[];
}

/** The messages grouped the way the conversation shows them: a thread per first message with all its replies flat under it. A deleted message with nothing alive under it is left out; a deleted one with replies stays as «this message was deleted». */
export function threadsOf(messages: ProjectRequestMessageDto[]): Thread[] {
  const byId = new Map(messages.map((m) => [m.id, m]));
  const rootOf = (m: ProjectRequestMessageDto): ProjectRequestMessageDto => {
    let at = m;
    for (let guard = 0; at.parentId && byId.has(at.parentId) && guard < 50; guard += 1) at = byId.get(at.parentId) as ProjectRequestMessageDto;
    return at;
  };
  const threads = new Map<string, Thread>();
  for (const m of messages) {
    const root = rootOf(m);
    const thread = threads.get(root.id) ?? { root, replies: [] };
    if (m.id !== root.id) thread.replies.push(m);
    threads.set(root.id, thread);
  }
  return [...threads.values()].filter((t) => !t.root.deleted || t.replies.some((r) => !r.deleted));
}

/** How long ago a message was written: a code the screen turns into words, or the plain date when it is older than a week. */
export function relativeAge(iso: string, now: number = Date.now()): { unit: 'now' | 'minutes' | 'hours' | 'yesterday' | 'days' | 'date'; n: number } {
  const minutes = (now - Date.parse(iso)) / 60_000;
  if (minutes < 1) return { unit: 'now', n: 0 };
  if (minutes < 60) return { unit: 'minutes', n: Math.round(minutes) };
  if (minutes < 1440) return { unit: 'hours', n: Math.round(minutes / 60) };
  const days = Math.floor(minutes / 1440);
  if (days === 1) return { unit: 'yesterday', n: 1 };
  return days < 8 ? { unit: 'days', n: days } : { unit: 'date', n: 0 };
}
