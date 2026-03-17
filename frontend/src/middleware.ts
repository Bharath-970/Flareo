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

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (isProtected) {
    const token = request.cookies.get('accessToken')?.value;
    if (!token) {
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
    '/budgets/:path*',
    '/reports/:path*',
    '/settings/:path*',
    '/onboarding/:path*',
  ],
};
