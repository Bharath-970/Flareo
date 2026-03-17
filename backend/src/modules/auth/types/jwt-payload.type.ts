export interface JwtPayload {
  sub: string;          // userId
  email: string;
  organizationId: string;
  role: string;
  iat?: number;
  exp?: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
