import { describe, expect, it } from 'vitest';
import { allows, approvedImpact, monthsBetween } from './contract-figures';

describe('contract figures (FR-271)', () => {
  it('sums only the approved impacts, raises and cuts together', () => {
    expect(approvedImpact([{ status: 'approved', valueImpact: 1000.5 }, { status: 'approved', valueImpact: -200 }, { status: 'sent', valueImpact: 999 }, { status: 'rejected', valueImpact: 50 }, { status: 'draft', valueImpact: 7 }])).toBe(800.5);
  });

  it('counts the months of the contract and has none without both dates', () => {
    expect(monthsBetween('2026-11-24', '2027-11-23')).toBe(12);
    expect(monthsBetween(null, '2027-11-23')).toBeNull();
    expect(monthsBetween('2027-01-02', '2026-01-01')).toBeNull();
  });

  it('only a draft is edited, sent or deleted, and only a sent request is decided', () => {
    expect(allows('edit', 'draft')).toBe(true);
    expect(allows('edit', 'sent')).toBe(false);
    expect(allows('send', 'approved')).toBe(false);
    expect(allows('approve', 'sent')).toBe(true);
    expect(allows('reject', 'draft')).toBe(false);
    expect(allows('delete', 'rejected')).toBe(false);
  });
});
