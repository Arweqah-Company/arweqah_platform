import { forwardRef, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionCatalog } from '../../core/access/application/permission-catalog';
import { ExpenseItemsDefaultsService } from './application/services/expense-items-defaults.service';
import { ExpenseItemsService } from './application/services/expense-items.service';
import { ExpenseItemRepository } from './domain/contracts/expense-item.repository';
import { ExpenseUsagePort } from './domain/contracts/expense-usage.port';
import { ExpenseCategory } from './domain/entities/expense-category.entity';
import { EXPENSE_ITEM_PERMISSIONS } from './domain/permissions/expense-items.permissions';
import { ProjectExpenseUsageAdapter } from '../projects/infrastructure/adapters/project-expense-usage.adapter';
import { ProjectsModule } from '../projects/projects.module';
import { TypeOrmExpenseItemRepository } from './infrastructure/repositories/typeorm-expense-item.repository';
import { ExpenseItemsController } from './presentation/controllers/expense-items.controller';

/** The expense catalog (stamp ← group ← item), one for all projects: the «Expense items» page of the project management menu. */
@Module({
  imports: [TypeOrmModule.forFeature([ExpenseCategory]), forwardRef(() => ProjectsModule)],
  controllers: [ExpenseItemsController],
  providers: [
    ExpenseItemsService,
    ExpenseItemsDefaultsService,
    { provide: ExpenseItemRepository, useClass: TypeOrmExpenseItemRepository },
    { provide: ExpenseUsagePort, useExisting: ProjectExpenseUsageAdapter },
  ],
  exports: [ExpenseItemsService, ExpenseItemsDefaultsService],
})
export class ExpenseItemsModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(EXPENSE_ITEM_PERMISSIONS);
  }
}
