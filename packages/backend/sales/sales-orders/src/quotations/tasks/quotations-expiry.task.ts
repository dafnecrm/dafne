import { InjectStateMachine, type StateMachine } from '@dafne/backend-fsm';
import { Task, type TaskContext, type TaskHandler } from '@dafne/backend-tasks';
import type { QuotationStatus } from '@dafne/contracts';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull, lt, sql } from 'drizzle-orm';
import { schema, type Database } from '@dafne/backend-database-sales';

/** The state machine of the expiry: only sent → expired (QuotationsTasksModule). */
export const QUOTATION_EXPIRY_STATE_MACHINE = 'quotation.expiry';

/**
 * Sent quotations whose validity ended (`validUntil` before today) become
 * expired, each through the state machine: its own transaction, the row
 * locked, the change logged with no actor. One that fails is logged and
 * the others go on; drafts never expire (the states allow sent → expired only).
 */
@Task({ key: 'quotations.expiry', cron: '5 0 * * *', timeoutSeconds: 600 })
@Injectable()
export class QuotationsExpiryTask implements TaskHandler<unknown, { expired: number; failed: number }> {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @InjectStateMachine(QUOTATION_EXPIRY_STATE_MACHINE)
    private readonly stateMachine: StateMachine<QuotationStatus, number>,
  ) {}

  async run(ctx: TaskContext) {
    const { quotation } = schema;
    const due = await this.db
      .select({ id: quotation.id })
      .from(quotation)
      .where(
        and(
          eq(quotation.status, 'sent'),
          lt(quotation.validUntil, sql`current_date`),
          isNull(quotation.deletedAt),
        ),
      );
    await ctx.log.info(`${due.length} sent quotations past their validity`);

    let expired = 0;
    let failed = 0;
    for (const { id } of due) {
      if (ctx.signal.aborted) {
        break;
      }
      try {
        await this.stateMachine.transition(id, 'expired');
        expired++;
      } catch (error) {
        failed++;
        await ctx.log.warn(`Quotation ${id}: not expired: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { expired, failed };
  }
}
