import { NextRequest, NextResponse } from 'next/server';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/analytics',
  '/cloud-accounts',
  '/recommendations',
  '/actions',
  '/alerts',
  '/budgets',
  '/reports',
  '/settings',
  '/onboarding',
  '/autopilot',
];

function isTokenExpired(token: string): boolean {
  if (!token || token === 'null' || !token.includes('.')) return true;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]!)) as { exp?: number };
    return typeof payload.exp === 'number' && payload.exp * 1000 < Date.now();
  } catch {
    return true; // malformed token → treat as expired
  }
}

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (isProtected) {
    const token = request.cookies.get('accessToken')?.value;
    if (!token || isTokenExpired(token)) {
      return NextResponse.redirect(new URL('/login', request.url));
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
    '/actions/:path*',
    '/alerts/:path*',
    '/budgets/:path*',
    '/reports/:path*',
    '/settings/:path*',
    '/onboarding/:path*',
    '/autopilot/:path*',
  ],
};
