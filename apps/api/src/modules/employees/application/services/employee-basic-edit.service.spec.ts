import { describe, expect, it, vi } from 'vitest';
import { EmployeeBasicEditService } from './employee-basic-edit.service';

describe('EmployeeBasicEditService (FR-228)', () => {
  const employee = { id: 'e1', userId: 'u1' };
  const build = (updateAccount: () => Promise<void>) => {
    const audit = { record: vi.fn() };
    const update = vi.fn().mockResolvedValue(undefined);
    const service = new EmployeeBasicEditService(
      { update } as never,
      { find: vi.fn().mockResolvedValue(employee) } as never,
      { blocked: vi.fn().mockReturnValue([]) } as never,
      { all: vi.fn().mockResolvedValue({ countries: [], maritalStatuses: [] }) } as never,
      { updateAccount } as never,
      audit as never,
      { run: (work: (tx: unknown) => Promise<void>) => work({}) } as never,
    );
    return { service, audit, update };
  };
  const ctx = { userId: 'actor' } as never;

  it('brings the sign-in account along first: when that fails nothing is saved or audited, so the same change can be sent again and the two never stay apart (review of PR 203)', async () => {
    const { service, audit, update } = build(() => Promise.reject(new Error('identity down')));
    await expect(service.apply(ctx, 'e1', { fullName: 'اسم جديد' })).rejects.toThrow('identity down');
    expect(update).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('saves and audits once when everything works, the account first', async () => {
    const order: string[] = [];
    const { service, audit, update } = build(() => { order.push('account'); return Promise.resolve(); });
    update.mockImplementation(() => { order.push('record'); return Promise.resolve(); });
    await service.apply(ctx, 'e1', { fullName: 'اسم جديد' });
    expect(order).toEqual(['account', 'record']);
    expect(audit.record).toHaveBeenCalledTimes(1);
  });

  it('does not touch the account when the name is not in the change', async () => {
    const updateAccount = vi.fn().mockResolvedValue(undefined);
    const { service, update } = build(updateAccount);
    await service.apply(ctx, 'e1', { gender: 1 });
    expect(updateAccount).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });
});
