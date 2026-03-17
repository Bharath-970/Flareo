import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { ForecastingService } from './forecasting.service';
import { AnomalyDetectionService } from './anomaly-detection.service';

@Module({
  controllers: [AnalyticsController],
  providers: [AnalyticsService, ForecastingService, AnomalyDetectionService],
  exports: [AnalyticsService, AnomalyDetectionService],
})
export class AnalyticsModule {}
