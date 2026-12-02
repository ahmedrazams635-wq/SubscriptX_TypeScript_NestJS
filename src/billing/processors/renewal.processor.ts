import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { BILLING_QUEUE, BillingJobName, BillingQueueService } from '../billing-queue.service';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';

@Processor(BILLING_QUEUE)
export class RenewalProcessor extends WorkerHost {
  private readonly logger = new Logger(RenewalProcessor.name);

  constructor(
    private readonly subscriptionsService: SubscriptionsService,
    private readonly billingQueueService: BillingQueueService,
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    if (job.name !== BillingJobName.PROCESS_RENEWALS) {
      return;
    }

    const now = new Date();
    const due = await this.subscriptionsService.findDueForRenewal(now);
    this.logger.log(`Processing ${due.length} subscription(s) due for renewal`);

    for (const subscription of due) {
      const periodStart = subscription.currentPeriodStart;
      const periodEnd = subscription.currentPeriodEnd;

      // Bill the period that just ended before rolling the subscription forward.
      await this.billingQueueService.enqueueInvoiceGeneration(subscription.id, periodStart, periodEnd);
      await this.subscriptionsService.renew(subscription.id);
    }

    return { processed: due.length };
  }
}
