import { describe, expect, it, vi } from 'vitest';
import { EmployeeBasicEditService } from './employee-basic-edit.service';

describe('EmployeeBasicEditService (FR-228)', () => {
  const employee = { id: 'e1', userId: 'u1' };
  const build = (updateAccount: () => Promise<void>) => {
    const audit = { record: vi.fn() };
    const service = new EmployeeBasicEditService(
      { update: vi.fn().mockResolvedValue(undefined) } as never,
      { find: vi.fn().mockResolvedValue(employee) } as never,
      { blocked: vi.fn().mockReturnValue([]) } as never,
      { all: vi.fn().mockResolvedValue({ countries: [], maritalStatuses: [] }) } as never,
      { updateAccount } as never,
      audit as never,
      { run: (work: (tx: unknown) => Promise<void>) => work({}) } as never,
    );
    return { service, audit };
  };
  const ctx = { userId: 'actor' } as never;

  it('audits the committed change even when the sign-in account cannot be synchronised, and still reports the failure', async () => {
    const { service, audit } = build(() => Promise.reject(new Error('identity down')));
    await expect(service.apply(ctx, 'e1', { fullName: 'اسم جديد' })).rejects.toThrow('identity down');
    expect(audit.record).toHaveBeenCalledWith('actor', 'employee.updated', 'e1', { fields: ['fullName'] });
  });

  it('audits once when everything works', async () => {
    const { service, audit } = build(() => Promise.resolve());
    await service.apply(ctx, 'e1', { fullName: 'اسم جديد' });
    expect(audit.record).toHaveBeenCalledTimes(1);
  });
});
