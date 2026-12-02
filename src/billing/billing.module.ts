import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { BILLING_QUEUE, BillingQueueService } from './billing-queue.service';
import { InvoiceGenerationProcessor } from './processors/invoice-generation.processor';
import { RenewalProcessor } from './processors/renewal.processor';
import { InvoicesModule } from '../invoices/invoices.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: BILLING_QUEUE }),
    InvoicesModule,
    SubscriptionsModule,
  ],
  providers: [BillingQueueService, InvoiceGenerationProcessor, RenewalProcessor],
  exports: [BillingQueueService],
})
export class BillingModule {}
