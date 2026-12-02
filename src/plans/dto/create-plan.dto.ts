import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsPositive, IsString, Min } from 'class-validator';
import { BillingInterval } from '../../common/enums/billing-interval.enum';

export class CreatePlanDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: BillingInterval })
  @IsEnum(BillingInterval)
  interval: BillingInterval;

  @ApiProperty({ description: 'Price in cents' })
  @IsInt()
  @IsPositive()
  priceCents: number;

  @ApiPropertyOptional({ description: 'Usage events allowed per billing period; omit for unlimited' })
  @IsOptional()
  @IsInt()
  @Min(0)
  usageLimit?: number;
}
