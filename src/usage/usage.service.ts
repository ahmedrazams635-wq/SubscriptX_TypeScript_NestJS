import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { SubscriptionStatus } from '../common/enums/subscription-status.enum';
import { Role } from '../common/enums/role.enum';
import { PrismaService } from '../prisma/prisma.service';
import { RecordUsageDto } from './dto/record-usage.dto';

@Injectable()
export class UsageService {
  constructor(private readonly prisma: PrismaService) {}

  async record(userId: string, role: Role, dto: RecordUsageDto) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { id: dto.subscriptionId },
      include: { plan: true },
    });
    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }
    if (role !== Role.ADMIN && subscription.userId !== userId) {
      throw new ForbiddenException('You may only record usage for your own subscription');
    }
    if (subscription.status !== SubscriptionStatus.ACTIVE) {
      throw new BadRequestException('Subscription is not active');
    }

    // Idempotency: the unique constraint on idempotencyKey makes a duplicate
    // call a safe no-op instead of double-counting usage.
    const existing = await this.prisma.usageEvent.findUnique({ where: { idempotencyKey: dto.idempotencyKey } });
    if (existing) {
      return existing;
    }

    if (subscription.plan.usageLimit != null) {
      const used = await this.aggregateForPeriod(subscription.id, subscription.currentPeriodStart, subscription.currentPeriodEnd);
      const incoming = dto.quantity ?? 1;
      if (used + incoming > subscription.plan.usageLimit) {
        throw new BadRequestException(
          `Usage limit exceeded: ${used}/${subscription.plan.usageLimit} already used this period`,
        );
      }
    }

    return this.prisma.usageEvent.create({
      data: {
        subscriptionId: subscription.id,
        idempotencyKey: dto.idempotencyKey,
        quantity: dto.quantity ?? 1,
        metadata: dto.metadata as any,
      },
    });
  }

  async aggregateForPeriod(subscriptionId: string, periodStart: Date, periodEnd: Date): Promise<number> {
    const result = await this.prisma.usageEvent.aggregate({
      where: {
        subscriptionId,
        recordedAt: { gte: periodStart, lt: periodEnd },
      },
      _sum: { quantity: true },
    });
    return result._sum.quantity ?? 0;
  }

  async summaryForSubscription(subscriptionId: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { id: subscriptionId },
      include: { plan: true },
    });
    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }
    const used = await this.aggregateForPeriod(subscriptionId, subscription.currentPeriodStart, subscription.currentPeriodEnd);
    return {
      subscriptionId,
      periodStart: subscription.currentPeriodStart,
      periodEnd: subscription.currentPeriodEnd,
      used,
      limit: subscription.plan.usageLimit,
      remaining: subscription.plan.usageLimit != null ? Math.max(subscription.plan.usageLimit - used, 0) : null,
    };
  }
}
