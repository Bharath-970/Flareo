import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PlanTier } from '@flareo/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { TIER_KEY } from '../decorators/require-tier.decorator';

// To compare numeric weights of tiers properly:
const TIER_WEIGHTS: Record<PlanTier, number> = {
  [PlanTier.STARTER]: 10,
  [PlanTier.PROFESSIONAL]: 20,
  [PlanTier.ENTERPRISE]: 30,
};

@Injectable()
export class TierGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredTier = this.reflector.getAllAndOverride<PlanTier>(TIER_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredTier) {
      return true; // No tier required meant it's accessible to STARTER as baseline
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user; // Expected to be provided via JwtStrategy JwtUser

    if (!user || !user.organizationId) {
      throw new ForbiddenException('Invalid session context for tier validation');
    }

    const subscription = await this.prisma.subscription.findUnique({
      where: { organizationId: user.organizationId },
      select: { tier: true },
    });

    if (!subscription) {
      throw new ForbiddenException('No active subscription found for your organization');
    }

    const userWeight = TIER_WEIGHTS[subscription.tier as PlanTier];
    if (userWeight === undefined) {
      throw new ForbiddenException(`Invalid subscription tier: ${String(subscription.tier)}`);
    }

    const requiredWeight = TIER_WEIGHTS[requiredTier];

    if (userWeight < requiredWeight) {
      // Throw a structured error that can easily be parsed by Frontend
      throw new ForbiddenException({
        error: 'upgrade_required',
        message: `This feature requires the ${requiredTier} plan or higher.`,
        requiredTier,
      });
    }

    return true;
  }
}
