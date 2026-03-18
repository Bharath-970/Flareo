import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post, Redirect } from '@nestjs/common';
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

    // Trigger generation asynchronously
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
  @Redirect()
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    const report = await this.reportsService.findOne(id, user.organizationId);
    if (!report.fileUrl) throw new NotFoundException('File not ready yet');
    return { url: report.fileUrl, statusCode: 302 };
  }
}
