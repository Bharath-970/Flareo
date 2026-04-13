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
    if (!payload.sub || !payload.organizationId) {
      throw new UnauthorizedException('Invalid session: missing user or organization identifier');
    }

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
  }
}
