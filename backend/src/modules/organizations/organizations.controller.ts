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
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { OrganizationsService } from './organizations.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@flareo/shared';
import { IsEnum, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

class UpdateRoleDto {
  @IsEnum(Role)
  role!: Role;
}

class UpdateAutopilotDto {
  @IsOptional()
  @IsIn(['DISABLED', 'SAFE', 'CONSERVATIVE', 'AGGRESSIVE'])
  autoApproveMode?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  autopilotDailyLimit?: number;
}

@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly orgService: OrganizationsService) {}

  @Get(':id')
  async getOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.findById(id, user.sub);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  async updateOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateOrganizationDto,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.update(id, user.sub, dto);
  }

  @Get(':id/members')
  async getMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.getMembers(id, user.sub);
  }

  @Post(':id/members')
  @Roles(Role.ADMIN)
  @Throttle({ default: { ttl: 60000, limit: 10 } }) // 10 invites per minute
  async inviteMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InviteMemberDto,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.inviteMember(id, user.sub, dto);
  }

  @Patch(':id/members/:userId/role')
  @Roles(Role.ADMIN)
  async updateMemberRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.updateMemberRole(id, userId, user.sub, dto.role);
  }

  @Post('join/:code')
  @HttpCode(HttpStatus.OK)
  async joinByInviteCode(
    @Param('code') code: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.joinByInviteCode(code, user.sub);
  }

  @Get(':id/invite-link')
  @Roles(Role.ADMIN)
  async getInviteLink(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.getInviteLink(id, user.sub);
  }

  @Post(':id/invite-link/regenerate')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async regenerateInviteLink(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.regenerateInviteLink(id, user.sub);
  }

  @Delete(':id/members/:userId')
  @Roles(Role.ADMIN)
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  async removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUser() user: JwtUser,
  ) {
    await this.orgService.removeMember(id, userId, user.sub);
    return { message: 'Member removed successfully' };
  }

  // ── Autopilot ────────────────────────────────────────────────────────────

  @Get(':id/autopilot')
  async getAutopilot(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.orgService.getAutopilotSettings(id, user.sub);
  }

  @Patch(':id/autopilot')
  @Roles(Role.ADMIN)
  async updateAutopilot(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAutopilotDto,
    @CurrentUser() user: JwtUser,
  ) {
    return this.orgService.updateAutopilotSettings(id, user.sub, dto);
  }

  @Post(':id/autopilot/kill')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async killSwitch(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtUser) {
    return this.orgService.killSwitch(id, user.sub);
  }
}
