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
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { CloudAccountsService } from './cloud-accounts.service';
import { OAuthService } from './oauth.service';
import { CreateCloudAccountDto } from './dto/create-cloud-account.dto';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@flareo/shared';
import { SanitizationPipe } from '../../common/pipes/sanitization.pipe';
import { AuditLogService } from '../../common/services/audit-log.service';
import { ConfigService } from '@nestjs/config';

@Controller('cloud-accounts')
export class CloudAccountsController {
  constructor(
    private readonly cloudAccountsService: CloudAccountsService,
    private readonly oauthService: OAuthService,
    private readonly auditLog: AuditLogService,
    private readonly config: ConfigService,
  ) { }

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

  // ─── OAuth Flow ─────────────────────────────────────────────────────────────

  /**
   * Returns the signed OAuth authorize URL for the given provider.
   * Frontend redirects the user's browser to that URL via window.location.href.
   */
  @Get('oauth/:provider/authorize')
  @Roles(Role.ADMIN, Role.FINANCE)
  oauthAuthorize(
    @Param('provider') provider: string,
    @CurrentUser() user: JwtUser,
    @Query('name') accountName: string,
    @Query('projectId') projectId?: string,
    @Query('subscriptionId') subscriptionId?: string,
  ) {
    const state = this.oauthService.buildStateToken({
      userId: user.sub,
      orgId: user.organizationId,
      accountName,
      projectId,
      subscriptionId,
    });
    const url = this.oauthService.buildAuthorizeUrl(provider.toUpperCase(), state);
    return { url };
  }

  /**
   * OAuth callback — @Public() because the browser arrives here from the provider
   * with no Flareo cookie. State JWT carries the user context.
   */
  @Get('oauth/:provider/callback')
  @Public()
  async oauthCallback(
    @Param('provider') provider: string,
    @Query('code') code: string,
    @Query('state') state: string,
    @Res() res: Response,
  ) {
    const frontendUrl = this.config.get<string>('app.frontendUrl')!;
    if (!state || !code) return res.redirect(`${frontendUrl}/cloud-accounts?error=missing_params`);
    try {
      await this.cloudAccountsService.createFromOAuth(provider.toUpperCase(), code, state);
      return res.redirect(`${frontendUrl}/cloud-accounts?connected=true`);
    } catch (err) {
      const msg = encodeURIComponent((err as Error).message ?? 'connection_failed');
      return res.redirect(`${frontendUrl}/cloud-accounts?error=${msg}`);
    }
  }

  // ─── Setup Routes (Must be BEFORE parameterized routes) ────────────────────

  /**
   * Returns temporary credentials/identifiers for AWS IAM role creation.
   * Shielded by being placed before the parameterized :id routes.
   */
  @Get('setup/aws')
  @Roles(Role.ADMIN, Role.FINANCE)
  awsSetup() {
    return {
      data: {
        externalId: randomUUID(),
        // Use the unified environment variable name
        flareoAccountId: process.env['AWS_MASTER_ACCOUNT_ID'] ?? '123456789012',
      },
    };
  }

  // ─── Parameterized Routes (Must be last & Shielded with Regex) ──────────────

  @Get(':id([0-9a-fA-F-]{36})')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.cloudAccountsService.findOne(id, user.organizationId);
  }

  @Patch(':id([0-9a-fA-F-]{36})/credentials')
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

  @Delete(':id([0-9a-fA-F-]{36})')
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

  @Post(':id([0-9a-fA-F-]{36})/upgrade-permissions')
  @Roles(Role.ADMIN, Role.FINANCE)
  @HttpCode(HttpStatus.OK)
  async upgradePermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser, // Using CurrentUser to get organizationId
    @Req() req: Request,
  ) {
    await this.cloudAccountsService.upgradePermissions(id, user.organizationId);
    await this.auditLog.log({
      organizationId: user.organizationId,
      userId: user.sub,
      action: 'cloud_account.upgrade_permissions',
      resourceType: 'CloudAccount',
      resourceId: id,
      ipAddress: req.ip,
    });
    return { success: true };
  }
}
