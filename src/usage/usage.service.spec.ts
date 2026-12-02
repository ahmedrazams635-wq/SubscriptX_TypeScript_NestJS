import { Test } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { UsageService } from './usage.service';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '../common/enums/role.enum';

describe('UsageService', () => {
  let service: UsageService;
  let prisma: { subscription: Record<string, jest.Mock>; usageEvent: Record<string, jest.Mock> };

  beforeEach(async () => {
    prisma = {
      subscription: { findUnique: jest.fn() },
      usageEvent: { findUnique: jest.fn(), create: jest.fn(), aggregate: jest.fn() },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [UsageService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(UsageService);
  });

  const activeSubscription = (overrides: Partial<any> = {}) => ({
    id: 'sub-1',
    userId: 'user-1',
    status: 'ACTIVE',
    currentPeriodStart: new Date('2026-01-01'),
    currentPeriodEnd: new Date('2026-02-01'),
    plan: { usageLimit: 100 },
    ...overrides,
  });

  it('records a usage event for the owning customer', async () => {
    prisma.subscription.findUnique.mockResolvedValue(activeSubscription());
    prisma.usageEvent.findUnique.mockResolvedValue(null);
    prisma.usageEvent.aggregate.mockResolvedValue({ _sum: { quantity: 0 } });
    prisma.usageEvent.create.mockResolvedValue({ id: 'evt-1' });

    const result = await service.record('user-1', Role.CUSTOMER, {
      subscriptionId: 'sub-1',
      idempotencyKey: 'key-1',
    });
    expect(result.id).toBe('evt-1');
  });

  it('rejects usage recording from a non-owner', async () => {
    prisma.subscription.findUnique.mockResolvedValue(activeSubscription());
    await expect(
      service.record('other-user', Role.CUSTOMER, { subscriptionId: 'sub-1', idempotencyKey: 'key-1' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns the existing event for a duplicate idempotency key without creating a new one', async () => {
    prisma.subscription.findUnique.mockResolvedValue(activeSubscription());
    prisma.usageEvent.findUnique.mockResolvedValue({ id: 'existing-evt' });

    const result = await service.record('user-1', Role.CUSTOMER, {
      subscriptionId: 'sub-1',
      idempotencyKey: 'dup-key',
    });

    expect(result).toEqual({ id: 'existing-evt' });
    expect(prisma.usageEvent.create).not.toHaveBeenCalled();
  });

  it('rejects usage that would exceed the plan limit', async () => {
    prisma.subscription.findUnique.mockResolvedValue(activeSubscription());
    prisma.usageEvent.findUnique.mockResolvedValue(null);
    prisma.usageEvent.aggregate.mockResolvedValue({ _sum: { quantity: 99 } });

    await expect(
      service.record('user-1', Role.CUSTOMER, { subscriptionId: 'sub-1', idempotencyKey: 'key-2', quantity: 5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects usage on an inactive subscription', async () => {
    prisma.subscription.findUnique.mockResolvedValue(activeSubscription({ status: 'CANCELLED' }));
    await expect(
      service.record('user-1', Role.CUSTOMER, { subscriptionId: 'sub-1', idempotencyKey: 'key-3' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
