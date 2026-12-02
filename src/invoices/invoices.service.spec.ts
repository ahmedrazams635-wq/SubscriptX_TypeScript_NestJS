import { Test } from '@nestjs/testing';
import { InvoicesService } from './invoices.service';
import { PrismaService } from '../prisma/prisma.service';
import { PAYMENT_PROVIDER } from './payment-provider/payment-provider.interface';

describe('InvoicesService', () => {
  let service: InvoicesService;
  let prisma: { invoice: Record<string, jest.Mock> };
  let paymentProvider: { charge: jest.Mock };

  beforeEach(async () => {
    prisma = { invoice: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() } };
    paymentProvider = { charge: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        InvoicesService,
        { provide: PrismaService, useValue: prisma },
        { provide: PAYMENT_PROVIDER, useValue: paymentProvider },
      ],
    }).compile();
    service = moduleRef.get(InvoicesService);
  });

  it('generateForPeriod returns the existing invoice instead of creating a duplicate', async () => {
    prisma.invoice.findUnique.mockResolvedValue({ id: 'existing' });
    const result = await service.generateForPeriod('sub-1', new Date('2026-01-01'), new Date('2026-02-01'), 1000);
    expect(result.id).toBe('existing');
    expect(prisma.invoice.create).not.toHaveBeenCalled();
  });

  it('generateForPeriod creates a new invoice with a due date 7 days after period end', async () => {
    prisma.invoice.findUnique.mockResolvedValue(null);
    prisma.invoice.create.mockImplementation(({ data }) => Promise.resolve({ id: 'new', ...data }));

    const periodEnd = new Date('2026-02-01T00:00:00.000Z');
    const result: any = await service.generateForPeriod('sub-1', new Date('2026-01-01'), periodEnd, 1500);

    expect(result.status).toBe('PENDING');
    expect(result.dueDate.getTime()).toBe(new Date('2026-02-08T00:00:00.000Z').getTime());
  });

  it('attemptPayment marks the invoice PAID on a successful charge', async () => {
    prisma.invoice.findUnique.mockResolvedValue({
      id: 'inv-1',
      status: 'PENDING',
      amountCents: 1000,
      currency: 'USD',
      dueDate: new Date('2099-01-01'),
    });
    paymentProvider.charge.mockResolvedValue({ success: true, paymentRef: 'sim_abc' });
    prisma.invoice.update.mockImplementation(({ data }) => Promise.resolve({ id: 'inv-1', ...data }));

    const result: any = await service.attemptPayment('inv-1');
    expect(result.status).toBe('PAID');
    expect(result.paymentRef).toBe('sim_abc');
  });

  it('attemptPayment marks the invoice FAILED (not yet due) on a decline', async () => {
    prisma.invoice.findUnique.mockResolvedValue({
      id: 'inv-1',
      status: 'PENDING',
      amountCents: 1000,
      currency: 'USD',
      dueDate: new Date('2099-01-01'),
    });
    paymentProvider.charge.mockResolvedValue({ success: false, failureReason: 'declined' });
    prisma.invoice.update.mockImplementation(({ data }) => Promise.resolve({ id: 'inv-1', ...data }));

    const result: any = await service.attemptPayment('inv-1');
    expect(result.status).toBe('FAILED');
  });

  it('attemptPayment marks the invoice OVERDUE on a decline past the due date', async () => {
    prisma.invoice.findUnique.mockResolvedValue({
      id: 'inv-1',
      status: 'PENDING',
      amountCents: 1000,
      currency: 'USD',
      dueDate: new Date('2000-01-01'),
    });
    paymentProvider.charge.mockResolvedValue({ success: false, failureReason: 'declined' });
    prisma.invoice.update.mockImplementation(({ data }) => Promise.resolve({ id: 'inv-1', ...data }));

    const result: any = await service.attemptPayment('inv-1');
    expect(result.status).toBe('OVERDUE');
  });

  it('attemptPayment is a no-op for an already-paid invoice', async () => {
    prisma.invoice.findUnique.mockResolvedValue({ id: 'inv-1', status: 'PAID' });
    const result: any = await service.attemptPayment('inv-1');
    expect(result.status).toBe('PAID');
    expect(paymentProvider.charge).not.toHaveBeenCalled();
  });
});
