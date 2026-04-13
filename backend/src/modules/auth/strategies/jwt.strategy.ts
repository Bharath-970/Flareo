import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { JwtPayload } from '../types/jwt-payload.type';
import { PrismaService } from '../../../prisma/prisma.service';

/** Extract JWT from httpOnly cookie (primary) or Authorization header (fallback for API clients) */
function cookieOrBearerExtractor(req: Request): string | null {
  const tokenFromCookie = req?.cookies?.['accessToken'];
  if (tokenFromCookie) {
    if (process.env['NODE_ENV'] === 'production') {
      console.log('[JwtStrategy] Extracted token from cookie');
    }
    return tokenFromCookie as string;
  }
  
  const tokenFromHeader = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
  if (tokenFromHeader && process.env['NODE_ENV'] === 'production') {
    console.log('[JwtStrategy] Extracted token from Bearer header');
  } else if (!tokenFromHeader && process.env['NODE_ENV'] === 'production') {
    console.warn('[JwtStrategy] No token found in cookie or header');
    console.log('[JwtStrategy] Cookies present:', Object.keys(req?.cookies ?? {}).join(', '));
  }
  
  return tokenFromHeader;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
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
    if (process.env['NODE_ENV'] === 'production') {
      console.log('[JwtStrategy] Validating payload:', JSON.stringify(payload));
    }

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
        if (process.env['NODE_ENV'] === 'production') {
          console.warn(`[JwtStrategy] No membership found for user ${payload.sub} in org ${payload.organizationId}`);
        }
        throw new UnauthorizedException('User is not a member of this organization');
      }
    } catch (err) {
      if (process.env['NODE_ENV'] === 'production') {
        console.error('[JwtStrategy] Database verification failed:', (err as Error).message);
        console.error('[JwtStrategy] Debug context:', { sub: payload.sub, org: payload.organizationId });
      }
      // Re-throw if it's already an UnauthorizedException
      if (err instanceof UnauthorizedException) throw err;
      // Otherwise, Prisma errors (like 400 validation) will bubble up to the filter
      throw err;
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
  }
}
