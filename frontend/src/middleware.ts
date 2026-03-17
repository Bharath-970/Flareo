import { NextRequest, NextResponse } from 'next/server';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/analytics',
  '/cloud-accounts',
  '/recommendations',
  '/budgets',
  '/reports',
  '/settings',
  '/onboarding',
];

function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    return typeof payload.exp === 'number' && payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (isProtected) {
    const token = request.cookies.get('accessToken')?.value;
    if (!token || isTokenExpired(token)) {
      const response = NextResponse.redirect(new URL('/login', request.url));
      if (token) {
        // Clear the stale cookie
        response.cookies.delete('accessToken');
      }
      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/analytics/:path*',
    '/cloud-accounts/:path*',
    '/recommendations/:path*',
    '/budgets/:path*',
    '/reports/:path*',
    '/settings/:path*',
    '/onboarding/:path*',
  ],
};
