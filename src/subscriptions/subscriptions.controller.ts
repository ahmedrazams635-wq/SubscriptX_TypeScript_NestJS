import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { SubscriptionsService } from './subscriptions.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { ChangePlanDto } from './dto/change-plan.dto';

@ApiTags('subscriptions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Post()
  subscribe(@Body() dto: CreateSubscriptionDto, @CurrentUser() user: { id: string }) {
    return this.subscriptionsService.subscribe(user.id, dto);
  }

  @Get('mine')
  findMine(@CurrentUser() user: { id: string }) {
    return this.subscriptionsService.findForUser(user.id);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @CurrentUser() user: { id: string; role: Role }) {
    return this.subscriptionsService.assertOwnershipOrAdmin(id, user.id, user.role);
  }

  @Patch(':id/change-plan')
  async changePlan(@Param('id') id: string, @Body() dto: ChangePlanDto, @CurrentUser() user: { id: string; role: Role }) {
    await this.subscriptionsService.assertOwnershipOrAdmin(id, user.id, user.role);
    return this.subscriptionsService.changePlan(id, dto);
  }

  @Patch(':id/cancel')
  async cancel(@Param('id') id: string, @CurrentUser() user: { id: string; role: Role }) {
    await this.subscriptionsService.assertOwnershipOrAdmin(id, user.id, user.role);
    return this.subscriptionsService.cancel(id, false);
  }
}
