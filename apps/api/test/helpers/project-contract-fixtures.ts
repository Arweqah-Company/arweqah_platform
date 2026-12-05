/** A plan with one deliverable, and a contract: what the contract and payments e2e specs start from. */
export const PLAN = { items: [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج أول' }, { level: 2, name: 'نشاط' }, { level: 3, name: 'ورقة', start: '2026-12-06', end: '2026-12-10' }] };
export const CONTRACT = { contractNo: 'C-2026-001', signedOn: '2026-11-20', value: 100_000, vatPercent: 15, party: 'شركة العميل', ourRole: 'solo' };
