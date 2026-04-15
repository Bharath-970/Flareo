import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { Role } from '@flareo/shared';
import { Prisma } from '@prisma/client';
import * as crypto from 'crypto';

@Injectable()
export class OrganizationsService {
  private readonly logger = new Logger(OrganizationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) { }

  async findById(organizationId: string, requestingUserId: string) {
    await this.assertMembership(organizationId, requestingUserId);

    return this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                avatarUrl: true,
              },
            },
          },
        },
        subscription: true,
        _count: { select: { cloudAccounts: true } },
      },
    });
  }

  async update(
    organizationId: string,
    userId: string,
    data: Partial<CreateOrganizationDto>,
  ) {
    await this.assertRole(organizationId, userId, [Role.ADMIN]);

    // Whitelist only safe, user-updatable fields to prevent privilege escalation
    return this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        name: data.name,
        currency: data.currency,
      },
    });
  }

  private generateInviteCode(): string {
    return crypto.randomBytes(16).toString('hex'); // 32 char hex
  }

  async getInviteLink(organizationId: string, requestingUserId: string) {
    await this.assertRole(organizationId, requestingUserId, [Role.ADMIN]);

    let org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { inviteCode: true },
    });

    if (!org) throw new NotFoundException('Organization not found');

    if (!org.inviteCode) {
      org = await this.prisma.organization.update({
        where: { id: organizationId },
        data: { inviteCode: this.generateInviteCode() },
        select: { inviteCode: true },
      });
    }

    const frontendUrl = this.config.get<string>('app.frontendUrl')!;
    return { code: org.inviteCode, url: `${frontendUrl}/join/${org.inviteCode}` };
  }

  async regenerateInviteLink(organizationId: string, requestingUserId: string) {
    await this.assertRole(organizationId, requestingUserId, [Role.ADMIN]);

    const code = this.generateInviteCode();
    await this.prisma.organization.update({
      where: { id: organizationId },
      data: { inviteCode: code },
    });

    const frontendUrl = this.config.get<string>('app.frontendUrl')!;
    return { code, url: `${frontendUrl}/join/${code}` };
  }

  async joinByInviteCode(code: string, userId: string) {
    return this.runSerializableTransaction(async (tx) => {
      const org = await tx.organization.findUnique({
        where: { inviteCode: code },
        select: { id: true, name: true },
      });

      if (!org) throw new NotFoundException('Invalid or expired invite link');

      const existing = await tx.organizationMember.findUnique({
        where: { organizationId_userId: { organizationId: org.id, userId } },
      });

      if (existing) return { alreadyMember: true, organizationId: org.id };

      await this.assertSeatAvailable(org.id, tx);

      // Claim invite code atomically. If another request already used it, this returns count=0.
      const claimed = await tx.organization.updateMany({
        where: { id: org.id, inviteCode: code },
        data: { inviteCode: null },
      });

      if (claimed.count === 0) {
        throw new NotFoundException('Invalid or expired invite link');
      }

      await tx.organizationMember.create({
        data: { organizationId: org.id, userId, role: Role.VIEWER },
      });

      return { alreadyMember: false, organizationId: org.id, organizationName: org.name };
    });
  }

  async getMembers(organizationId: string, requestingUserId: string) {
    await this.assertMembership(organizationId, requestingUserId);

    return this.prisma.organizationMember.findMany({
      where: { organizationId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            lastLoginAt: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async inviteMember(
    organizationId: string,
    inviterUserId: string,
    dto: InviteMemberDto,
  ) {
    await this.assertRole(organizationId, inviterUserId, [Role.ADMIN]);

    // Load org + inviter details for the email
    const [org, inviter] = await Promise.all([
      this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } }),
      this.prisma.user.findUnique({ where: { id: inviterUserId }, select: { firstName: true, lastName: true } }),
    ]);

    // Keep current UX: do not send new invites when plan has no available seats.
    await this.assertSeatAvailable(organizationId);

    const targetUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });

    if (!targetUser) {
      // User doesn't have an account yet — send invite email with sign-up link
      const token = crypto.randomBytes(24).toString('hex');
      const inviteKey = `org:invite:${token}`;
      await this.redis.set(
        inviteKey,
        JSON.stringify({ organizationId, email: dto.email, role: dto.role }),
        7 * 24 * 3600, // 7 days TTL
      );
      const frontendUrl = this.config.get<string>('app.frontendUrl')!;
      const inviteUrl = `${frontendUrl}/register?invite=${token}`;
      const inviterName = inviter ? `${inviter.firstName} ${inviter.lastName}` : 'A team member';
      void this.notifications.sendInviteEmail(dto.email, inviterName, org?.name ?? 'Flareo', dto.role, inviteUrl);
      this.logger.log(`Invite email sent to ${dto.email} for org ${organizationId}`);
      return { invited: true, email: dto.email, message: 'Invite email sent' };
    }

    const member = await this.runSerializableTransaction(async (tx) => {
      await this.assertSeatAvailable(organizationId, tx);

      const existing = await tx.organizationMember.findUnique({
        where: { organizationId_userId: { organizationId, userId: targetUser.id } },
      });
      if (existing) {
        throw new ConflictException('User is already a member of this organization');
      }

      return tx.organizationMember.create({
        data: {
          organizationId,
          userId: targetUser.id,
          role: dto.role,
          invitedByUserId: inviterUserId,
        },
        include: {
          user: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
      });
    });

    // Notify the existing user by email
    const frontendUrl = this.config.get<string>('app.frontendUrl')!;
    const inviterName = inviter ? `${inviter.firstName} ${inviter.lastName}` : 'A team member';
    void this.notifications.sendInviteEmail(dto.email, inviterName, org?.name ?? 'Flareo', dto.role, `${frontendUrl}/dashboard`);

    return member;
  }

  async updateMemberRole(
    organizationId: string,
    targetUserId: string,
    adminUserId: string,
    role: Role,
  ) {
    await this.assertRole(organizationId, adminUserId, [Role.ADMIN]);

    // Prevent demoting self
    if (targetUserId === adminUserId) {
      throw new ForbiddenException('Cannot change your own role');
    }

    return this.prisma.organizationMember.update({
      where: {
        organizationId_userId: { organizationId, userId: targetUserId },
      },
      data: { role },
    });
  }

  async removeMember(
    organizationId: string,
    targetUserId: string,
    adminUserId: string,
  ) {
    await this.assertRole(organizationId, adminUserId, [Role.ADMIN]);

    if (targetUserId === adminUserId) {
      throw new ForbiddenException('Cannot remove yourself from the organization');
    }

    await this.prisma.organizationMember.delete({
      where: {
        organizationId_userId: { organizationId, userId: targetUserId },
      },
    });
  }

  // ── Autopilot Settings ────────────────────────────────────────────────────

  async getAutopilotSettings(organizationId: string, userId: string) {
    await this.assertMembership(organizationId, userId);
    return this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        autoApproveMode: true,
        autopilotPausedAt: true,
        autopilotFirstActionConfirmed: true,
        autopilotDailyLimit: true,
        executedActionsCount: true,
      },
    });
  }

  async updateAutopilotSettings(
    organizationId: string,
    userId: string,
    settings: { autoApproveMode?: string; autopilotDailyLimit?: number },
  ) {
    await this.assertRole(organizationId, userId, [Role.ADMIN]);

    const updateData: any = { ...settings };
    if (settings.autoApproveMode && settings.autoApproveMode !== 'DISABLED') {
      updateData.autopilotPausedAt = null;
    }

    return this.prisma.organization.update({
      where: { id: organizationId },
      data: updateData,
      select: { autoApproveMode: true, autopilotDailyLimit: true, autopilotPausedAt: true },
    });
  }

  async killSwitch(organizationId: string, userId: string) {
    await this.assertRole(organizationId, userId, [Role.ADMIN]);

    const [result] = await this.prisma.$transaction([
      // Return all APPROVED/EXECUTING actions to PENDING
      this.prisma.cloudAction.updateMany({
        where: {
          cloudAccount: { organizationId },
          status: { in: ['APPROVED', 'EXECUTING'] as never[] },
        },
        data: { status: 'PENDING' as never },
      }),
      // Disable autopilot and record kill timestamp
      this.prisma.organization.update({
        where: { id: organizationId },
        data: { autoApproveMode: 'DISABLED', autopilotPausedAt: new Date() },
      }),
    ]);

    this.logger.warn(`🚨 Kill switch activated for org ${organizationId} by ${userId}. ${result.count} actions returned to PENDING.`);

    return { actionsReturned: result.count, message: `Autopilot disabled. ${result.count} actions returned to pending review.` };
  }

  private async assertMembership(organizationId: string, userId: string): Promise<void> {
    const member = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    if (!member) throw new ForbiddenException('Access denied');
  }

  private async assertRole(
    organizationId: string,
    userId: string,
    allowedRoles: Role[],
  ): Promise<void> {
    const member = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    if (!member || !allowedRoles.includes(member.role as Role)) {
      throw new ForbiddenException('Insufficient permissions');
    }
  }

  private async assertSeatAvailable(
    organizationId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const db = tx ?? this.prisma;
    const subscription = await db.subscription.findUnique({
      where: { organizationId },
      select: { seats: true },
    });

    if (!subscription || subscription.seats === -1) return;

    const currentMembersCount = await db.organizationMember.count({ where: { organizationId } });
    if (currentMembersCount >= subscription.seats) {
      throw new ConflictException('Seat limit reached for your current plan.');
    }
  }

  private async runSerializableTransaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    const maxRetries = 2;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        return await this.prisma.$transaction(
          (tx) => operation(tx),
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        const code = (error as { code?: string }).code;
        const isSerializationConflict = code === 'P2034';

        if (!isSerializationConflict || attempt === maxRetries) {
          throw error;
        }
      }
    }

    throw new ConflictException('Could not complete operation due to concurrent updates. Please retry.');
  }
}
