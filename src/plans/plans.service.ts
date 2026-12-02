import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';

@Injectable()
export class PlansService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreatePlanDto) {
    return this.prisma.plan.create({ data: dto });
  }

  findAll(includeInactive = false) {
    return this.prisma.plan.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { priceCents: 'asc' },
    });
  }

  async findOne(id: string) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }
    return plan;
  }

  async update(id: string, dto: UpdatePlanDto) {
    await this.findOne(id);
    return this.prisma.plan.update({ where: { id }, data: dto });
  }

  /** Soft-deactivate: existing subscriptions keep working, but no new ones may start on this plan. */
  async deactivate(id: string) {
    await this.findOne(id);
    return this.prisma.plan.update({ where: { id }, data: { isActive: false } });
  }

  async assertActive(id: string) {
    const plan = await this.findOne(id);
    if (!plan.isActive) {
      throw new BadRequestException('This plan is no longer available');
    }
    return plan;
  }
}
