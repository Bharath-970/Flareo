import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { CsvExporter } from './exporters/csv.exporter';
import { PdfExporter } from './exporters/pdf.exporter';

@Module({
  controllers: [ReportsController],
  providers: [ReportsService, CsvExporter, PdfExporter],
  exports: [ReportsService],
})
export class ReportsModule {}
