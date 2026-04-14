import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CsvExporter } from './exporters/csv.exporter';
import { PdfExporter } from './exporters/pdf.exporter';
import { ExportFormat, SyncStatus } from '@flareo/shared';
import Decimal from 'decimal.js';
import axios from 'axios';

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
    private readonly pdfExporter: PdfExporter,
  ) { }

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

  async generateReport(reportId: string, organizationId?: string): Promise<void> {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: { organization: { select: { name: true } } },
    });

    if (!report) throw new NotFoundException('Report not found');

    // Verify org ownership if organizationId is provided (security check)
    if (organizationId && report.organizationId !== organizationId) {
      throw new NotFoundException('Report not found');
    }

    await this.prisma.report.update({
      where: { id: reportId },
      data: { status: SyncStatus.RUNNING },
    });

    try {
      const params = report.parameters as unknown as ReportParameters;
      const data = await this.fetchReportData(report.organizationId, params);

      let fileBuffer: Buffer;
      let mimeType: string;
      let extension: string;

      if (report.format === ExportFormat.CSV) {
        const csv = this.csvExporter.export(data);
        fileBuffer = Buffer.from(csv, 'utf8');
        mimeType = 'text/csv';
        extension = 'csv';
      } else {
        fileBuffer = await this.pdfExporter.export(data, {
          reportName: report.name,
          organizationName: report.organization?.name,
          startDate: params.startDate,
          endDate: params.endDate,
          generatedAt: new Date(),
        });
        mimeType = 'application/pdf';
        extension = 'pdf';
      }

      const fileUrl = await this.uploadToStorage(reportId, fileBuffer, mimeType, extension);

      await this.prisma.report.update({
        where: { id: reportId },
        data: {
          status: SyncStatus.SUCCESS,
          generatedAt: new Date(),
          fileSize: fileBuffer.byteLength,
          fileUrl,
        },
      });

      this.logger.log(`Report ${reportId} generated: ${data.length} rows, ${fileBuffer.byteLength} bytes`);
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
      include: { organization: { select: { name: true } } },
    });
    if (!report) throw new NotFoundException('Report not found');
    if (report.expiresAt && report.expiresAt < new Date()) {
      throw new NotFoundException('Report has expired');
    }
    return report;
  }

  async streamReport(id: string, organizationId: string): Promise<{ buffer: Buffer; mimeType: string; filename: string }> {
    const report = await this.findOne(id, organizationId);
    const params = report.parameters as unknown as ReportParameters;
    const data = await this.fetchReportData(organizationId, params);

    if (report.format === ExportFormat.PDF) {
      const buffer = await this.pdfExporter.export(data, {
        reportName: report.name,
        organizationName: report.organization?.name,
        startDate: params.startDate,
        endDate: params.endDate,
        generatedAt: new Date(),
      });
      return { buffer, mimeType: 'application/pdf', filename: `${report.name}.pdf` };
    }

    const csv = this.csvExporter.export(data);
    return { buffer: Buffer.from(csv, 'utf8'), mimeType: 'text/csv', filename: `${report.name}.csv` };
  }

  private async uploadToStorage(
    reportId: string,
    buffer: Buffer,
    mimeType: string,
    extension: string,
  ): Promise<string> {
    const supabaseUrl = process.env['SUPABASE_URL'];
    const serviceRoleKey = process.env['SUPABASE_SERVICE_ROLE_KEY'];

    if (!supabaseUrl || !serviceRoleKey) {
      this.logger.warn('Supabase env vars missing — skipping storage upload');
      return '';
    }

    const objectPath = `reports/${reportId}.${extension}`;
    const uploadUrl = `${supabaseUrl}/storage/v1/object/reports/${objectPath}`;

    await axios.put(uploadUrl, buffer, {
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': mimeType,
        'x-upsert': 'true',
      },
    });

    return `${supabaseUrl}/storage/v1/object/public/reports/${objectPath}`;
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
      date: r.date.toISOString().split('T')[0]!,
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
