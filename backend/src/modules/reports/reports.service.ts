import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CsvExporter } from './exporters/csv.exporter';
import { ExportFormat, SyncStatus } from '@flareo/shared';
import { subDays } from 'date-fns';
import Decimal from 'decimal.js';

export interface ReportParameters {
  startDate: string;
  endDate: string;
  accountIds?: string[];
  services?: string[];
  groupBy?: 'service' | 'region' | 'date';
}

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly csvExporter: CsvExporter,
  ) {}

  async createReport(
    organizationId: string,
    userId: string,
    name: string,
    parameters: ReportParameters,
    format: ExportFormat = ExportFormat.CSV,
  ) {
    return this.prisma.report.create({
      data: {
        organizationId,
        name,
        parameters: parameters as never,
        format,
        status: SyncStatus.PENDING,
        createdBy: userId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });
  }

  async generateReport(reportId: string): Promise<void> {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
    });

    if (!report) throw new NotFoundException('Report not found');

    await this.prisma.report.update({
      where: { id: reportId },
      data: { status: SyncStatus.RUNNING },
    });

    try {
      const params = report.parameters as unknown as ReportParameters;
      const data = await this.fetchReportData(report.organizationId, params);

      let content: string;
      if (report.format === ExportFormat.CSV) {
        content = this.csvExporter.export(data);
      } else {
        // PDF generation placeholder
        content = JSON.stringify(data, null, 2);
      }

      // In production: upload to Supabase Storage and store URL
      // For now, store content summary inline
      await this.prisma.report.update({
        where: { id: reportId },
        data: {
          status: SyncStatus.SUCCESS,
          generatedAt: new Date(),
          fileSize: Buffer.byteLength(content, 'utf8'),
          // fileUrl: uploaded URL would go here
        },
      });

      this.logger.log(`Report ${reportId} generated: ${data.length} rows`);
    } catch (err) {
      await this.prisma.report.update({
        where: { id: reportId },
        data: { status: SyncStatus.FAILED },
      });
      throw err;
    }
  }

  async findAll(organizationId: string) {
    return this.prisma.report.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async findOne(id: string, organizationId: string) {
    const report = await this.prisma.report.findFirst({
      where: { id, organizationId },
    });
    if (!report) throw new NotFoundException('Report not found');
    if (report.expiresAt && report.expiresAt < new Date()) {
      throw new NotFoundException('Report has expired');
    }
    return report;
  }

  private async fetchReportData(
    organizationId: string,
    params: ReportParameters,
  ) {
    const accounts = await this.prisma.cloudAccount.findMany({
      where: {
        organizationId,
        isActive: true,
        ...(params.accountIds?.length ? { id: { in: params.accountIds } } : {}),
      },
      select: { id: true, name: true, provider: true },
    });

    const records = await this.prisma.costRecord.findMany({
      where: {
        cloudAccountId: { in: accounts.map((a) => a.id) },
        date: {
          gte: new Date(params.startDate),
          lte: new Date(params.endDate),
        },
        ...(params.services?.length ? { service: { in: params.services } } : {}),
      },
      include: {
        cloudAccount: { select: { name: true, provider: true } },
      },
      orderBy: [{ date: 'asc' }, { service: 'asc' }],
    });

    return records.map((r) => ({
      date: r.date.toISOString().split('T')[0],
      account: r.cloudAccount.name,
      provider: r.cloudAccount.provider,
      service: r.service,
      region: r.region ?? '',
      resourceId: r.resourceId ?? '',
      amount: parseFloat((r.amount ?? new Decimal(0)).toString()),
      currency: r.currency,
      usageQuantity: r.usageQuantity ? parseFloat(r.usageQuantity.toString()) : '',
      unit: r.unit ?? '',
    }));
  }
}
