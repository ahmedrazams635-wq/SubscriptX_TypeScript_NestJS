import { Injectable } from '@nestjs/common';
import { InvoiceStatus } from '../common/enums/invoice-status.enum';
import { SubscriptionStatus } from '../common/enums/subscription-status.enum';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async revenueSummary() {
    const paid = await this.prisma.invoice.aggregate({
      where: { status: InvoiceStatus.PAID },
      _sum: { amountCents: true },
      _count: true,
    });
    const outstanding = await this.prisma.invoice.aggregate({
      where: { status: { in: [InvoiceStatus.PENDING, InvoiceStatus.OVERDUE, InvoiceStatus.FAILED] } },
      _sum: { amountCents: true },
      _count: true,
    });

    return {
      totalRevenueCents: paid._sum.amountCents ?? 0,
      paidInvoiceCount: paid._count,
      outstandingAmountCents: outstanding._sum.amountCents ?? 0,
      outstandingInvoiceCount: outstanding._count,
    };
  }

  async subscriptionBreakdown() {
    const grouped = await this.prisma.subscription.groupBy({
      by: ['status'],
      _count: true,
    });
    return grouped.reduce(
      (acc, row) => ({ ...acc, [row.status]: row._count }),
      Object.fromEntries(Object.values(SubscriptionStatus).map((s) => [s, 0])) as Record<string, number>,
    );
  }

  async planDistribution() {
    const grouped = await this.prisma.subscription.groupBy({
      by: ['planId'],
      _count: true,
      where: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] } },
    });
    const plans = await this.prisma.plan.findMany({ where: { id: { in: grouped.map((g) => g.planId) } } });
    const planMap = new Map(plans.map((p) => [p.id, p.name]));

    return grouped.map((g) => ({
      planId: g.planId,
      planName: planMap.get(g.planId) ?? 'Unknown',
      activeSubscriptions: g._count,
    }));
  }

  async usageSummary() {
    const result = await this.prisma.usageEvent.aggregate({
      _sum: { quantity: true },
      _count: true,
    });
    return {
      totalUsageEvents: result._count,
      totalUnitsRecorded: result._sum.quantity ?? 0,
    };
  }

  async overdueInvoices() {
    return this.prisma.invoice.findMany({
      where: { status: InvoiceStatus.OVERDUE },
      include: { subscription: { include: { plan: true } } },
      orderBy: { dueDate: 'asc' },
    });
  }
}
