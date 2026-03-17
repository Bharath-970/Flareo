'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';

interface MeResponse {
  data: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string;
    isEmailVerified?: boolean;
    memberships: Array<{
      role: string;
      organization: {
        id: string;
        name: string;
        slug: string;
        currency: string;
        timezone: string;
        subscription?: { tier: string; status: string; cloudAccountLimit: number; currentPeriodEnd?: string };
      };
    }>;
  };
}

export function AuthHydrator() {
  const router = useRouter();
  const { user, setAuth } = useAuthStore();

  useEffect(() => {
    if (user) return; // already hydrated

    api.get<MeResponse>('/auth/me')
      .then((res) => {
        const u = res.data.data;
        const membership = u.memberships?.[0];
        if (!membership) { router.push('/login'); return; }
        setAuth({
          user: { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, avatarUrl: u.avatarUrl, isEmailVerified: u.isEmailVerified },
          organization: membership.organization,
          role: membership.role,
        });
      })
      .catch(() => router.push('/login'));
  }, [user, setAuth, router]);

  return null;
}
