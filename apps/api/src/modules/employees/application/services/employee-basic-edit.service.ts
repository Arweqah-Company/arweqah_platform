import { Injectable } from '@nestjs/common';
import { CorePermission, type BasicRequestInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { IdentityProvider } from '../../../../core/auth/application/identity-provider';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { LookupsService } from '../../../lookups/application/services/lookups.service';
import { EmployeeRepository } from '../../domain/contracts/employee.repository';
import { FieldNotEditableError } from '../../domain/errors/employee.errors';
import { EmployeeEditPolicy } from '../policies/employee-edit.policy';
import { EmployeeReachPolicy } from '../policies/employee-reach.policy';
import { EMPLOYEE_AUDIT } from '../messages/employee.messages';
import { EmployeeAuditService } from './employee-audit.service';
import { assertKnownLookups } from './employee-basic-request.service';

/**
 * Changing the basic data directly (FR-228): whoever holds «edit employees» for the employee **and** for every field sent saves them at once, from the profile or
 * anywhere else, with no request in between (the others ask HR, FR-162). It answers nothing: the person may lack «view employees», so the record is not read back here. A field the grant does not give is refused as a whole, never partly saved.
 */
@Injectable()
export class EmployeeBasicEditService {
  constructor(
    private readonly employees: EmployeeRepository,
    private readonly reach: EmployeeReachPolicy,
    private readonly editing: EmployeeEditPolicy,
    private readonly lookups: LookupsService,
    private readonly identity: IdentityProvider,
    private readonly audit: EmployeeAuditService,
    private readonly tx: TransactionRunner,
  ) {}

  async apply(ctx: AccessContext, employeeId: string, changes: BasicRequestInput): Promise<void> {
    const employee = await this.reach.find(ctx, employeeId, CorePermission.EmployeesUpdate);
    const blocked = this.editing.blocked(ctx, employee, Object.keys(changes));
    if (blocked.length) throw new FieldNotEditableError(blocked);
    assertKnownLookups(changes, await this.lookups.all('ar'));
    // The sign-in account's name is brought along **first**: if that fails nothing is saved, so the same change can be sent again; the other way round a saved name
    // would no longer differ from the record on the next try, and the account would keep the old name for good.
    if (changes.fullName) await this.identity.updateAccount(employee.userId, { name: changes.fullName });
    await this.tx.run((tx) => this.employees.update(employee.id, changes, tx));
    this.audit.record(ctx.userId, EMPLOYEE_AUDIT.updated, employee.id, { fields: Object.keys(changes) });
  }
}
