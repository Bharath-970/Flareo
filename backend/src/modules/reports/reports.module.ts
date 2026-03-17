import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { CsvExporter } from './exporters/csv.exporter';

@Module({
  controllers: [ReportsController],
  providers: [ReportsService, CsvExporter],
  exports: [ReportsService],
})
export class ReportsModule {}
