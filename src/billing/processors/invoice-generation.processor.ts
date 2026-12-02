import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { BILLING_QUEUE, BillingJobName } from '../billing-queue.service';
import { InvoicesService } from '../../invoices/invoices.service';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';

interface GenerateInvoiceJobData {
  subscriptionId: string;
  periodStart: string;
  periodEnd: string;
}

@Processor(BILLING_QUEUE)
export class InvoiceGenerationProcessor extends WorkerHost {
  private readonly logger = new Logger(InvoiceGenerationProcessor.name);

  constructor(
    private readonly invoicesService: InvoicesService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    if (job.name !== BillingJobName.GENERATE_INVOICE) {
      return;
    }
    const { subscriptionId, periodStart, periodEnd } = job.data as GenerateInvoiceJobData;

    const subscription = await this.subscriptionsService.findOne(subscriptionId);

    // generateForPeriod is idempotent (unique constraint on the period), so a
    // retried job never double-bills the same period.
    const invoice = await this.invoicesService.generateForPeriod(
      subscriptionId,
      new Date(periodStart),
      new Date(periodEnd),
      subscription.plan.priceCents,
      subscription.plan.currency,
    );

    const result = await this.invoicesService.attemptPayment(invoice.id);
    if (result.status !== 'PAID') {
      this.logger.warn(`Payment failed for invoice ${invoice.id} (subscription ${subscriptionId})`);
      await this.subscriptionsService.markPastDue(subscriptionId);
    }
    return result;
  }
}
