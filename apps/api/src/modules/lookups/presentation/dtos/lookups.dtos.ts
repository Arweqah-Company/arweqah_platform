import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Query DTOs of the lookup endpoints: ids are UUIDs, unknown keys are refused. */
/** Units for a form: `permission` keeps only the units where the person may do that (a leader adds people in their own unit and below). */
export class OrgNodesQueryDto extends createZodDto(z.strictObject({ companyId: z.uuid(), permission: z.enum(['employees.create', 'employees.assign_change', 'employees.bulk_update']).optional() })) {}
export class OrgNodeQueryDto extends createZodDto(z.strictObject({ orgNodeId: z.uuid() })) {}
