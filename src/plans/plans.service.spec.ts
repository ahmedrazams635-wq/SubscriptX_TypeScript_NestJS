import { Test } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PlansService } from './plans.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlansService', () => {
  let service: PlansService;
  let prisma: { plan: Record<string, jest.Mock> };

  beforeEach(async () => {
    prisma = { plan: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() } };
    const moduleRef = await Test.createTestingModule({
      providers: [PlansService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(PlansService);
  });

  it('creates a plan', async () => {
    prisma.plan.create.mockResolvedValue({ id: '1', name: 'Starter' });
    const result = await service.create({ name: 'Starter', interval: 'MONTHLY' as any, priceCents: 1000 });
    expect(result.name).toBe('Starter');
  });

  it('throws NotFoundException for a missing plan', async () => {
    prisma.plan.findUnique.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects assertActive for a deactivated plan', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: '1', isActive: false });
    await expect(service.assertActive('1')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows assertActive for an active plan', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: '1', isActive: true });
    const result = await service.assertActive('1');
    expect(result.id).toBe('1');
  });

  it('deactivate sets isActive to false', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: '1', isActive: true });
    prisma.plan.update.mockResolvedValue({ id: '1', isActive: false });
    const result = await service.deactivate('1');
    expect(result.isActive).toBe(false);
  });
});
