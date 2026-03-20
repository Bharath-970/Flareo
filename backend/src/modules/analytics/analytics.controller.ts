import { Controller, Get, Patch, Param, ParseUUIDPipe, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { ForecastingService } from './forecasting.service';
import { AnomalyDetectionService } from './anomaly-detection.service';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { IsDateString, IsOptional, IsArray, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';
import { subDays } from 'date-fns';

class DateRangeQuery {
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  @Transform(({ value }: { value: string | string[] }) =>
    typeof value === 'string' ? value.split(',') : value,
  )
  accountIds?: string[];
}

@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly analyticsService: AnalyticsService,
    private readonly forecastingService: ForecastingService,
    private readonly anomalyService: AnomalyDetectionService,
  ) {}

  @Get('dashboard')
  async getDashboard(@CurrentUser() user: JwtUser) {
    return this.analyticsService.getDashboardSummary(user.organizationId);
  }

  @Get('trends')
  async getTrends(@CurrentUser() user: JwtUser, @Query() query: DateRangeQuery) {
    const endDate = query.endDate ? new Date(query.endDate) : new Date();
    const startDate = query.startDate
      ? new Date(query.startDate)
      : subDays(endDate, 30);

    return this.analyticsService.getCostTrend(
      user.organizationId,
      startDate,
      endDate,
      query.accountIds,
    );
  }

  @Get('breakdown')
  async getBreakdown(@CurrentUser() user: JwtUser, @Query() query: DateRangeQuery) {
    const endDate = query.endDate ? new Date(query.endDate) : new Date();
    const startDate = query.startDate
      ? new Date(query.startDate)
      : subDays(endDate, 30);

    return this.analyticsService.getServiceBreakdown(
      user.organizationId,
      startDate,
      endDate,
      query.accountIds,
    );
  }

  @Get('top-movers')
  async getTopMovers(@CurrentUser() user: JwtUser) {
    return this.analyticsService.getTopMovers(user.organizationId);
  }

  @Get('forecast')
  async getForecast(@CurrentUser() user: JwtUser, @Query() query: DateRangeQuery) {
    return this.forecastingService.getForecast(
      user.organizationId,
      query.accountIds,
    );
  }

  @Get('anomalies')
  async getAnomalies(@CurrentUser() user: JwtUser) {
    return this.anomalyService.getAnomalies(user.organizationId);
  }

  @Patch('anomalies/:id/acknowledge')
  @HttpCode(HttpStatus.OK)
  async acknowledgeAnomaly(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.anomalyService.acknowledge(id, user.organizationId);
  }
}
