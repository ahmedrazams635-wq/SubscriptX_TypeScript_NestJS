import { Test } from '@nestjs/testing';
import { InvoiceGenerationProcessor } from './invoice-generation.processor';
import { InvoicesService } from '../../invoices/invoices.service';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';
import { BillingJobName } from '../billing-queue.service';

describe('InvoiceGenerationProcessor', () => {
  let processor: InvoiceGenerationProcessor;
  let invoicesService: { generateForPeriod: jest.Mock; attemptPayment: jest.Mock };
  let subscriptionsService: { findOne: jest.Mock; markPastDue: jest.Mock };

  beforeEach(async () => {
    invoicesService = { generateForPeriod: jest.fn(), attemptPayment: jest.fn() };
    subscriptionsService = { findOne: jest.fn(), markPastDue: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        InvoiceGenerationProcessor,
        { provide: InvoicesService, useValue: invoicesService },
        { provide: SubscriptionsService, useValue: subscriptionsService },
      ],
    }).compile();

    processor = moduleRef.get(InvoiceGenerationProcessor);
  });

  it('generates an invoice, attempts payment, and marks past-due on failure', async () => {
    subscriptionsService.findOne.mockResolvedValue({ plan: { priceCents: 1000, currency: 'USD' } });
    invoicesService.generateForPeriod.mockResolvedValue({ id: 'inv-1' });
    invoicesService.attemptPayment.mockResolvedValue({ status: 'FAILED' });

    const job = {
      name: BillingJobName.GENERATE_INVOICE,
      data: { subscriptionId: 'sub-1', periodStart: '2026-01-01', periodEnd: '2026-02-01' },
    } as any;

    await processor.process(job);

    expect(invoicesService.generateForPeriod).toHaveBeenCalled();
    expect(subscriptionsService.markPastDue).toHaveBeenCalledWith('sub-1');
  });

  it('does not mark past-due when payment succeeds', async () => {
    subscriptionsService.findOne.mockResolvedValue({ plan: { priceCents: 1000, currency: 'USD' } });
    invoicesService.generateForPeriod.mockResolvedValue({ id: 'inv-1' });
    invoicesService.attemptPayment.mockResolvedValue({ status: 'PAID' });

    const job = {
      name: BillingJobName.GENERATE_INVOICE,
      data: { subscriptionId: 'sub-1', periodStart: '2026-01-01', periodEnd: '2026-02-01' },
    } as any;

    await processor.process(job);
    expect(subscriptionsService.markPastDue).not.toHaveBeenCalled();
  });

  it('ignores jobs of a different name', async () => {
    const job = { name: 'something-else', data: {} } as any;
    await processor.process(job);
    expect(invoicesService.generateForPeriod).not.toHaveBeenCalled();
  });
});
