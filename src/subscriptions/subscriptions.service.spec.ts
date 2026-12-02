import { Test } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlansService } from '../plans/plans.service';
import { Role } from '../common/enums/role.enum';

describe('SubscriptionsService', () => {
  let service: SubscriptionsService;
  let prisma: { subscription: Record<string, jest.Mock> };
  let plansService: { assertActive: jest.Mock };

  beforeEach(async () => {
    prisma = {
      subscription: {
        findFirst: jest.fn(),
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
    };
    plansService = { assertActive: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SubscriptionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: PlansService, useValue: plansService },
      ],
    }).compile();
    service = moduleRef.get(SubscriptionsService);
  });

  it('creates a subscription when the user has none active', async () => {
    plansService.assertActive.mockResolvedValue({ id: 'plan-1', interval: 'MONTHLY' });
    prisma.subscription.findFirst.mockResolvedValue(null);
    prisma.subscription.create.mockResolvedValue({ id: 'sub-1' });

    const result = await service.subscribe('user-1', { planId: 'plan-1' });
    expect(result.id).toBe('sub-1');
  });

  it('rejects a second active subscription for the same user', async () => {
    plansService.assertActive.mockResolvedValue({ id: 'plan-1', interval: 'MONTHLY' });
    prisma.subscription.findFirst.mockResolvedValue({ id: 'existing' });

    await expect(service.subscribe('user-1', { planId: 'plan-1' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('prevents a non-owner, non-admin from accessing another user subscription', async () => {
    prisma.subscription.findUnique.mockResolvedValue({ id: 'sub-1', userId: 'owner', plan: {} });
    await expect(service.assertOwnershipOrAdmin('sub-1', 'someone-else', Role.CUSTOMER)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('allows an admin to access any subscription', async () => {
    prisma.subscription.findUnique.mockResolvedValue({ id: 'sub-1', userId: 'owner', plan: {} });
    const result = await service.assertOwnershipOrAdmin('sub-1', 'admin-id', Role.ADMIN);
    expect(result.id).toBe('sub-1');
  });

  it('only allows changePlan on ACTIVE subscriptions', async () => {
    prisma.subscription.findUnique.mockResolvedValue({ id: 'sub-1', status: 'CANCELLED', plan: {} });
    await expect(service.changePlan('sub-1', { newPlanId: 'plan-2' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('cancel with immediate=false sets cancelAtPeriodEnd', async () => {
    prisma.subscription.findUnique.mockResolvedValue({ id: 'sub-1', status: 'ACTIVE', plan: {} });
    prisma.subscription.update.mockResolvedValue({ id: 'sub-1', cancelAtPeriodEnd: true });
    const result = await service.cancel('sub-1', false);
    expect(prisma.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ cancelAtPeriodEnd: true }) }),
    );
    expect(result.cancelAtPeriodEnd).toBe(true);
  });
});
