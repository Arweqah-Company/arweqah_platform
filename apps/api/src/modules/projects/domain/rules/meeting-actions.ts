/** An action of a meeting as kept in the record's `data`. */
export interface StoredAction {
  title: string;
  ownerUserId: string | null;
  dueOn: string | null;
  done: boolean;
  doneAt: string | null;
  doneBy: string | null;
}

export const actionsOf = (data: Record<string, unknown>): StoredAction[] => (Array.isArray(data.actions) ? (data.actions as StoredAction[]) : []);

/** An open action is late once its due day is before today. */
export const isLate = (a: StoredAction, today: string): boolean => !a.done && a.dueOn !== null && a.dueOn < today;

export type MeetingStatus = 'complete' | 'late' | 'open';

/** The state of a meeting's actions: «complete» when none is open, «late» when one open action passed its day, else «open». */
export function meetingStatus(actions: StoredAction[], today: string): MeetingStatus {
  const open = actions.filter((a) => !a.done);
  if (open.length === 0) return 'complete';
  return open.some((a) => isLate(a, today)) ? 'late' : 'open';
}

/** The actions of an edited meeting: what the person sent, keeping when and by whom each was done (a newly done one is stamped now). */
export function mergeActions(sent: { title: string; ownerUserId: string | null; dueOn: string | null; done: boolean }[], before: StoredAction[], by: { actorId: string; now: string }): StoredAction[] {
  return sent.map((a, i) => {
    const old = before[i];
    const stamp = a.done ? (old?.done ? { doneAt: old.doneAt, doneBy: old.doneBy } : { doneAt: by.now, doneBy: by.actorId }) : { doneAt: null, doneBy: null };
    return { title: a.title, ownerUserId: a.ownerUserId, dueOn: a.dueOn, done: a.done, ...stamp };
  });
}
