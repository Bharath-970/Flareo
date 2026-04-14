import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { JwtPayload } from '../types/jwt-payload.type';
import { PrismaService } from '../../../prisma/prisma.service';

/** Extract JWT from httpOnly cookie (primary) or Authorization header (fallback for API clients) */
function cookieOrBearerExtractor(req: Request): string | null {
  const tokenFromCookie = req?.cookies?.['accessToken'];
  if (tokenFromCookie) return tokenFromCookie as string;
  return ExtractJwt.fromAuthHeaderAsBearerToken()(req) ?? null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: cookieOrBearerExtractor,
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.secret'),
      passReqToCallback: false,
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    if (!payload.sub || !payload.organizationId) {
      throw new UnauthorizedException('Invalid session: missing user or organization identifier');
    }

    try {
      // Verify user still exists and account is not locked
      const member = await this.prisma.organizationMember.findUnique({
        where: {
          organizationId_userId: {
            organizationId: payload.organizationId,
            userId: payload.sub,
          },
        },
      });

      if (!member) {
        this.logger.debug(`No membership found for user ${payload.sub} in org ${payload.organizationId}`);
        throw new UnauthorizedException('User is not a member of this organization');
      }

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, email: true, lockedUntil: true },
      });

      if (!user) {
        throw new UnauthorizedException('User no longer exists');
      }

      if (user.lockedUntil && user.lockedUntil > new Date()) {
        throw new UnauthorizedException('Account is temporarily locked');
      }

      return {
        sub: payload.sub,
        email: payload.email,
        organizationId: payload.organizationId,
        role: payload.role,
      };
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      this.logger.error(`Database verification failed: ${(err as Error).message}`, { sub: payload.sub, org: payload.organizationId });
      throw new UnauthorizedException('Authentication failed');
    }
  }
}
