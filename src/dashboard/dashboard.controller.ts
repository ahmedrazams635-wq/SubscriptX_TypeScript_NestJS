import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { DashboardService } from './dashboard.service';

@ApiTags('dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('revenue')
  revenue() {
    return this.dashboardService.revenueSummary();
  }

  @Get('subscriptions')
  subscriptions() {
    return this.dashboardService.subscriptionBreakdown();
  }

  @Get('plan-distribution')
  planDistribution() {
    return this.dashboardService.planDistribution();
  }

  @Get('usage')
  usage() {
    return this.dashboardService.usageSummary();
  }

  @Get('overdue-invoices')
  overdueInvoices() {
    return this.dashboardService.overdueInvoices();
  }
}
