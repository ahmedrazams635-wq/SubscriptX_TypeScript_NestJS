import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

export const BILLING_QUEUE = 'billing';

export enum BillingJobName {
  GENERATE_INVOICE = 'generate-invoice',
  PROCESS_RENEWALS = 'process-renewals',
}

@Injectable()
export class BillingQueueService {
  constructor(@InjectQueue(BILLING_QUEUE) private readonly queue: Queue) {}

  /** Enqueues invoice generation + payment attempt for one completed billing period. */
  async enqueueInvoiceGeneration(subscriptionId: string, periodStart: Date, periodEnd: Date) {
    // jobId makes a duplicate enqueue for the same period a safe no-op at the queue level too.
    const jobId = `invoice:${subscriptionId}:${periodStart.toISOString()}`;
    return this.queue.add(
      BillingJobName.GENERATE_INVOICE,
      { subscriptionId, periodStart: periodStart.toISOString(), periodEnd: periodEnd.toISOString() },
      { jobId, attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );
  }

  /** Scans for subscriptions whose current period has ended and processes renewal/billing for each. */
  async enqueueRenewalSweep() {
    const jobId = `renewal-sweep:${new Date().toISOString().slice(0, 13)}`; // de-dupes within the same hour
    return this.queue.add(BillingJobName.PROCESS_RENEWALS, {}, { jobId, attempts: 2 });
  }
}
