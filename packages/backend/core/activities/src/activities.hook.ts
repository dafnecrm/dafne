import { Injectable, Logger } from '@nestjs/common';
import { CrudHook, CrudHookContext, CrudHookResult } from '@dafne/backend-crud';
import { ActivityBody, ActivityDetail, msg, UserRole } from '@dafne/contracts';
import { schema, type Transaction } from '@dafne/backend-database-core';
import { and, eq } from 'drizzle-orm';

/**
 * Check the assignee have a back office or sales role. If assignee is a sales rep then
 * he should also be the customer sales rep.
 */
@Injectable()
export class CheckActivityAssignment implements CrudHook<number, ActivityBody, ActivityDetail> {
  private logger = new Logger(CheckActivityAssignment.name);

  async run(context: CrudHookContext<number, ActivityBody, ActivityDetail>): Promise<CrudHookResult> {
    this.logger.log('context body: ' + context.body?.customerId);
    this.logger.log('context body: ' + context.body?.assignedToId);
    if (!context.body?.customerId || !context.body.assignedToId) {
      return;
    }

    const tx = context.tx as Transaction;

    const assignedToUser = await tx.query.user.findFirst({
      columns: { id: true, role: true },
      where: { id: context.body.assignedToId },
    });
    const roles: UserRole[] = ['backoffice', 'salesrep'];

    if (!roles.includes(assignedToUser?.role as UserRole)) {
      return msg('activities.assignee.invalidRole');
    }

    if (assignedToUser?.role === 'salesrep') {
      const count = await tx.$count(schema.customer, and(
        eq(schema.customer.id, context.body.customerId),
        eq(schema.customer.assignedToId, assignedToUser.id)
      ));

      if (count <= 0) {
        return msg('activities.assignee.notCustomerSalesRep');
      }
    }
  }
}
