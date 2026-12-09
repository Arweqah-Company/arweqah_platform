import type { ProjectRequestMessageDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { relativeAge, threadsOf } from './message-threads';

const msg = (id: string, over: Partial<ProjectRequestMessageDto> = {}): ProjectRequestMessageDto => ({ id, parentId: null, author: null, side: 'team', recordedBy: null, body: id, edited: false, deleted: false, createdAt: '2026-12-01T08:00:00.000Z', files: [], likes: 0, liked: false, mine: true, ...over });

describe('conversation threads (FR-268)', () => {
  it('groups every reply, however deep, flat under its first message, in order', () => {
    const rows = [msg('a'), msg('b', { parentId: 'a' }), msg('c', { parentId: 'b' }), msg('d')];
    expect(threadsOf(rows).map((t) => [t.root.id, t.replies.map((r) => r.id)])).toEqual([['a', ['b', 'c']], ['d', []]]);
  });

  it('leaves out a deleted message with nothing alive under it, and keeps one that has replies', () => {
    expect(threadsOf([msg('a', { deleted: true }), msg('b', { deleted: true, parentId: 'a' })])).toEqual([]);
    expect(threadsOf([msg('a', { deleted: true }), msg('b', { parentId: 'a' })])).toHaveLength(1);
  });

  it('the age: now, minutes, hours, yesterday, days, then the date', () => {
    const at = (min: number) => new Date(Date.parse('2026-12-05T12:00:00Z') - min * 60_000).toISOString();
    const now = Date.parse('2026-12-05T12:00:00Z');
    expect([0, 5, 120, 1500, 4000, 20000].map((m) => relativeAge(at(m), now))).toEqual([{ unit: 'now', n: 0 }, { unit: 'minutes', n: 5 }, { unit: 'hours', n: 2 }, { unit: 'yesterday', n: 1 }, { unit: 'days', n: 2 }, { unit: 'date', n: 0 }]);
  });
});
