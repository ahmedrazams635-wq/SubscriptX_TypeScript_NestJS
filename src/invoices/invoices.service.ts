import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceStatus } from '../common/enums/invoice-status.enum';
import { PrismaService } from '../prisma/prisma.service';
import { PAYMENT_PROVIDER, PaymentProvider } from './payment-provider/payment-provider.interface';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_PROVIDER) private readonly paymentProvider: PaymentProvider,
  ) {}

  async findForUser(userId: string) {
    return this.prisma.invoice.findMany({
      where: { subscription: { userId } },
      include: { subscription: { include: { plan: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { subscription: { include: { plan: true } } },
    });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }
    return invoice;
  }

  /**
   * Generates (or returns the existing) invoice for a billing period.
   * The unique constraint on (subscriptionId, periodStart, periodEnd)
   * guarantees this is idempotent even if the job retries.
   */
  async generateForPeriod(subscriptionId: string, periodStart: Date, periodEnd: Date, amountCents: number, currency = 'USD') {
    const existing = await this.prisma.invoice.findUnique({
      where: { subscriptionId_periodStart_periodEnd: { subscriptionId, periodStart, periodEnd } },
    });
    if (existing) {
      return existing;
    }

    const dueDate = new Date(periodEnd);
    dueDate.setDate(dueDate.getDate() + 7);

    return this.prisma.invoice.create({
      data: {
        subscriptionId,
        periodStart,
        periodEnd,
        amountCents,
        currency,
        dueDate,
        status: InvoiceStatus.PENDING,
      },
    });
  }

  async attemptPayment(invoiceId: string) {
    const invoice = await this.findOne(invoiceId);
    if (invoice.status === InvoiceStatus.PAID) {
      return invoice;
    }

    const result = await this.paymentProvider.charge({
      invoiceId: invoice.id,
      amountCents: invoice.amountCents,
      currency: invoice.currency,
    });

    if (result.success) {
      return this.prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: InvoiceStatus.PAID, paidAt: new Date(), paymentRef: result.paymentRef },
      });
    }

    const status = new Date() > invoice.dueDate ? InvoiceStatus.OVERDUE : InvoiceStatus.FAILED;
    return this.prisma.invoice.update({ where: { id: invoice.id }, data: { status } });
  }

  async markOverdueInvoices(asOf: Date) {
    return this.prisma.invoice.updateMany({
      where: { status: { in: [InvoiceStatus.PENDING, InvoiceStatus.FAILED] }, dueDate: { lt: asOf } },
      data: { status: InvoiceStatus.OVERDUE },
    });
  }
}
