import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { SubscriptionStatus } from '../common/enums/subscription-status.enum';
import { Role } from '../common/enums/role.enum';
import { PrismaService } from '../prisma/prisma.service';
import { PlansService } from '../plans/plans.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { ChangePlanDto } from './dto/change-plan.dto';

function addInterval(date: Date, interval: 'MONTHLY' | 'YEARLY'): Date {
  const next = new Date(date);
  if (interval === 'MONTHLY') {
    next.setMonth(next.getMonth() + 1);
  } else {
    next.setFullYear(next.getFullYear() + 1);
  }
  return next;
}

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plansService: PlansService,
  ) {}

  async subscribe(userId: string, dto: CreateSubscriptionDto) {
    const plan = await this.plansService.assertActive(dto.planId);

    const existingActive = await this.prisma.subscription.findFirst({
      where: { userId, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING, SubscriptionStatus.PAST_DUE] } },
    });
    if (existingActive) {
      throw new BadRequestException('User already has an active subscription; use upgrade/downgrade instead');
    }

    const now = new Date();
    return this.prisma.subscription.create({
      data: {
        userId,
        planId: plan.id,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: now,
        currentPeriodEnd: addInterval(now, plan.interval),
      },
      include: { plan: true },
    });
  }

  async findForUser(userId: string) {
    return this.prisma.subscription.findMany({
      where: { userId },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { id },
      include: { plan: true },
    });
    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }
    return subscription;
  }

  async assertOwnershipOrAdmin(subscriptionId: string, userId: string, role: Role) {
    const subscription = await this.findOne(subscriptionId);
    if (role !== Role.ADMIN && subscription.userId !== userId) {
      throw new ForbiddenException('You may only access your own subscription');
    }
    return subscription;
  }

  /** Upgrade or downgrade: switches plan immediately, keeps the current billing period dates. */
  async changePlan(id: string, dto: ChangePlanDto) {
    const subscription = await this.findOne(id);
    if (subscription.status !== SubscriptionStatus.ACTIVE) {
      throw new BadRequestException('Only active subscriptions can change plans');
    }
    const newPlan = await this.plansService.assertActive(dto.newPlanId);

    return this.prisma.subscription.update({
      where: { id },
      data: { planId: newPlan.id },
      include: { plan: true },
    });
  }

  async cancel(id: string, immediate = false) {
    const subscription = await this.findOne(id);
    if (subscription.status === SubscriptionStatus.CANCELLED) {
      throw new BadRequestException('Subscription is already cancelled');
    }

    if (immediate) {
      return this.prisma.subscription.update({
        where: { id },
        data: { status: SubscriptionStatus.CANCELLED, cancelledAt: new Date(), cancelAtPeriodEnd: false },
        include: { plan: true },
      });
    }

    return this.prisma.subscription.update({
      where: { id },
      data: { cancelAtPeriodEnd: true },
      include: { plan: true },
    });
  }

  /** Used by the renewal background job. */
  async findDueForRenewal(asOf: Date) {
    return this.prisma.subscription.findMany({
      where: {
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: { lte: asOf },
      },
      include: { plan: true },
    });
  }

  async renew(subscriptionId: string) {
    const subscription = await this.findOne(subscriptionId);

    if (subscription.cancelAtPeriodEnd) {
      return this.prisma.subscription.update({
        where: { id: subscriptionId },
        data: { status: SubscriptionStatus.CANCELLED, cancelledAt: new Date() },
      });
    }

    const newStart = subscription.currentPeriodEnd;
    const newEnd = addInterval(newStart, subscription.plan.interval);
    return this.prisma.subscription.update({
      where: { id: subscriptionId },
      data: { currentPeriodStart: newStart, currentPeriodEnd: newEnd, status: SubscriptionStatus.ACTIVE },
    });
  }

  async markPastDue(subscriptionId: string) {
    return this.prisma.subscription.update({
      where: { id: subscriptionId },
      data: { status: SubscriptionStatus.PAST_DUE },
    });
  }
}
