import {
  IsArray,
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AlertThresholdType, BudgetPeriod } from '@flareo/shared';

export class AlertRuleDto {
  @IsEnum(AlertThresholdType)
  thresholdType!: AlertThresholdType;

  @IsNumber()
  @IsPositive()
  thresholdValue!: number;

  @IsArray()
  @IsString({ each: true })
  notifyEmails!: string[];

  @IsOptional()
  notifySlack?: boolean;

  @IsOptional()
  @IsString()
  slackChannelId?: string;
}

export class CreateBudgetDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsNumber()
  @IsPositive()
  @Max(1_000_000_000)
  amount!: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsEnum(BudgetPeriod)
  period!: BudgetPeriod;

  @IsISO8601()
  startDate!: string;

  @IsOptional()
  @IsISO8601()
  endDate?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  cloudAccountIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  services?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AlertRuleDto)
  alertRules?: AlertRuleDto[];
}
