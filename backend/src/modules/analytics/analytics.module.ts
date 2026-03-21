import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { ForecastingService } from './forecasting.service';
import { AnomalyDetectionService } from './anomaly-detection.service';
import { AnalyticsScheduler } from './analytics.scheduler';
import { CloudActionsModule } from '../cloud-actions/cloud-actions.module';

@Module({
  imports: [CloudActionsModule],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, ForecastingService, AnomalyDetectionService, AnalyticsScheduler],
  exports: [AnalyticsService, AnomalyDetectionService],
})
export class AnalyticsModule {}
