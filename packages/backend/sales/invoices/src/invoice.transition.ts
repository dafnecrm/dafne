import { StateTransition, type TransitionContext } from '@dafne/backend-fsm';
import { msg, type InvoiceStatus } from '@dafne/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { schema, type Transaction } from '@dafne/backend-database-sales';

const { invoice } = schema;

/** The invoices' state machine, to inject with @InjectStateMachine. */
export const INVOICE_STATE_MACHINE = 'invoice';

/** Reads and writes the status of invoices that aren't deleted. */
@Injectable()
export class InvoiceTransition extends StateTransition<InvoiceStatus, number> {
  async currentStatus(id: number, tx: Transaction): Promise<InvoiceStatus> {
    // FOR UPDATE: a second change of the same invoice waits for this one.
    const [found] = await tx
      .select({ status: invoice.status })
      .from(invoice)
      .where(and(eq(invoice.id, id), isNull(invoice.deletedAt)))
      .for('update');
    if (!found) {
      throw new NotFoundException(msg('invoices.notFound'));
    }
    return found.status;
  }

  async execute({
    id,
    to,
    tx,
    user,
  }: TransitionContext<InvoiceStatus, number>): Promise<void> {
    await tx
      .update(invoice)
      .set({
        status: to,
        sentAt: to === 'sent' ? new Date() : undefined,
        paidAt: to === 'paid' ? new Date() : undefined,
        cancelledAt: to === 'cancelled' ? new Date() : undefined,
        updatedAt: new Date(),
        ...(user && { updatedById: user.id }),
      })
      .where(eq(invoice.id, id));
  }
}
