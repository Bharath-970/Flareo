import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Redirect, Res } from '@nestjs/common';
import { Response } from 'express';
import { ReportsService, ReportParameters } from './reports.service';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { ArrayMaxSize, IsArray, IsEnum, IsNotEmpty, IsObject, IsOptional, IsString, IsUUID } from 'class-validator';
import { ExportFormat } from '@flareo/shared';

class ReportParametersDto implements ReportParameters {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('4', { each: true })
  accountIds?: string[];

  startDate!: string;
  endDate!: string;
  groupBy?: 'service' | 'region' | 'date';
  services?: string[];
}

class CreateReportDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsObject()
  parameters!: ReportParametersDto;

  @IsOptional()
  @IsEnum(ExportFormat)
  format?: ExportFormat;
}

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post()
  async create(@Body() dto: CreateReportDto, @CurrentUser() user: JwtUser) {
    const report = await this.reportsService.createReport(
      user.organizationId,
      user.sub,
      dto.name,
      dto.parameters,
      dto.format,
    );
    void this.reportsService.generateReport(report.id);
    return report;
  }

  @Get()
  async findAll(@CurrentUser() user: JwtUser) {
    return this.reportsService.findAll(user.organizationId);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.reportsService.findOne(id, user.organizationId);
  }

  @Get(':id/download')
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
    @Res() res: Response,
  ) {
    const report = await this.reportsService.findOne(id, user.organizationId);

    // Redirect to Supabase Storage URL if available
    if (report.fileUrl) {
      return res.redirect(302, report.fileUrl);
    }

    // Fallback: regenerate and stream directly
    const { buffer, mimeType, filename } = await this.reportsService.streamReport(id, user.organizationId);
    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.byteLength,
    });
    res.send(buffer);
  }
}
