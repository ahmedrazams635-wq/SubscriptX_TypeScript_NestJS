import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsObject, IsOptional, IsPositive, IsString, IsUUID } from 'class-validator';

export class RecordUsageDto {
  @ApiProperty()
  @IsUUID()
  subscriptionId: string;

  @ApiProperty({ description: 'Caller-supplied key; recording the same key twice is a no-op' })
  @IsString()
  idempotencyKey: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @IsPositive()
  quantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
