import { describe, expect, it } from 'vitest';
import { canonicalJson, chainHash, PURGE_ACTION, verifyChain, type ChainedEntry } from './audit-chain';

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
    /** Entries 1..5, entries 2 and 3 deleted, and the entry that records the deletion at the end, naming the hash of entry 3 (the one entry 4 still points at). */
    const afterDeletion = (links: string[]) => {
      const rows = chain(5);
      const kept = rows.filter((r) => r.seq !== '2' && r.seq !== '3');
      const last = kept[kept.length - 1] as (typeof rows)[number];
      const record = entry(6, { action: PURGE_ACTION, changes: { count: 2, links } });
      return { kept, record: { ...record, seq: '6', prevHash: last.hash, hash: chainHash(last.hash, record) }, deletedHash: (rows[2] as (typeof rows)[number]).hash };
    };

    it('accepts the gap the deletion record names, and nothing else', () => {
      const ok = afterDeletion([]);
      const named = afterDeletion([ok.deletedHash]);
      expect(verifyChain([...named.kept, named.record])).toEqual({ checked: 4, ok: true, brokenAtSeq: null });
      expect(verifyChain([...ok.kept, ok.record])).toMatchObject({ ok: false, brokenAtSeq: '4' }); // a removal nobody recorded is still found
    });

    it('does not take a link from an entry that only looks like a deletion record, or from a tampered one', () => {
      const named = afterDeletion(['0'.repeat(64)]);
      expect(verifyChain([...named.kept, named.record])).toMatchObject({ ok: false, brokenAtSeq: '4' });
      const good = afterDeletion([afterDeletion([]).deletedHash]);
      const tampered = { ...good.record, changes: { count: 1, links: good.record.changes?.links } };
      expect(verifyChain([...good.kept, tampered])).toMatchObject({ ok: false, brokenAtSeq: '6' });
    });
  });
});
