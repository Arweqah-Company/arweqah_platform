import { describe, expect, it } from 'vitest';
import { canonicalJson, chainHash, purgeBridges, PURGE_ACTION, verifyChain, type ChainBridge, type ChainedEntry } from './audit-chain';

const entry = (n: number, over: Partial<ChainedEntry> = {}): ChainedEntry => ({
  id: `00000000-0000-4000-8000-00000000000${n}`, actorId: 'u1', action: 'role.created', entityType: 'role', entityId: `r${n}`, changes: { b: 2, a: { y: 1, x: 2 } }, ip: '10.0.0.1',
  createdAt: new Date(Date.UTC(2026, 10, 2, 10, 0, n)), ...over,
});
const chain = (count: number) => {
  const rows: (ChainedEntry & { seq: string; prevHash: string | null; hash: string })[] = [];
  let previous: string | null = null;
  for (let n = 1; n <= count; n += 1) {
    const e = entry(n);
    const hash = chainHash(previous, e);
    rows.push({ ...e, seq: String(n), prevHash: previous, hash });
    previous = hash;
  }
  return rows;
};

describe('Audit hash chain (FR-75)', () => {
  it('writes the same text whatever order the keys come in', () => {
    expect(canonicalJson({ b: 1, a: [{ d: 1, c: 2 }] })).toBe(canonicalJson({ a: [{ c: 2, d: 1 }], b: 1 }));
    expect(canonicalJson({ a: undefined, b: null })).toBe('{"b":null}');
  });

  it('gives a hash that depends on the entry and on the hash before it', () => {
    const base = chainHash(null, entry(1));
    expect(base).toMatch(/^[0-9a-f]{64}$/);
    expect(chainHash(null, entry(1))).toBe(base);
    expect(chainHash('x', entry(1))).not.toBe(base);
    expect(chainHash(null, entry(1, { action: 'role.deleted' }))).not.toBe(base);
    expect(chainHash(null, entry(1, { changes: { a: { x: 2, y: 1 }, b: 2 } }))).toBe(base);
  });

  it('accepts an untouched chain, and an empty one', () => {
    expect(verifyChain(chain(4))).toEqual({ checked: 4, ok: true, brokenAtSeq: null });
    expect(verifyChain([])).toEqual({ checked: 0, ok: true, brokenAtSeq: null });
  });

  it('finds an entry that was changed, one that was removed, and one that was inserted', () => {
    const edited = chain(4);
    edited[1] = { ...(edited[1] as (typeof edited)[number]), action: 'role.deleted' };
    expect(verifyChain(edited)).toMatchObject({ ok: false, brokenAtSeq: '2' });
    const removed = chain(4).filter((r) => r.seq !== '2');
    expect(verifyChain(removed)).toMatchObject({ ok: false, brokenAtSeq: '3' });
    const forged = chain(3);
    const fake = { ...entry(9), seq: '2', prevHash: (forged[0] as (typeof forged)[number]).hash, hash: 'f'.repeat(64) };
    expect(verifyChain([forged[0] as (typeof forged)[number], fake, forged[2] as (typeof forged)[number]])).toMatchObject({ ok: false, brokenAtSeq: '2' });
  });

  describe('after a recorded deletion (FR-246)', () => {
    type Row = ReturnType<typeof chain>[number];
    /** Entries 1..5; the entries at `gone` (seq) are deleted and a record of the deletion, with `links`, is appended after the last survivor. */
    const afterDeletion = (gone: string[], links: (rows: Row[]) => unknown[]) => {
      const rows = chain(5);
      const kept = rows.filter((r) => !gone.includes(r.seq));
      const last = kept[kept.length - 1] as Row;
      const record = entry(6, { action: PURGE_ACTION, changes: { count: gone.length, links: links(rows) } });
      return { kept, record: { ...record, seq: '6', prevHash: last.hash, hash: chainHash(last.hash, record) } };
    };
    const bridge = (rows: Row[], from: string, to: string): ChainBridge => ({ from: (rows[Number(from) - 1] as Row).hash, to: (rows[Number(to) - 1] as Row).hash });

    it('accepts the gap the record ties to both ends, and nothing else', () => {
      const named = afterDeletion(['2', '3'], (rows) => [bridge(rows, '1', '3')]);
      expect(verifyChain([...named.kept, named.record])).toEqual({ checked: 4, ok: true, brokenAtSeq: null });
      const unrecorded = afterDeletion(['2', '3'], () => []);
      expect(verifyChain([...unrecorded.kept, unrecorded.record])).toMatchObject({ ok: false, brokenAtSeq: '4' }); // a removal nobody recorded is still found
    });

    it('finds an unrecorded removal next to a recorded gap: the gap is tied to the entry before it', () => {
      // 1 2 3 4 5: entry 3 is deleted and recorded (2 → 3); then entry 2 goes with nothing recording it, so 4 would follow 1.
      const named = afterDeletion(['2', '3'], (rows) => [bridge(rows, '2', '3')]);
      expect(verifyChain([...named.kept, named.record])).toMatchObject({ ok: false, brokenAtSeq: '4' });
      // the same removal recorded in a second deletion (1 → 2) is accepted: the bridges compose (1 → 2 → 3)
      const both = afterDeletion(['2', '3'], (rows) => [bridge(rows, '2', '3'), bridge(rows, '1', '2')]);
      expect(verifyChain([...both.kept, both.record])).toEqual({ checked: 4, ok: true, brokenAtSeq: null });
    });

    it('does not take a link from a hash nobody deleted, or from a tampered record', () => {
      const wrong = afterDeletion(['2', '3'], () => [{ from: '0'.repeat(64), to: '1'.repeat(64) }]);
      expect(verifyChain([...wrong.kept, wrong.record])).toMatchObject({ ok: false, brokenAtSeq: '4' });
      const good = afterDeletion(['2', '3'], (rows) => [bridge(rows, '1', '3')]);
      const tampered = { ...good.record, changes: { count: 1, links: good.record.changes?.links } };
      expect(verifyChain([...good.kept, tampered])).toMatchObject({ ok: false, brokenAtSeq: '6' });
    });

    it('does not accept a record in the first form (a list of bare hashes): it names no survivor, so it cannot tie both ends of a gap', () => {
      // entry 3 is named by hash only; entry 2 (the survivor before it) goes unrecorded, and 4 would still follow 1
      const old = afterDeletion(['2', '3'], (rows) => [(rows[2] as Row).hash]);
      expect(verifyChain([...old.kept, old.record])).toMatchObject({ ok: false, brokenAtSeq: '4' });
    });
  });

  describe('purgeBridges', () => {
    const d = (hash: string, prevHash: string | null) => ({ hash, prevHash });
    it('gives one bridge per run: from the survivor before the run to its last deleted entry', () => {
      // survivors: a, e, h; deleted runs: b c d and f g and i
      const rows = [d('b', 'a'), d('c', 'b'), d('d', 'c'), d('f', 'e'), d('g', 'f'), d('i', 'h')];
      expect(purgeBridges(rows)).toEqual([{ from: 'a', to: 'd' }, { from: 'e', to: 'g' }, { from: 'h', to: 'i' }]);
    });
    it('needs none for a run that starts the chain, and none when nothing is deleted', () => {
      expect(purgeBridges([d('a', null), d('b', 'a')])).toEqual([]);
      expect(purgeBridges([])).toEqual([]);
    });
  });
});
