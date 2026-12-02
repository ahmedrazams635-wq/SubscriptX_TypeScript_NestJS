import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { UsageService } from './usage.service';
import { RecordUsageDto } from './dto/record-usage.dto';

@ApiTags('usage')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('usage')
export class UsageController {
  constructor(private readonly usageService: UsageService) {}

  @Post()
  record(@Body() dto: RecordUsageDto, @CurrentUser() user: { id: string; role: Role }) {
    return this.usageService.record(user.id, user.role, dto);
  }

  @Get('subscriptions/:id/summary')
  summary(@Param('id') id: string) {
    return this.usageService.summaryForSubscription(id);
  }
}
