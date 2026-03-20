import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { CloudAccountsService } from './cloud-accounts.service';
import { CreateCloudAccountDto } from './dto/create-cloud-account.dto';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@flareo/shared';
import { SanitizationPipe } from '../../common/pipes/sanitization.pipe';
import { AuditLogService } from '../../common/services/audit-log.service';

@Controller('cloud-accounts')
export class CloudAccountsController {
  constructor(
    private readonly cloudAccountsService: CloudAccountsService,
    private readonly auditLog: AuditLogService,
  ) {}

  @Post()
  @Roles(Role.ADMIN, Role.FINANCE)
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  async create(
    @Body(SanitizationPipe) dto: CreateCloudAccountDto,
    @CurrentUser() user: JwtUser,
    @Req() req: Request,
  ) {
    const result = await this.cloudAccountsService.create(user.organizationId, dto);
    await this.auditLog.log({
      organizationId: user.organizationId,
      userId: user.sub,
      action: 'cloud_account.create',
      resourceType: 'CloudAccount',
      resourceId: (result as { data?: { id?: string } })?.data?.id,
      ipAddress: req.ip,
    });
    return result;
  }

  @Get()
  async findAll(@CurrentUser() user: JwtUser) {
    return this.cloudAccountsService.findAll(user.organizationId);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.cloudAccountsService.findOne(id, user.organizationId);
  }

  @Patch(':id/credentials')
  @Roles(Role.ADMIN, Role.FINANCE)
  @HttpCode(HttpStatus.OK)
  async rotateCredentials(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(SanitizationPipe) body: { credentials: Record<string, string> },
    @CurrentUser() user: JwtUser,
    @Req() req: Request,
  ) {
    const result = await this.cloudAccountsService.rotateCredentials(id, user.organizationId, body.credentials);
    await this.auditLog.log({
      organizationId: user.organizationId,
      userId: user.sub,
      action: 'cloud_account.rotate_credentials',
      resourceType: 'CloudAccount',
      resourceId: id,
      ipAddress: req.ip,
    });
    return result;
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
    @Req() req: Request,
  ) {
    await this.cloudAccountsService.delete(id, user.organizationId);
    await this.auditLog.log({
      organizationId: user.organizationId,
      userId: user.sub,
      action: 'cloud_account.delete',
      resourceType: 'CloudAccount',
      resourceId: id,
      ipAddress: req.ip,
    });
  }
}
